/**
 * EmploymentStage Class
 * Collects employment/financial information with tenure discrepancy detection
 */

const BaseStage = require('./BaseStage');
const promptsConfig = require('../config/prompts.config');
const systemConfig = require('../config/stages.config').system;
const { checkTenureDiscrepancy } = require('../utils/validators');

class EmploymentStage extends BaseStage {
  /**
   * @param {Object} config - Stage configuration from stages.config.js
   * @param {Object} llmClient - LLM client for entity extraction
   * @param {Object} logger - Logger instance
   */
  constructor(config, llmClient, logger) {
    super(config, llmClient, logger);

    // Employment-specific state
    this.tenureDiscrepancyDetected = false;
    this.tenureDiscrepancyResolved = false;
    this.discrepancyExplanation = null;
  }

  /**
   * Override: Check if question should be asked
   * Tenure question only for employed (not self-employed)
   * @param {Object} question - Question configuration
   * @param {Object} sessionData - All collected data
   * @returns {boolean} True if question should be asked
   */
  shouldAskQuestion(question, sessionData) {
    // Job tenure question only for employed individuals
    if (question.id === 'job_tenure') {
      const employmentStatus = this.collectedData.employment_status;
      return employmentStatus === 'employed';
    }

    return super.shouldAskQuestion(question, sessionData);
  }

  /**
   * Override: Apply stage-specific logic
   * Check for tenure discrepancy after tenure is collected
   * @param {string} fieldName - Field that was just collected
   * @param {any} value - Validated value
   * @param {Object} sessionData - Session data including application data
   * @returns {Promise<Object>} Result with success flag
   */
  async applyStageSpecificLogic(fieldName, value, sessionData) {
    // Check tenure discrepancy after job_tenure is collected
    if (fieldName === 'job_tenure' && this.collectedData.employment_status === 'employed') {
      const result = await this.checkTenureDiscrepancy(value, sessionData);

      if (result.hasDiscrepancy && !this.tenureDiscrepancyResolved) {
        // Discrepancy detected - ask for clarification
        return {
          success: false,
          needsClarification: true,
          tenureDiscrepancy: true,
          discrepancyDetails: result,
          message: this.generateTenureDiscrepancyPrompt(result, sessionData.mode),
        };
      }
    }

    return { success: true };
  }

  /**
   * Check for tenure discrepancy
   * @param {number} statedTenure - Tenure stated by user (in months)
   * @param {Object} sessionData - Session data
   * @returns {Promise<Object>} Discrepancy check result
   */
  async checkTenureDiscrepancy(statedTenure, sessionData) {
    const applicationData = sessionData.applicationData;

    if (!applicationData || !applicationData.job_tenure_months) {
      // No application data to compare against
      return {
        hasDiscrepancy: false,
        reason: 'no_application_data',
      };
    }

    const applicationTenure = applicationData.job_tenure_months;
    const threshold = systemConfig.jobTenureThresholdMonths || 15;

    const result = checkTenureDiscrepancy(statedTenure, applicationTenure, threshold);

    if (result.hasDiscrepancy) {
      this.tenureDiscrepancyDetected = true;
      this.log('Tenure discrepancy detected', result);
    }

    return result;
  }

  /**
   * Generate tenure discrepancy prompt
   * @param {Object} discrepancyDetails - Discrepancy details
   * @param {string} mode - 'text' or 'voice'
   * @returns {string} Prompt asking for clarification
   */
  generateTenureDiscrepancyPrompt(discrepancyDetails, mode = 'text') {
    const { statedTenure, applicationTenure } = discrepancyDetails;

    return promptsConfig.specialCases.tenureDiscrepancy[mode]
      .replace('{application_tenure}', applicationTenure)
      .replace('{stated_tenure}', statedTenure);
  }

  /**
   * Process tenure discrepancy explanation
   * @param {string} explanation - User's explanation for discrepancy
   * @param {string} mode - 'text' or 'voice'
   * @returns {Object} Processing result
   */
  processTenureDiscrepancyExplanation(explanation, mode = 'text') {
    // Store explanation
    this.discrepancyExplanation = explanation;
    this.tenureDiscrepancyResolved = true;

    this.log('Tenure discrepancy explanation received', {
      explanation,
      statedTenure: this.collectedData.job_tenure,
    });

    // Move to next question or complete stage
    this.currentQuestionIndex++;

    if (this.currentQuestionIndex >= this.config.questions.length) {
      this.isComplete = true;
      return {
        success: true,
        stageComplete: true,
        collectedData: this.getData(),
      };
    }

    return {
      success: true,
      stageComplete: false,
      nextQuestion: this.getCurrentPrompt(mode),
    };
  }

  /**
   * Override: Process response to handle tenure discrepancy explanation
   * @param {string} userResponse - Raw user input
   * @param {Object} sessionData - Session data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processResponse(userResponse, sessionData, mode = 'text') {
    // If we're waiting for tenure discrepancy explanation
    if (this.tenureDiscrepancyDetected && !this.tenureDiscrepancyResolved) {
      return this.processTenureDiscrepancyExplanation(userResponse, mode);
    }

    // Standard processing
    const result = await super.processResponse(userResponse, sessionData, mode);

    // If tenure discrepancy detected in stage logic, return that result
    if (result.success === false && result.tenureDiscrepancy) {
      return result;
    }

    return result;
  }

  /**
   * Get tenure discrepancy details
   * @returns {Object|null} Discrepancy details or null if none
   */
  getTenureDiscrepancyDetails() {
    if (!this.tenureDiscrepancyDetected) {
      return null;
    }

    return {
      detected: true,
      resolved: this.tenureDiscrepancyResolved,
      explanation: this.discrepancyExplanation,
      statedTenure: this.collectedData.job_tenure,
    };
  }

  /**
   * Override: Get collected data with additional metadata
   * @returns {Object} Collected data with tenure metadata
   */
  getData() {
    const data = {
      ...this.collectedData,
    };

    // Add tenure discrepancy metadata if applicable
    if (this.tenureDiscrepancyDetected) {
      data._tenure_discrepancy = {
        detected: true,
        resolved: this.tenureDiscrepancyResolved,
        explanation: this.discrepancyExplanation,
      };
    }

    // Add employment description for summary
    if (this.collectedData.employment_status === 'employed') {
      const tenure = this.collectedData.job_tenure;
      const years = Math.floor(tenure / 12);
      const months = tenure % 12;

      if (years > 0 && months > 0) {
        data.employment_description = `with your current employer for ${years} year${years > 1 ? 's' : ''} and ${months} month${months > 1 ? 's' : ''}`;
      } else if (years > 0) {
        data.employment_description = `with your current employer for ${years} year${years > 1 ? 's' : ''}`;
      } else {
        data.employment_description = `with your current employer for ${months} month${months > 1 ? 's' : ''}`;
      }
    } else if (this.collectedData.employment_status === 'self-employed') {
      data.employment_description = 'self-employed';
    }

    return data;
  }

  /**
   * Override: Reset stage
   */
  reset() {
    super.reset();
    this.tenureDiscrepancyDetected = false;
    this.tenureDiscrepancyResolved = false;
    this.discrepancyExplanation = null;
  }
}

module.exports = EmploymentStage;
