/**
 * Jest Test Setup
 * Global configuration and helpers for tests
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.MOCK_LLM_RESPONSES = 'true';
process.env.LOG_LEVEL = 'error'; // Reduce logging noise in tests
process.env.ENABLE_CONVERSATION_LOGGING = 'false';

// Global test timeout
jest.setTimeout(10000); // 10 seconds

// Mock console methods to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  // Keep error for debugging
  error: console.error,
};
