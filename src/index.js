/**
 * Main Entry Point
 * Financial Verification System
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Services
const LLMClient = require('./services/LLMClient');
const VerificationOrchestrator = require('./services/VerificationOrchestrator');
const ConversationLogger = require('./services/ConversationLogger');

// Routes
const verificationRoutes = require('./routes/verification.routes');

// Utilities
const logger = require('./utils/logger');

// Configuration
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Initialize LLM Client
 */
function initializeLLMClient() {
  const config = {
    provider: process.env.LLM_PROVIDER || (process.env.OPENAI_API_KEY ? 'openai' : 'anthropic'),
    openaiApiKey: process.env.OPENAI_API_KEY,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.LLM_MODEL,
    mockMode: process.env.MOCK_LLM_RESPONSES === 'true',
  };

  return new LLMClient(config, logger);
}

/**
 * Initialize Conversation Logger
 */
function initializeConversationLogger() {
  const config = {
    enabled: process.env.ENABLE_CONVERSATION_LOGGING !== 'false',
    logsDir: process.env.CONVERSATION_LOGS_DIR,
  };

  return new ConversationLogger(config, logger);
}

/**
 * Initialize Express App
 */
function initializeApp() {
  const app = express();

  // Middleware
  app.use(helmet()); // Security headers
  app.use(cors()); // CORS
  app.use(express.json()); // JSON body parser
  app.use(express.urlencoded({ extended: true })); // URL-encoded body parser

  // Logging
  if (NODE_ENV !== 'test') {
    app.use(morgan('combined'));
  }

  // Initialize services
  const llmClient = initializeLLMClient();
  const conversationLogger = initializeConversationLogger();
  const orchestrator = new VerificationOrchestrator(llmClient, logger, conversationLogger);

  // Store orchestrator in app for route access
  app.set('orchestrator', orchestrator);

  // Routes
  app.use('/api/verification', verificationRoutes);

  // Root endpoint
  app.get('/', (req, res) => {
    res.json({
      service: 'Financial Verification System',
      version: '1.0.0',
      status: 'running',
      endpoints: {
        health: '/api/verification/health',
        createSession: 'POST /api/verification/sessions',
        sendMessage: 'POST /api/verification/sessions/:sessionId/messages',
        getSession: 'GET /api/verification/sessions/:sessionId',
        getConversation: 'GET /api/verification/sessions/:sessionId/conversation',
      },
    });
  });

  // Error handling middleware
  app.use((err, req, res, next) => {
    logger.error('Error:', err);

    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    res.status(statusCode).json({
      success: false,
      error: message,
      ...(NODE_ENV === 'development' && { stack: err.stack }),
    });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: 'Endpoint not found',
    });
  });

  return { app, orchestrator };
}

/**
 * Start Server
 */
function startServer() {
  const { app, orchestrator } = initializeApp();

  const server = app.listen(PORT, () => {
    logger.info(`🚀 Server running on port ${PORT}`);
    logger.info(`📝 Environment: ${NODE_ENV}`);
    logger.info(`🤖 LLM Mock Mode: ${process.env.MOCK_LLM_RESPONSES === 'true'}`);
    logger.info(`📊 Conversation Logging: ${process.env.ENABLE_CONVERSATION_LOGGING !== 'false'}`);
  });

  // Cleanup on shutdown
  const cleanup = () => {
    logger.info('Shutting down server...');

    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });

    // Force close after 10 seconds
    setTimeout(() => {
      logger.error('Forcing shutdown...');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', cleanup);
  process.on('SIGINT', cleanup);

  // Session cleanup interval (every 30 minutes)
  const cleanupInterval = setInterval(() => {
    const timeoutMinutes = parseInt(process.env.SESSION_TIMEOUT_MINUTES || '30', 10);
    orchestrator.cleanupExpiredSessions(timeoutMinutes);
  }, 30 * 60 * 1000);

  process.on('exit', () => {
    clearInterval(cleanupInterval);
  });

  return server;
}

// Start server if running directly
if (require.main === module) {
  startServer();
}

// Export for testing
module.exports = { initializeApp, startServer };
