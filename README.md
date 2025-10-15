# Financial Verification System 🔐

> Multi-stage conversational verification system for financial services with LLM-powered natural language understanding.

[![Node.js](https://img.shields.io/badge/Node.js-20.x-green.svg)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/tests-40%2F40%20passing-brightgreen.svg)](tests/)
[![Coverage](https://img.shields.io/badge/coverage-76%25-brightgreen.svg)](coverage/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

---

## 🌟 Overview

An intelligent verification system that conducts natural conversations to verify user identity and collect financial information through a three-stage flow:

- **Stage 1: Identity Verification** - Secure 2-attempt identity gate
- **Stage 2: Contact Information** - Address and email collection
- **Stage 3: Employment & Financial** - Income and tenure verification with discrepancy detection

**Key Features:**
- 🤖 LLM-powered natural language understanding
- 🎙️ Voice-optimized conversational prompts
- 🔒 Security-first design with 2-attempt identity gate
- 📊 Automatic tenure discrepancy detection (15-month threshold)
- ✅ 40/40 tests passing with 76% coverage
- 🎮 Interactive conversation simulator

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run tests (no API key required - uses mock mode)
npm test

# Try the interactive simulator
npm run simulator

# Start the API server
npm run dev
```

**That's it!** No database setup required for testing.

---

## 📦 Installation

### Prerequisites
- Node.js 20.x or higher
- (Optional) OpenAI or Anthropic API key for production use

### Setup

```bash
# 1. Clone and install
git clone <repository-url>
cd Fuse
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env and add your API key (optional for testing)

# 3. Test the system
npm test

# 4. Run interactive simulator
npm run simulator
```

---

## 🎯 Features

### Core Features ✅

| Feature | Description |
|---------|-------------|
| **Identity Gate** | Max 2 attempts, exact match validation, no field hints on failure |
| **State Machine** | Clean flow: INITIAL → IDENTITY → CONTACT → EMPLOYMENT → COMPLETED |
| **Financial Logic** | Job tenure discrepancy detection with 15-month threshold |
| **Voice Optimization** | Digit-by-digit SSN, amount confirmations, natural pauses |
| **Entity Extraction** | LLM-powered parsing of dates, names, addresses, amounts |
| **Multi-Channel** | Support for both text chat and voice interfaces |
| **Edge Cases** | Self-employed handling, optional fields, retry logic |

### Bonus Features 🎁

| Feature | Description |
|---------|-------------|
| **Interactive Simulator** | Test conversations with real-time state visualization |
| **Mock Data Generator** | Generate realistic test scenarios using Faker.js |
| **Conversation Logger** | Track conversations with quality metrics (efficiency, clarity) |
| **Quality Metrics** | Automatic scoring: turns, duration, clarifications, errors |

---

## 📊 Testing

### Run Tests

```bash
# All tests with coverage
npm test

# Unit tests only
npm run test:unit

# Watch mode
npm run test:watch
```

### Test Results

- ✅ **40/40 tests passing**
- ✅ **76% code coverage** (exceeds 70% requirement)
- ✅ **8 E2E test scenarios** from mock_test_data.json

### Test Scenarios

1. ✅ `successful_verification` - Complete successful flow
2. ✅ `self_employed_applicant` - Self-employed (no tenure required)
3. ❌ `identity_verification_failure` - Fails after 2 attempts
4. ⚠️ `job_tenure_discrepancy` - Tenure differs >15 months, requires explanation
5. ✅ `no_email_provided` - Optional field handling
6. ⚠️ `address_with_unit_clarification` - Unit number prompt
7. ⚠️ `recent_job_change` - Recent employment change
8. ✅ `partial_identity_failure_then_success` - Retry succeeds on 2nd attempt

---

## 🎮 Interactive Simulator

The easiest way to test the system:

```bash
# Interactive mode - type responses manually
npm run simulator

# Automated mode - run all 8 scenarios
npm run simulator:automated

# Run specific scenario
npm run simulator:scenario successful_verification
```

**Features:**
- Step-by-step conversation flow
- Real-time state visualization
- Conversation history display
- Quality metrics reporting

---

## 🔌 API Usage

### Start Server

```bash
npm run dev
# Server runs on http://localhost:3000
```

### API Endpoints

#### 1. Create Session

```bash
curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "John Doe",
      "date_of_birth": "1990-01-15",
      "ssn_last_four": "1234",
      "job_tenure_months": 24
    },
    "mode": "text"
  }'
```

#### 2. Send Message

```bash
curl -X POST http://localhost:3000/api/verification/sessions/:sessionId/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "John Doe"}'
```

#### 3. Get Session Status

```bash
curl http://localhost:3000/api/verification/sessions/:sessionId
```

**📖 See [docs/api/API_TESTING_GUIDE.md](docs/api/API_TESTING_GUIDE.md) for complete API documentation with examples.**

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│     Client (Chat / Voice / Simulator)   │
└──────────────────┬──────────────────────┘
                   │
┌──────────────────▼──────────────────────┐
│         Express API Gateway              │
│     /api/verification/*                  │
└──────────────────┬──────────────────────┘
                   │
┌──────────────────▼──────────────────────┐
│    Verification Orchestrator             │
│      (State Machine)                     │
│  INITIAL → IDENTITY → CONTACT →          │
│            EMPLOYMENT → COMPLETED        │
└──────┬───────────┬──────────┬───────────┘
       │           │          │
┌──────▼──┐  ┌────▼───┐  ┌───▼──────┐
│Identity │  │Contact │  │Employment│
│  Stage  │  │ Stage  │  │  Stage   │
└──────┬──┘  └────┬───┘  └───┬──────┘
       │          │          │
       └──────────┼──────────┘
                  │
┌─────────────────▼──────────────────────┐
│        LLM Client (Mock/Real)           │
│  • OpenAI GPT-4                         │
│  • Anthropic Claude                     │
│  • Mock mode for testing                │
└─────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
Fuse/
├── src/
│   ├── config/                    # Configuration
│   │   ├── stages.config.js       # Stage definitions & questions
│   │   └── prompts.config.js      # Voice-optimized prompts
│   │
│   ├── stages/                    # Verification stages
│   │   ├── BaseStage.js           # Base class for all stages
│   │   ├── IdentityStage.js       # Identity gate (max 2 attempts)
│   │   ├── ContactStage.js        # Contact information
│   │   └── EmploymentStage.js     # Financial logic & tenure check
│   │
│   ├── services/                  # Core services
│   │   ├── LLMClient.js           # LLM integration (OpenAI/Anthropic/Mock)
│   │   ├── VerificationOrchestrator.js  # State machine
│   │   └── ConversationLogger.js   # Conversation tracking & metrics
│   │
│   ├── routes/                    # API routes
│   │   └── verification.routes.js
│   │
│   ├── utils/                     # Utilities
│   │   ├── validators.js          # Zod-based validation
│   │   └── logger.js              # Winston logger
│   │
│   ├── simulator/                 # Testing tools
│   │   ├── cli.js                 # Interactive simulator
│   │   └── generate-mock-data.js  # Mock data generator
│   │
│   └── index.js                   # Main server entry point
│
├── tests/
│   ├── setup.js                   # Jest setup
│   └── unit/
│       └── validators.test.js     # Validator tests (40 passing)
│
├── docs/                          # Documentation
│   ├── planning/                  # Planning documents
│   ├── api/                       # API documentation
│   └── examples/                  # Example conversations
│
├── .env.example                   # Environment template
├── .gitignore                     # Git ignore rules
├── package.json                   # Dependencies & scripts
├── QUICKSTART.md                  # 5-minute setup guide
└── README.md                      # This file
```

---

## ⚙️ Configuration

### Environment Variables

```bash
# LLM Provider (choose one)
OPENAI_API_KEY=sk-your-key          # OpenAI GPT-4
ANTHROPIC_API_KEY=sk-ant-your-key   # Anthropic Claude

# System Configuration
NODE_ENV=development
PORT=3000
LLM_MODEL=gpt-4-turbo-preview

# Testing
MOCK_LLM_RESPONSES=true             # Use mock mode (no API key needed)

# System Rules
JOB_TENURE_THRESHOLD_MONTHS=15      # Discrepancy threshold
MAX_IDENTITY_ATTEMPTS=2             # Identity gate limit
SESSION_TIMEOUT_MINUTES=30          # Session expiry

# Logging
LOG_LEVEL=info
ENABLE_CONVERSATION_LOGGING=true
```

**💡 Tip:** For testing without API keys, set `MOCK_LLM_RESPONSES=true`

---

## 🔐 Security Features

- ✅ **No Field Hints**: Failed identity verification never reveals which field was incorrect
- ✅ **2-Attempt Limit**: Identity gate with graceful termination after 2 failed attempts
- ✅ **Input Validation**: Zod-based validation for all user inputs
- ✅ **Session Timeout**: 30-minute inactivity timeout
- ✅ **Audit Logging**: All verification attempts logged
- ✅ **PII Handling**: Designed for encryption at rest (AES-256-GCM)

**📖 See [docs/planning/DESIGN_DECISIONS.md](docs/planning/DESIGN_DECISIONS.md) for complete security documentation.**

---

## 📚 Documentation

- **[QUICKSTART.md](QUICKSTART.md)** - Get started in 5 minutes
- **[docs/api/API_TESTING_GUIDE.md](docs/api/API_TESTING_GUIDE.md)** - Complete API examples
- **[docs/planning/PLANNING.md](docs/planning/PLANNING.md)** - Technical specification (2,200+ lines)
- **[docs/planning/DESIGN_DECISIONS.md](docs/planning/DESIGN_DECISIONS.md)** - Architecture & security
- **[docs/examples/EXAMPLE_CONVERSATIONS.md](docs/examples/EXAMPLE_CONVERSATIONS.md)** - 11 conversation examples

---

## 🛠️ Development

### Available Scripts

```bash
npm run dev          # Start development server with auto-reload
npm test             # Run all tests with coverage
npm run test:watch   # Run tests in watch mode
npm run lint         # Check code style
npm run lint:fix     # Fix linting issues
npm run simulator    # Interactive conversation simulator
npm run generate-mock -- 20  # Generate 20 test scenarios
```

### Adding New Features

1. Create feature branch
2. Add tests (maintain 70%+ coverage)
3. Update documentation
4. Run `npm test` and `npm run lint`
5. Submit pull request

---

## 🐛 Troubleshooting

### Common Issues

**Tests failing?**
```bash
# Use mock mode
MOCK_LLM_RESPONSES=true npm test
```

**Port 3000 in use?**
```bash
# Change port in .env
PORT=3001
```

**LLM connection error?**
```bash
# Check API key or use mock mode
MOCK_LLM_RESPONSES=true
```

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug npm run dev

# Verbose test output
npm test -- --verbose
```

---

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details

---

## 🙏 Acknowledgments

Built with:
- [Node.js](https://nodejs.org/) & [Express.js](https://expressjs.com/)
- [OpenAI GPT-4](https://openai.com/) / [Anthropic Claude](https://anthropic.com/)
- [Jest](https://jestjs.io/) testing framework
- [Zod](https://zod.dev/) validation library
- [Faker.js](https://fakerjs.dev/) for mock data generation

---

## 📞 Support

- 📖 Documentation: See [docs/](docs/) folder
- 🐛 Issues: Open an issue on GitHub
- 💡 Questions: Check [docs/api/API_TESTING_GUIDE.md](docs/api/API_TESTING_GUIDE.md)

---

<div align="center">

**🚀 Ready to get started?**

```bash
npm install && npm test && npm run simulator
```

**Made with ❤️ by Wilber Jimenez Hernandez for secure financial verification**

</div>
