/**
 * IdentityStage Class
 * Implements the identity verification gate with max 2 attempts
 * Critical security stage - must verify name, DOB, and SSN last 4
 */

const BaseStage = require('./BaseStage');
const promptsConfig = require('../config/prompts.config');
const { validateSchema } = require('../utils/validators');

class IdentityStage extends BaseStage {
  /**
   * @param {Object} config - Stage configuration from stages.config.js
   * @param {Object} llmClient - LLM client for entity extraction
   * @param {Object} logger - Logger instance
   */
  constructor(config, llmClient, logger) {
    super(config, llmClient, logger);

    // Identity-specific state
    this.maxAttempts = config.maxAttempts || 2;
    this.currentAttempt = 1;
    this.verificationFailed = false;
    this.attemptData = {}; // Store data for each attempt
  }

  /**
   * Override: Start new attempt
   * @returns {string} Initial prompt for new attempt
   */
  startNewAttempt(mode = 'text') {
    this.currentQuestionIndex = 0;
    this.collectedData = {};

    if (this.currentAttempt > 1) {
      // Retry message
      return promptsConfig.failures.identityRetry[mode];
    }

    return this.getCurrentPrompt(mode);
  }

  /**
   * Verify collected identity data against application data
   * @param {Object} applicationData - Data from the application
   * @returns {Object} Verification result
   */
  verifyIdentity(applicationData) {
    const { name, date_of_birth, ssn_last_four } = this.collectedData;

    // Validate schema first
    const validation = validateSchema('identity', this.collectedData);
    if (!validation.isValid) {
      this.log('Identity validation failed', validation.errors);
      return {
        success: false,
        reason: 'validation_failed',
        errors: validation.errors,
      };
    }

    // Check if we have application data to verify against
    if (!applicationData) {
      this.log('No application data provided for verification');
      return {
        success: false,
        reason: 'no_application_data',
      };
    }

    // Exact match verification
    const nameMatch = this.normalizeString(name) === this.normalizeString(applicationData.name);
    const dobMatch = date_of_birth === applicationData.date_of_birth;
    const ssnMatch = ssn_last_four === applicationData.ssn_last_four;

    this.log('Identity verification attempt', {
      attempt: this.currentAttempt,
      nameMatch,
      dobMatch,
      ssnMatch,
    });

    // All three must match
    const allMatch = nameMatch && dobMatch && ssnMatch;

    // Store attempt data for audit
    this.attemptData[this.currentAttempt] = {
      providedData: { name, date_of_birth, ssn_last_four },
      matches: { nameMatch, dobMatch, ssnMatch },
      timestamp: new Date().toISOString(),
    };

    if (!allMatch) {
      this.currentAttempt++;

      if (this.currentAttempt > this.maxAttempts) {
        this.verificationFailed = true;
        return {
          success: false,
          reason: 'max_attempts_exceeded',
          attemptsUsed: this.maxAttempts,
          shouldTerminate: true,
        };
      }

      return {
        success: false,
        reason: 'identity_mismatch',
        attemptsRemaining: this.maxAttempts - this.currentAttempt + 1,
        shouldRetry: true,
      };
    }

    // Success!
    this.isComplete = true;
    return {
      success: true,
      reason: 'identity_verified',
      attemptNumber: this.currentAttempt,
    };
  }

  /**
   * Override: Apply stage-specific logic after all questions answered
   * @param {string} fieldName - Field that was just collected
   * @param {any} value - Validated value
   * @param {Object} sessionData - Session data including application data
   * @returns {Promise<Object>} Result with success flag
   */
  async applyStageSpecificLogic(fieldName, value, sessionData) {
    // Wait until all identity questions are answered
    const allQuestionsAnswered =
      this.collectedData.name &&
      this.collectedData.dob &&
      this.collectedData.ssn;

    if (!allQuestionsAnswered) {
      return { success: true };
    }

    // Map field names from questions to data fields
    this.collectedData.ssn_last_four = this.collectedData.ssn;
    this.collectedData.date_of_birth = this.collectedData.dob;
    delete this.collectedData.ssn;
    delete this.collectedData.dob;

    // Verify identity against application data
    const verificationResult = this.verifyIdentity(sessionData.applicationData);

    if (verificationResult.success) {
      // Identity verified successfully
      return {
        success: true,
        identityVerified: true,
        message: promptsConfig.success.identityVerified.text,
      };
    }

    if (verificationResult.shouldTerminate) {
      // Max attempts exceeded - terminate call
      return {
        success: false,
        shouldTerminate: true,
        reason: 'identity_verification_failed',
        message: promptsConfig.failures.identityVerificationFailed.text,
        attemptsUsed: this.maxAttempts,
      };
    }

    if (verificationResult.shouldRetry) {
      // Start retry attempt
      return {
        success: false,
        shouldRetry: true,
        reason: 'identity_mismatch',
        message: this.startNewAttempt(sessionData.mode),
        attemptsRemaining: verificationResult.attemptsRemaining,
      };
    }

    // Validation or other error
    return {
      success: false,
      reason: verificationResult.reason,
      errors: verificationResult.errors,
    };
  }

  /**
   * Normalize string for comparison
   * @param {string} str - String to normalize
   * @returns {string} Normalized string
   */
  normalizeString(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/[^a-z0-9\s]/g, ''); // Remove special characters
  }

  /**
   * Get verification status
   * @returns {Object} Status object
   */
  getVerificationStatus() {
    return {
      currentAttempt: this.currentAttempt,
      maxAttempts: this.maxAttempts,
      attemptsRemaining: Math.max(0, this.maxAttempts - this.currentAttempt + 1),
      verificationFailed: this.verificationFailed,
      isComplete: this.isComplete,
      attemptHistory: this.attemptData,
    };
  }

  /**
   * Override: Reset stage
   */
  reset() {
    super.reset();
    this.currentAttempt = 1;
    this.verificationFailed = false;
    this.attemptData = {};
  }

  /**
   * Get failure message for voice/text
   * @param {string} mode - 'text' or 'voice'
   * @returns {string} Failure message
   */
  getFailureMessage(mode = 'text') {
    if (this.verificationFailed) {
      return promptsConfig.failures.identityVerificationFailed[mode];
    }
    return promptsConfig.failures.identityRetry[mode];
  }
}

module.exports = IdentityStage;
