/**
 * BaseStage Class
 * Abstract base class for all verification stages
 * Handles common functionality: question flow, LLM integration, validation
 */

const { validateField } = require('../utils/validators');
const promptsConfig = require('../config/prompts.config');

class BaseStage {
  /**
   * @param {Object} config - Stage configuration from stages.config.js
   * @param {Object} llmClient - LLM client for entity extraction
   * @param {Object} logger - Logger instance
   */
  constructor(config, llmClient, logger) {
    if (new.target === BaseStage) {
      throw new TypeError('Cannot instantiate abstract class BaseStage directly');
    }

    this.config = config;
    this.llmClient = llmClient;
    this.logger = logger;

    // Stage state
    this.currentQuestionIndex = 0;
    this.collectedData = {};
    this.validationErrors = {};
    this.attemptCount = 0;
    this.isComplete = false;
  }

  /**
   * Get the current question configuration
   * @returns {Object|null} Question config or null if stage complete
   */
  getCurrentQuestion() {
    if (this.currentQuestionIndex >= this.config.questions.length) {
      return null;
    }
    return this.config.questions[this.currentQuestionIndex];
  }

  /**
   * Get the prompt for the current question
   * @param {string} mode - 'text' or 'voice'
   * @returns {string} Prompt text
   */
  getCurrentPrompt(mode = 'text') {
    const question = this.getCurrentQuestion();
    if (!question) return null;

    if (mode === 'voice' && question.voicePrompt) {
      return question.voicePrompt;
    }

    return question.prompt;
  }

  /**
   * Check if a question should be asked based on conditions
   * @param {Object} question - Question configuration
   * @param {Object} sessionData - All collected data so far
   * @returns {boolean} True if question should be asked
   */
  shouldAskQuestion(question, sessionData) {
    // Optional questions can be skipped by user
    if (question.optional && !question.conditional) {
      return true;
    }

    // Conditional questions based on previous answers
    if (question.conditional) {
      if (typeof question.conditional === 'string') {
        // Evaluate condition string (e.g., "employment_status === 'employed'")
        try {
          // Create a safe evaluation context
          const context = { ...this.collectedData, ...sessionData };
          // Simple condition evaluation (can be enhanced with a proper parser)
          const condition = question.conditional.replace(/(\w+)/g, (match) => {
            if (match === 'true' || match === 'false') return match;
            return `context["${match}"]`;
          });
          return eval(condition); // eslint-disable-line no-eval
        } catch (error) {
          this.logger.error(`Error evaluating condition: ${question.conditional}`, error);
          return false;
        }
      } else if (typeof question.conditional === 'boolean') {
        return question.conditional;
      }
    }

    return true;
  }

  /**
   * Process user response to current question
   * @param {string} userResponse - Raw user input
   * @param {Object} sessionData - Session data including application data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processResponse(userResponse, sessionData, mode = 'text') {
    const question = this.getCurrentQuestion();

    if (!question) {
      return {
        success: false,
        error: 'No current question',
      };
    }

    try {
      // Extract entity using LLM
      const extraction = await this.llmClient.extractEntity(
        question.id,
        userResponse,
        mode
      );

      this.logger.info(`Extracted ${question.id}:`, extraction);

      // Check if extraction was successful
      if (!extraction.extracted || !extraction.extracted[question.id]) {
        return {
          success: false,
          needsClarification: true,
          message: promptsConfig.clarifications.generic[mode],
          lowConfidence: extraction.confidence < 0.5,
        };
      }

      const extractedValue = extraction.extracted[question.id];
      const confidence = extraction.confidence[question.id] || 0;

      // If low confidence, request confirmation
      if (confidence < 0.8 || extraction.needs_confirmation.includes(question.id)) {
        return {
          success: false,
          needsConfirmation: true,
          extractedValue,
          confidence,
          confirmationPrompt: this.generateConfirmationPrompt(
            question.id,
            extractedValue,
            mode
          ),
        };
      }

      // Validate extracted value
      const validation = await this.validateExtractedData(
        question.id,
        extractedValue,
        question.validation
      );

      if (!validation.isValid) {
        return {
          success: false,
          validationError: true,
          error: validation.error,
          message: this.generateValidationErrorMessage(question.id, validation.error, mode),
        };
      }

      // Store normalized value
      this.collectedData[question.id] = validation.normalized;

      // Check for stage-specific logic
      const stageLogicResult = await this.applyStageSpecificLogic(
        question.id,
        validation.normalized,
        sessionData
      );

      if (!stageLogicResult.success) {
        return stageLogicResult;
      }

      // Move to next question
      this.currentQuestionIndex++;

      // Check if stage is complete
      if (this.currentQuestionIndex >= this.config.questions.length) {
        this.isComplete = true;
        return {
          success: true,
          stageComplete: true,
          collectedData: this.collectedData,
        };
      }

      // Skip questions that shouldn't be asked
      while (
        this.getCurrentQuestion() &&
        !this.shouldAskQuestion(this.getCurrentQuestion(), sessionData)
      ) {
        this.currentQuestionIndex++;
      }

      return {
        success: true,
        stageComplete: this.isComplete,
        nextQuestion: this.getCurrentPrompt(mode),
        collectedData: this.collectedData,
      };
    } catch (error) {
      this.logger.error('Error processing response:', error);
      return {
        success: false,
        error: 'Processing error',
        message: promptsConfig.errors.technicalError[mode],
      };
    }
  }

  /**
   * Process a confirmed value (user said "yes" to confirmation)
   * @param {string} questionId - Question ID
   * @param {any} confirmedValue - Value that user confirmed
   * @param {Object} sessionData - Session data including application data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processConfirmedValue(questionId, confirmedValue, sessionData, mode = 'text') {
    const question = this.getCurrentQuestion();

    if (!question || question.id !== questionId) {
      return {
        success: false,
        error: 'Question mismatch',
      };
    }

    try {
      // Validate the confirmed value
      const validation = await this.validateExtractedData(
        questionId,
        confirmedValue,
        question.validation
      );

      if (!validation.isValid) {
        return {
          success: false,
          validationError: true,
          error: validation.error,
          message: this.generateValidationErrorMessage(questionId, validation.error, mode),
        };
      }

      // Store normalized value
      this.collectedData[questionId] = validation.normalized;

      // Check for stage-specific logic
      const stageLogicResult = await this.applyStageSpecificLogic(
        questionId,
        validation.normalized,
        sessionData
      );

      if (!stageLogicResult.success) {
        return stageLogicResult;
      }

      // Move to next question
      this.currentQuestionIndex++;

      // Check if stage is complete
      if (this.currentQuestionIndex >= this.config.questions.length) {
        this.isComplete = true;
        return {
          success: true,
          stageComplete: true,
          collectedData: this.collectedData,
        };
      }

      // Skip questions that shouldn't be asked
      while (
        this.getCurrentQuestion() &&
        !this.shouldAskQuestion(this.getCurrentQuestion(), sessionData)
      ) {
        this.currentQuestionIndex++;
      }

      return {
        success: true,
        stageComplete: this.isComplete,
        nextQuestion: this.getCurrentPrompt(mode),
        collectedData: this.collectedData,
      };
    } catch (error) {
      this.logger.error('Error processing confirmed value:', error);
      return {
        success: false,
        error: 'Processing error',
        message: promptsConfig.errors.technicalError[mode],
      };
    }
  }

  /**
   * Validate extracted data using validators
   * @param {string} fieldName - Field name
   * @param {any} value - Extracted value
   * @param {string} validationType - Validation type from config
   * @returns {Promise<Object>} Validation result
   */
  async validateExtractedData(fieldName, value, validationType) {
    // Map validation type to field name for validators
    const validationMap = {
      name: 'name',
      date: 'date_of_birth',
      ssn: 'ssn_last_four',
      address: 'street_address',
      email: 'email',
      income: 'monthly_income',
      employment_status: 'employment_status',
      tenure: 'job_tenure_months',
    };

    const validatorField = validationMap[validationType] || fieldName;

    return validateField(validatorField, value);
  }

  /**
   * Generate confirmation prompt for low-confidence extractions
   * @param {string} fieldName - Field name
   * @param {any} value - Extracted value
   * @param {string} mode - 'text' or 'voice'
   * @returns {string} Confirmation prompt
   */
  generateConfirmationPrompt(fieldName, value, mode) {
    const confirmations = promptsConfig.confirmations;

    // Field-specific confirmations
    if (fieldName === 'ssn' && confirmations.ssn) {
      const digits = value.toString().split('');
      return confirmations.ssn[mode]
        .replace('{digit1}', digits[0])
        .replace('{digit2}', digits[1])
        .replace('{digit3}', digits[2])
        .replace('{digit4}', digits[3]);
    }

    if (fieldName === 'monthly_income' && confirmations.amount) {
      return confirmations.amount[mode]
        .replace('{amount}', value)
        .replace('{amount_words}', this.numberToWords(value));
    }

    if (fieldName === 'dob' && confirmations.date) {
      const date = new Date(value);
      return confirmations.date[mode]
        .replace('{month}', date.toLocaleDateString('en-US', { month: 'long' }))
        .replace('{day}', date.getDate())
        .replace('{year}', date.getFullYear());
    }

    // Generic confirmation
    return `I heard "${value}". Is that correct?`;
  }

  /**
   * Generate validation error message
   * @param {string} fieldName - Field name
   * @param {string} error - Error message
   * @param {string} mode - 'text' or 'voice'
   * @returns {string} Error message with guidance
   */
  generateValidationErrorMessage(fieldName, error, mode) {
    const guidance = promptsConfig.fieldGuidance[fieldName];

    if (guidance) {
      return promptsConfig.errors.invalidFormat[mode]
        .replace('{specific_guidance}', guidance);
    }

    return `${error}. Could you please try again?`;
  }

  /**
   * Apply stage-specific logic (to be overridden by subclasses)
   * @param {string} fieldName - Field that was just collected
   * @param {any} value - Validated value
   * @param {Object} sessionData - Session data
   * @returns {Promise<Object>} Result with success flag
   */
  async applyStageSpecificLogic(fieldName, value, sessionData) {
    // Default: no special logic
    return { success: true };
  }

  /**
   * Reset stage to initial state
   */
  reset() {
    this.currentQuestionIndex = 0;
    this.collectedData = {};
    this.validationErrors = {};
    this.attemptCount = 0;
    this.isComplete = false;
  }

  /**
   * Get collected data for this stage
   * @returns {Object} Collected data
   */
  getData() {
    return { ...this.collectedData };
  }

  /**
   * Check if stage is complete
   * @returns {boolean} True if complete
   */
  getIsComplete() {
    return this.isComplete;
  }

  /**
   * Get stage name
   * @returns {string} Stage name
   */
  getName() {
    return this.config.name;
  }

  /**
   * Helper: Convert number to words (simple implementation)
   * @param {number} num - Number to convert
   * @returns {string} Number in words
   */
  numberToWords(num) {
    if (num < 1000) return num.toString();

    const thousands = Math.floor(num / 1000);
    const hundreds = num % 1000;

    if (hundreds === 0) {
      return `${thousands} thousand`;
    }

    return `${thousands} thousand ${hundreds}`;
  }

  /**
   * Helper: Log stage activity
   * @param {string} message - Log message
   * @param {Object} data - Additional data
   */
  log(message, data = {}) {
    this.logger.info(`[${this.getName()}] ${message}`, data);
  }
}

module.exports = BaseStage;
