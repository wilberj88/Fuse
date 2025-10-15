/**
 * Verification Routes
 * API endpoints for verification flow
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const router = express.Router();

/**
 * POST /api/verification/sessions
 * Create a new verification session
 *
 * Body:
 * - applicationData: Object with verification data
 * - mode: 'text' or 'voice' (optional, default: 'text')
 */
router.post(
  '/sessions',
  [
    body('applicationData').isObject().withMessage('Application data is required'),
    body('applicationData.name').notEmpty().withMessage('Name is required'),
    body('applicationData.date_of_birth').notEmpty().withMessage('Date of birth is required'),
    body('applicationData.ssn_last_four').isLength({ min: 4, max: 4 }).withMessage('SSN last 4 digits required'),
    body('mode').optional().isIn(['text', 'voice']).withMessage('Mode must be text or voice'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const { applicationData, mode = 'text' } = req.body;
      const orchestrator = req.app.get('orchestrator');

      // Generate session ID
      const sessionId = require('uuid').v4();

      // Create session
      const result = orchestrator.createSession(sessionId, applicationData, mode);

      res.status(201).json({
        success: true,
        sessionId,
        message: result.message,
        state: result.state,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/verification/sessions/:sessionId/messages
 * Process a user message
 *
 * Body:
 * - message: String with user's message
 */
router.post(
  '/sessions/:sessionId/messages',
  [
    param('sessionId').isUUID().withMessage('Invalid session ID'),
    body('message').notEmpty().withMessage('Message is required'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const { sessionId } = req.params;
      const { message } = req.body;
      const orchestrator = req.app.get('orchestrator');

      // Check if session exists
      if (!orchestrator.isSessionActive(sessionId)) {
        return res.status(404).json({
          success: false,
          error: 'Session not found or inactive',
        });
      }

      // Process message
      const result = await orchestrator.processMessage(sessionId, message);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/verification/sessions/:sessionId
 * Get session details
 */
router.get(
  '/sessions/:sessionId',
  [param('sessionId').isUUID().withMessage('Invalid session ID')],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const { sessionId } = req.params;
      const orchestrator = req.app.get('orchestrator');

      const session = orchestrator.getSession(sessionId);

      if (!session) {
        return res.status(404).json({
          success: false,
          error: 'Session not found',
        });
      }

      res.json({
        success: true,
        session: {
          sessionId: session.sessionId,
          state: session.state,
          currentStage: session.currentStage,
          metadata: session.metadata,
          outcome: session.outcome,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/verification/sessions/:sessionId/conversation
 * Get conversation history
 */
router.get(
  '/sessions/:sessionId/conversation',
  [param('sessionId').isUUID().withMessage('Invalid session ID')],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const { sessionId } = req.params;
      const orchestrator = req.app.get('orchestrator');

      const session = orchestrator.getSession(sessionId);

      if (!session) {
        return res.status(404).json({
          success: false,
          error: 'Session not found',
        });
      }

      res.json({
        success: true,
        conversationHistory: session.conversationHistory,
        metadata: session.metadata,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/verification/sessions/:sessionId
 * Delete a session
 */
router.delete(
  '/sessions/:sessionId',
  [param('sessionId').isUUID().withMessage('Invalid session ID')],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const { sessionId } = req.params;
      const orchestrator = req.app.get('orchestrator');

      orchestrator.deleteSession(sessionId);

      res.json({
        success: true,
        message: 'Session deleted',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/verification/health
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
