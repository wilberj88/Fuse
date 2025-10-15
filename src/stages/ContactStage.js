/**
 * ContactStage Class
 * Collects contact information: address, unit number (optional), email (optional)
 */

const BaseStage = require('./BaseStage');
const promptsConfig = require('../config/prompts.config');
const { formatFullAddress, validateSchema } = require('../utils/validators');

class ContactStage extends BaseStage {
  /**
   * @param {Object} config - Stage configuration from stages.config.js
   * @param {Object} llmClient - LLM client for entity extraction
   * @param {Object} logger - Logger instance
   */
  constructor(config, llmClient, logger) {
    super(config, llmClient, logger);

    // Contact-specific state
    this.addressComponents = {};
    this.fullAddressCollected = false;
  }

  /**
   * Override: Process address response specially
   * Addresses may come as full address string that needs parsing
   * @param {string} userResponse - Raw user input
   * @param {Object} sessionData - Session data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processResponse(userResponse, sessionData, mode = 'text') {
    const question = this.getCurrentQuestion();

    // Special handling for address question
    if (question && question.id === 'address') {
      return await this.processAddressResponse(userResponse, sessionData, mode);
    }

    // Special handling for unit number
    if (question && question.id === 'unit') {
      return await this.processUnitNumberResponse(userResponse, sessionData, mode);
    }

    // Special handling for optional email
    if (question && question.id === 'email') {
      return await this.processEmailResponse(userResponse, sessionData, mode);
    }

    // Default processing for other questions
    return await super.processResponse(userResponse, sessionData, mode);
  }

  /**
   * Process address response
   * Extract street address, city, state, ZIP from a full address string
   * @param {string} userResponse - Address string
   * @param {Object} sessionData - Session data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processAddressResponse(userResponse, sessionData, mode) {
    try {
      // Use LLM to extract address components
      const extraction = await this.llmClient.extractEntity(
        'address',
        userResponse,
        mode
      );

      this.log('Address extraction', extraction);

      // Check if all components were extracted
      const extracted = extraction.extracted || {};
      // Address can be returned as an object or as separate components
      const addressObj = extracted.address;
      const components = typeof addressObj === 'object' ? {
        street_address: addressObj.street_address,
        city: addressObj.city,
        state: addressObj.state,
        zip_code: addressObj.zip_code,
      } : {
        street_address: extracted.street_address || addressObj,
        city: extracted.city,
        state: extracted.state,
        zip_code: extracted.zip_code,
      };

      // Validate address components
      const validation = validateSchema('fullAddress', {
        ...components,
        unit_number: null, // Unit will be asked separately
      });

      if (!validation.isValid) {
        return {
          success: false,
          validationError: true,
          errors: validation.errors,
          message: this.generateValidationErrorMessage('address', 'Please provide a complete address', mode),
        };
      }

      // Store normalized address components
      this.addressComponents = validation.normalized;
      this.collectedData = {
        ...this.collectedData,
        ...this.addressComponents,
      };

      this.fullAddressCollected = true;

      // Move to next question
      this.currentQuestionIndex++;

      // Skip questions based on conditions
      while (
        this.getCurrentQuestion() &&
        !this.shouldAskQuestion(this.getCurrentQuestion(), sessionData)
      ) {
        this.currentQuestionIndex++;
      }

      // Check if stage is complete
      if (this.currentQuestionIndex >= this.config.questions.length) {
        this.isComplete = true;
        return {
          success: true,
          stageComplete: true,
          collectedData: this.collectedData,
        };
      }

      return {
        success: true,
        stageComplete: false,
        nextQuestion: this.getCurrentPrompt(mode),
        collectedData: this.collectedData,
      };
    } catch (error) {
      this.logger.error('Error processing address:', error);
      return {
        success: false,
        error: 'Processing error',
        message: promptsConfig.errors.technicalError[mode],
      };
    }
  }

  /**
   * Process unit number response
   * Handle "no", "none", "N/A" as null
   * @param {string} userResponse - User response
   * @param {Object} sessionData - Session data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processUnitNumberResponse(userResponse, sessionData, mode) {
    const normalized = userResponse.toLowerCase().trim();

    // Check for negative responses
    const negativeResponses = ['no', 'none', 'n/a', 'nope', "don't have", "no unit", "it's a house"];
    const isNegative = negativeResponses.some(neg => normalized.includes(neg));

    if (isNegative) {
      // No unit number
      this.collectedData.unit_number = null;
      this.currentQuestionIndex++;

      // Check if stage is complete
      if (this.currentQuestionIndex >= this.config.questions.length) {
        this.isComplete = true;
        return {
          success: true,
          stageComplete: true,
          collectedData: this.collectedData,
          message: promptsConfig.specialCases.noUnit[mode],
        };
      }

      return {
        success: true,
        stageComplete: false,
        nextQuestion: this.getCurrentPrompt(mode),
        message: promptsConfig.specialCases.noUnit[mode],
      };
    }

    // Extract unit number using LLM
    const extraction = await this.llmClient.extractEntity(
      'unit',
      userResponse,
      mode
    );

    const unitNumber = extraction.extracted?.unit;

    if (unitNumber) {
      this.collectedData.unit_number = unitNumber;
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

      return {
        success: true,
        stageComplete: false,
        nextQuestion: this.getCurrentPrompt(mode),
      };
    }

    // Couldn't extract unit number
    return {
      success: false,
      needsClarification: true,
      message: promptsConfig.clarifications.specific[mode],
    };
  }

  /**
   * Process email response
   * Handle "no email", "don't have" as null
   * @param {string} userResponse - User response
   * @param {Object} sessionData - Session data
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Processing result
   */
  async processEmailResponse(userResponse, sessionData, mode) {
    const normalized = userResponse.toLowerCase().trim();

    // Check for negative responses
    const negativeResponses = ['no email', 'no', 'none', "don't have", "i don't have email"];
    const isNegative = negativeResponses.some(neg => normalized.includes(neg));

    if (isNegative) {
      // No email
      this.collectedData.email = null;
      this.currentQuestionIndex++;
      this.isComplete = true; // Email is last question in contact stage

      return {
        success: true,
        stageComplete: true,
        collectedData: this.collectedData,
        message: promptsConfig.specialCases.noEmail[mode],
      };
    }

    // Extract email using LLM
    const extraction = await this.llmClient.extractEntity(
      'email',
      userResponse,
      mode
    );

    const email = extraction.extracted?.email;

    if (email) {
      this.collectedData.email = email;
      this.currentQuestionIndex++;
      this.isComplete = true;

      return {
        success: true,
        stageComplete: true,
        collectedData: this.collectedData,
      };
    }

    // Couldn't extract email
    return {
      success: false,
      needsClarification: true,
      message: this.generateValidationErrorMessage('email', 'Invalid email format', mode),
    };
  }

  /**
   * Get formatted full address
   * @returns {string} Full formatted address
   */
  getFullAddress() {
    return formatFullAddress(this.collectedData);
  }

  /**
   * Override: Get collected data with full address
   * @returns {Object} Collected data including formatted full address
   */
  getData() {
    return {
      ...this.collectedData,
      full_address: this.getFullAddress(),
    };
  }
}

module.exports = ContactStage;
