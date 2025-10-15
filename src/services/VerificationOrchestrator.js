/**
 * VerificationOrchestrator Class
 * State machine that manages the complete verification flow
 * Coordinates all stages: Identity → Contact → Employment → Complete
 */

const IdentityStage = require('../stages/IdentityStage');
const ContactStage = require('../stages/ContactStage');
const EmploymentStage = require('../stages/EmploymentStage');
const stagesConfig = require('../config/stages.config');
const promptsConfig = require('../config/prompts.config');

// State constants
const States = {
  INITIAL: 'INITIAL',
  STAGE_1_IDENTITY: 'STAGE_1_IDENTITY',
  STAGE_2_CONTACT: 'STAGE_2_CONTACT',
  STAGE_3_EMPLOYMENT: 'STAGE_3_EMPLOYMENT',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
};

class VerificationOrchestrator {
  /**
   * @param {Object} llmClient - LLM client instance
   * @param {Object} logger - Logger instance
   * @param {Object} conversationLogger - Conversation logger (optional)
   */
  constructor(llmClient, logger, conversationLogger = null) {
    this.llmClient = llmClient;
    this.logger = logger;
    this.conversationLogger = conversationLogger;

    // Initialize stages
    this.stages = {
      identity: new IdentityStage(
        stagesConfig.stages.identity,
        llmClient,
        logger
      ),
      contact: new ContactStage(
        stagesConfig.stages.contact,
        llmClient,
        logger
      ),
      employment: new EmploymentStage(
        stagesConfig.stages.employment,
        llmClient,
        logger
      ),
    };

    // Session state
    this.sessions = new Map();
  }

  /**
   * Create a new verification session
   * @param {string} sessionId - Unique session identifier
   * @param {Object} applicationData - Application data for verification
   * @param {string} mode - 'text' or 'voice'
   * @returns {Object} Session initialization result
   */
  createSession(sessionId, applicationData, mode = 'text') {
    const session = {
      sessionId,
      state: States.INITIAL,
      mode,
      applicationData,
      currentStage: null,
      collectedData: {},
      conversationHistory: [],
      metadata: {
        createdAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        turnCount: 0,
      },
      outcome: null,
      pendingConfirmation: null, // Track pending confirmations
    };

    this.sessions.set(sessionId, session);

    this.logger.info(`Session created: ${sessionId}`, { mode });

    if (this.conversationLogger) {
      this.conversationLogger.logSessionStart(sessionId, applicationData);
    }

    // Return greeting and first question
    const greeting = promptsConfig.greetings.initial[mode];
    const firstQuestion = this.stages.identity.getCurrentPrompt(mode);

    // Transition to identity stage
    session.state = States.STAGE_1_IDENTITY;
    session.currentStage = 'identity';

    this.logConversation(sessionId, 'assistant', `${greeting} ${firstQuestion}`);

    return {
      success: true,
      sessionId,
      message: `${greeting} ${firstQuestion}`,
      state: session.state,
    };
  }

  /**
   * Process user message
   * @param {string} sessionId - Session identifier
   * @param {string} userMessage - User's message
   * @returns {Promise<Object>} Processing result with assistant response
   */
  async processMessage(sessionId, userMessage) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return {
        success: false,
        error: 'Session not found',
      };
    }

    // Update last activity
    session.metadata.lastActivityAt = new Date().toISOString();
    session.metadata.turnCount++;

    // Log user message
    this.logConversation(sessionId, 'user', userMessage);

    try {
      // Get current stage
      const stage = this.stages[session.currentStage];

      if (!stage) {
        throw new Error(`Invalid stage: ${session.currentStage}`);
      }

      // Check if we're awaiting a confirmation response
      if (session.pendingConfirmation) {
        const confirmationResult = await this.processConfirmationResponse(
          sessionId,
          userMessage,
          stage
        );
        return confirmationResult;
      }

      // Process response through current stage
      const result = await stage.processResponse(
        userMessage,
        {
          applicationData: session.applicationData,
          mode: session.mode,
          ...session.collectedData,
        },
        session.mode
      );

      this.logger.info(`Stage processing result: ${session.currentStage}`, result);

      // Handle different result types
      if (result.needsConfirmation) {
        // Low confidence extraction - ask for confirmation
        // Store pending confirmation data
        session.pendingConfirmation = {
          questionId: stage.getCurrentQuestion().id,
          value: result.extractedValue,
          confidence: result.confidence,
        };
        
        this.logConversation(sessionId, 'assistant', result.confirmationPrompt);
        return {
          success: true,
          message: result.confirmationPrompt,
          state: session.state,
          needsConfirmation: true,
        };
      }

      if (result.needsClarification) {
        // Couldn't extract - ask again
        this.logConversation(sessionId, 'assistant', result.message);
        return {
          success: true,
          message: result.message,
          state: session.state,
          needsClarification: true,
        };
      }

      if (result.validationError) {
        // Validation failed - provide guidance
        this.logConversation(sessionId, 'assistant', result.message);
        return {
          success: true,
          message: result.message,
          state: session.state,
          validationError: true,
        };
      }

      if (result.shouldTerminate) {
        // Identity verification failed - terminate
        return this.handleTermination(sessionId, result);
      }

      if (result.shouldRetry) {
        // Identity verification failed - retry
        const retryMessage = stage.startNewAttempt(session.mode);
        this.logConversation(sessionId, 'assistant', retryMessage);
        return {
          success: true,
          message: retryMessage,
          state: session.state,
          retry: true,
        };
      }

      if (result.tenureDiscrepancy) {
        // Tenure discrepancy detected - ask for explanation
        this.logConversation(sessionId, 'assistant', result.message);
        return {
          success: true,
          message: result.message,
          state: session.state,
          tenureDiscrepancy: true,
        };
      }

      if (result.stageComplete) {
        // Stage completed - move to next stage or complete verification
        return await this.handleStageComplete(sessionId, result);
      }

      // Continue with next question in current stage
      if (result.nextQuestion) {
        const message = result.message
          ? `${result.message} ${result.nextQuestion}`
          : result.nextQuestion;

        this.logConversation(sessionId, 'assistant', message);

        return {
          success: true,
          message,
          state: session.state,
        };
      }

      // Unexpected result
      throw new Error('Unexpected processing result');
    } catch (error) {
      this.logger.error('Error processing message:', error);

      const errorMessage = promptsConfig.errors.technicalError[session.mode];
      this.logConversation(sessionId, 'assistant', errorMessage);

      return {
        success: false,
        error: 'Processing error',
        message: errorMessage,
      };
    }
  }

  /**
   * Process confirmation response (yes/no)
   * @param {string} sessionId - Session identifier
   * @param {string} userMessage - User's response
   * @param {Object} stage - Current stage instance
   * @returns {Promise<Object>} Processing result
   */
  async processConfirmationResponse(sessionId, userMessage, stage) {
    const session = this.sessions.get(sessionId);
    const pending = session.pendingConfirmation;

    // Check if user confirmed
    const isConfirmed = this.isConfirmationYes(userMessage);
    const isDenied = this.isConfirmationNo(userMessage);

    if (!isConfirmed && !isDenied) {
      // User didn't provide clear yes/no - ask for clarification
      const clarificationMessage = promptsConfig.clarifications.generic[session.mode];
      this.logConversation(sessionId, 'assistant', clarificationMessage);
      return {
        success: true,
        message: clarificationMessage,
        state: session.state,
        needsConfirmation: true,
      };
    }

    // Clear pending confirmation
    session.pendingConfirmation = null;

    if (isDenied) {
      // User denied - ask the question again
      const questionPrompt = stage.getCurrentPrompt(session.mode);
      this.logConversation(sessionId, 'assistant', questionPrompt);
      return {
        success: true,
        message: questionPrompt,
        state: session.state,
      };
    }

    // User confirmed - process the pending value
    const result = await stage.processConfirmedValue(
      pending.questionId,
      pending.value,
      {
        applicationData: session.applicationData,
        mode: session.mode,
        ...session.collectedData,
      },
      session.mode
    );

    this.logger.info(`Confirmation processed: ${pending.questionId}`, result);

    // Handle the result similar to normal processing
    if (result.validationError) {
      this.logConversation(sessionId, 'assistant', result.message);
      return {
        success: true,
        message: result.message,
        state: session.state,
        validationError: true,
      };
    }

    if (result.shouldTerminate) {
      return this.handleTermination(sessionId, result);
    }

    if (result.shouldRetry) {
      const retryMessage = stage.startNewAttempt(session.mode);
      this.logConversation(sessionId, 'assistant', retryMessage);
      return {
        success: true,
        message: retryMessage,
        state: session.state,
        retry: true,
      };
    }

    if (result.tenureDiscrepancy) {
      this.logConversation(sessionId, 'assistant', result.message);
      return {
        success: true,
        message: result.message,
        state: session.state,
        tenureDiscrepancy: true,
      };
    }

    if (result.stageComplete) {
      return await this.handleStageComplete(sessionId, result);
    }

    // Continue with next question
    if (result.nextQuestion) {
      const message = result.message
        ? `${result.message} ${result.nextQuestion}`
        : result.nextQuestion;

      this.logConversation(sessionId, 'assistant', message);

      return {
        success: true,
        message,
        state: session.state,
      };
    }

    throw new Error('Unexpected confirmation processing result');
  }

  /**
   * Check if user response is affirmative
   * @param {string} response - User's response
   * @returns {boolean} True if affirmative
   */
  isConfirmationYes(response) {
    const normalizedResponse = response.toLowerCase().trim();
    const yesPatterns = [
      'yes',
      'yeah',
      'yep',
      'yup',
      'correct',
      'right',
      'that\'s right',
      'that is right',
      'that\'s correct',
      'that is correct',
      'affirmative',
      'sure',
      'ok',
      'okay',
      'uh huh',
      'mhmm',
    ];

    return yesPatterns.some(pattern => normalizedResponse.includes(pattern));
  }

  /**
   * Check if user response is negative
   * @param {string} response - User's response
   * @returns {boolean} True if negative
   */
  isConfirmationNo(response) {
    const normalizedResponse = response.toLowerCase().trim();
    const noPatterns = [
      'no',
      'nope',
      'nah',
      'incorrect',
      'wrong',
      'that\'s wrong',
      'that is wrong',
      'that\'s incorrect',
      'that is incorrect',
      'not right',
      'not correct',
    ];

    return noPatterns.some(pattern => normalizedResponse.includes(pattern));
  }

  /**
   * Handle stage completion and transition to next stage
   * @param {string} sessionId - Session identifier
   * @param {Object} result - Stage completion result
   * @returns {Promise<Object>} Transition result
   */
  async handleStageComplete(sessionId, result) {
    const session = this.sessions.get(sessionId);

    // Merge collected data
    session.collectedData = {
      ...session.collectedData,
      ...result.collectedData,
    };

    this.logger.info(`Stage ${session.currentStage} completed`, {
      collectedData: result.collectedData,
    });

    // Determine next stage
    const transitions = {
      identity: 'contact',
      contact: 'employment',
      employment: null, // Complete
    };

    const nextStage = transitions[session.currentStage];

    if (!nextStage) {
      // All stages complete - verification successful
      return this.handleVerificationComplete(sessionId);
    }

    // Transition to next stage
    const previousStage = session.currentStage;
    session.currentStage = nextStage;

    // Update state
    const stateMap = {
      contact: States.STAGE_2_CONTACT,
      employment: States.STAGE_3_EMPLOYMENT,
    };
    session.state = stateMap[nextStage];

    // Get transition message
    const transitionKey = `${previousStage}To${nextStage.charAt(0).toUpperCase() + nextStage.slice(1)}`;
    const transitionMessage = promptsConfig.transitions[transitionKey]?.[session.mode] || '';

    // Get first question of next stage
    const nextQuestion = this.stages[nextStage].getCurrentPrompt(session.mode);

    const message = transitionMessage
      ? `${transitionMessage} ${nextQuestion}`
      : nextQuestion;

    this.logConversation(sessionId, 'assistant', message);

    return {
      success: true,
      message,
      state: session.state,
      stageTransition: true,
      previousStage,
      currentStage: nextStage,
    };
  }

  /**
   * Handle verification completion
   * @param {string} sessionId - Session identifier
   * @returns {Object} Completion result with summary
   */
  handleVerificationComplete(sessionId) {
    const session = this.sessions.get(sessionId);

    session.state = States.COMPLETED;
    session.outcome = 'success';
    session.metadata.completedAt = new Date().toISOString();

    this.logger.info(`Verification completed: ${sessionId}`);

    // Generate summary
    const summary = this.generateSummary(session);

    this.logConversation(sessionId, 'assistant', summary);

    if (this.conversationLogger) {
      this.conversationLogger.logSessionComplete(sessionId, {
        outcome: 'success',
        collectedData: session.collectedData,
        metadata: session.metadata,
      });
    }

    return {
      success: true,
      message: summary,
      state: States.COMPLETED,
      verificationComplete: true,
      collectedData: session.collectedData,
    };
  }

  /**
   * Handle verification termination (identity failure)
   * @param {string} sessionId - Session identifier
   * @param {Object} result - Termination result
   * @returns {Object} Termination result
   */
  handleTermination(sessionId, result) {
    const session = this.sessions.get(sessionId);

    session.state = States.FAILED;
    session.outcome = 'failed';
    session.metadata.completedAt = new Date().toISOString();
    session.metadata.failureReason = result.reason;

    this.logger.info(`Verification terminated: ${sessionId}`, {
      reason: result.reason,
    });

    this.logConversation(sessionId, 'assistant', result.message);

    if (this.conversationLogger) {
      this.conversationLogger.logSessionComplete(sessionId, {
        outcome: 'failed',
        reason: result.reason,
        metadata: session.metadata,
      });
    }

    return {
      success: false,
      message: result.message,
      state: States.FAILED,
      verificationFailed: true,
      reason: result.reason,
    };
  }

  /**
   * Generate verification summary
   * @param {Object} session - Session object
   * @returns {string} Summary message
   */
  generateSummary(session) {
    const template = promptsConfig.summary.template[session.mode];
    const data = session.collectedData;

    // Format date of birth
    const dob = new Date(data.date_of_birth);
    const dobFormatted = dob.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    // Format address
    const fullAddress = data.full_address || this.formatAddress(data);

    // Email line
    const emailLine = data.email
      ? promptsConfig.summary.emailPresent.replace('{email}', data.email)
      : promptsConfig.summary.emailAbsent;

    // Employment description
    const employmentDesc = data.employment_description || 'employed';

    // Fill template
    let summary = template
      .replace('{name}', data.name)
      .replace('{date_of_birth}', dobFormatted)
      .replace('{full_address}', fullAddress)
      .replace('{email_line}', emailLine)
      .replace('{monthly_income}', data.monthly_income)
      .replace('{monthly_income_words}', this.numberToWords(data.monthly_income))
      .replace('{employment_description}', employmentDesc);

    // Add final confirmation question
    return summary;
  }

  /**
   * Format address from components
   * @param {Object} data - Address data
   * @returns {string} Formatted address
   */
  formatAddress(data) {
    let address = data.street_address;
    if (data.unit_number) {
      address += `, ${data.unit_number}`;
    }
    address += `, ${data.city}, ${data.state}, ${data.zip_code}`;
    return address;
  }

  /**
   * Convert number to words (simple implementation)
   * @param {number} num - Number to convert
   * @returns {string} Number in words
   */
  numberToWords(num) {
    if (num < 1000) return num.toString();
    const thousands = Math.floor(num / 1000);
    const hundreds = num % 1000;
    if (hundreds === 0) return `${thousands} thousand`;
    return `${thousands} thousand ${hundreds}`;
  }

  /**
   * Log conversation turn
   * @param {string} sessionId - Session identifier
   * @param {string} role - 'user' or 'assistant'
   * @param {string} message - Message content
   */
  logConversation(sessionId, role, message) {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const turn = {
      role,
      message,
      timestamp: new Date().toISOString(),
    };

    session.conversationHistory.push(turn);

    if (this.conversationLogger) {
      this.conversationLogger.logTurn(sessionId, turn);
    }
  }

  /**
   * Get session data
   * @param {string} sessionId - Session identifier
   * @returns {Object|null} Session data or null if not found
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  /**
   * Get session state
   * @param {string} sessionId - Session identifier
   * @returns {string|null} Current state or null if not found
   */
  getSessionState(sessionId) {
    const session = this.sessions.get(sessionId);
    return session ? session.state : null;
  }

  /**
   * Check if session exists and is active
   * @param {string} sessionId - Session identifier
   * @returns {boolean} True if session exists and is active
   */
  isSessionActive(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    return session.state !== States.COMPLETED && session.state !== States.FAILED;
  }

  /**
   * Delete session
   * @param {string} sessionId - Session identifier
   */
  deleteSession(sessionId) {
    this.sessions.delete(sessionId);
    this.logger.info(`Session deleted: ${sessionId}`);
  }

  /**
   * Clean up expired sessions
   * @param {number} timeoutMinutes - Session timeout in minutes
   */
  cleanupExpiredSessions(timeoutMinutes = 30) {
    const now = Date.now();
    const timeout = timeoutMinutes * 60 * 1000;

    let cleanedCount = 0;

    for (const [sessionId, session] of this.sessions.entries()) {
      const lastActivity = new Date(session.metadata.lastActivityAt).getTime();

      if (now - lastActivity > timeout) {
        this.deleteSession(sessionId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.info(`Cleaned up ${cleanedCount} expired sessions`);
    }
  }
}

// Export States for use by other modules
VerificationOrchestrator.States = States;

module.exports = VerificationOrchestrator;
