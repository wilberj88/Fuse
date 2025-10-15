# Quick Start Guide

Get the Financial Verification System up and running in 5 minutes!

## Installation

```bash
# 1. Install dependencies
npm install

# 2. Create environment file
cp .env.example .env

# 3. (Optional) Add your API key
# Edit .env and add either:
#   OPENAI_API_KEY=sk-your-key-here
# OR
#   ANTHROPIC_API_KEY=sk-ant-your-key-here
```

## Quick Test (No API Key Required!)

You can test the entire system without any API keys using mock mode:

```bash
# Run tests (uses mock LLM responses automatically)
npm test

# Try the interactive simulator
npm run simulator

# Run all test scenarios automatically
npm run simulator:automated

# Generate mock test data
npm run generate-mock -- 20
```

## Start the Server

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

## Test the API

### 1. Create a Session

```bash
curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "John Doe",
      "date_of_birth": "1985-03-15",
      "ssn_last_four": "1234",
      "job_tenure_months": 36
    },
    "mode": "text"
  }'
```

Response:
```json
{
  "success": true,
  "sessionId": "uuid-here",
  "message": "Hello, thank you for calling...",
  "state": "STAGE_1_IDENTITY"
}
```

### 2. Send a Message

```bash
curl -X POST http://localhost:3000/api/verification/sessions/{sessionId}/messages \
  -H "Content-Type: application/json" \
  -d '{
    "message": "John Doe"
  }'
```

### 3. Get Session Status

```bash
curl http://localhost:3000/api/verification/sessions/{sessionId}
```

## Interactive Simulator

The easiest way to test is using the interactive simulator:

```bash
npm run simulator
```

This will:
1. Show you available test scenarios
2. Let you type responses manually
3. Show state transitions and validation
4. Display the final result

## Test Scenarios

The system includes 8 pre-configured test scenarios from `mock_test_data.json`:

1. **successful_verification** - Standard flow, everything correct
2. **self_employed_applicant** - Self-employed with no job tenure
3. **identity_verification_failure** - Fails after 2 attempts
4. **job_tenure_discrepancy** - Tenure differs >15 months
5. **no_email_provided** - Optional email field left empty
6. **address_with_unit_clarification** - User forgets unit number initially
7. **recent_job_change** - Recent job change scenario
8. **partial_identity_failure_then_success** - First attempt fails, second succeeds

Run a specific scenario:
```bash
npm run simulator:scenario successful_verification
```

## Project Structure

```
src/
├── config/           # Configuration files
│   ├── stages.config.js
│   └── prompts.config.js
├── stages/           # Stage implementations
│   ├── BaseStage.js
│   ├── IdentityStage.js
│   ├── ContactStage.js
│   └── EmploymentStage.js
├── services/         # Core services
│   ├── LLMClient.js
│   ├── VerificationOrchestrator.js
│   └── ConversationLogger.js
├── routes/           # API routes
│   └── verification.routes.js
├── utils/            # Utilities
│   ├── validators.js
│   └── logger.js
├── simulator/        # Testing tools
│   ├── cli.js
│   └── generate-mock-data.js
└── index.js          # Main entry point

tests/
├── setup.js
└── unit/
    └── validators.test.js
```

## Key Features

### 1. Identity Gate
- Maximum 2 attempts
- Exact match validation
- Never reveals which field failed
- Graceful termination on failure

### 2. Financial Logic
- Job tenure discrepancy detection (15-month threshold)
- Automatic clarification prompts
- Self-employed handling (no tenure required)

### 3. Voice Optimization
- Digit-by-digit SSN pronunciation
- Amount confirmations
- Natural pauses and transitions

### 4. Security
- PII encryption support
- Audit logging
- Session timeout (30 minutes)
- Input validation

## Configuration

Key environment variables (see `.env.example` for all options):

```bash
# LLM Provider
LLM_PROVIDER=openai                  # or 'anthropic'
OPENAI_API_KEY=sk-your-key
LLM_MODEL=gpt-4-turbo-preview

# Testing
MOCK_LLM_RESPONSES=true              # No API key needed!

# System
JOB_TENURE_THRESHOLD_MONTHS=15       # Discrepancy threshold
MAX_IDENTITY_ATTEMPTS=2              # Identity gate limit
SESSION_TIMEOUT_MINUTES=30           # Session expiry

# Logging
LOG_LEVEL=info
ENABLE_CONVERSATION_LOGGING=true
```

## Next Steps

- Read [PLANNING.md](./PLANNING.md) for complete technical documentation
- Read [DESIGN_DECISIONS.md](./DESIGN_DECISIONS.md) for architecture rationale
- Read [EXAMPLE_CONVERSATIONS.md](./EXAMPLE_CONVERSATIONS.md) for conversation examples
- See [README.md](./README.md) for API documentation

## Troubleshooting

### Tests failing?
Make sure `MOCK_LLM_RESPONSES=true` is set in your environment

### Server won't start?
Check that port 3000 is available or set a different `PORT` in `.env`

### API not responding?
Verify the server is running: `curl http://localhost:3000/api/verification/health`

## Support

For issues or questions, check the documentation files or review the code comments.

---

**Ready in 5 minutes!** ✨
