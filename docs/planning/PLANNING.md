# Financial Verification System - Technical Planning

## Project Overview

Multi-stage verification system for financial services with chat and voice capabilities, powered by LLM for natural language understanding.

**Primary Goal**: Automated verification flow that validates user identity and collects financial information through conversational interactions.

---

## Table of Contents

1. [Deliverables](#deliverables)
2. [Architecture](#architecture)
3. [Project Structure](#project-structure)
4. [Identity Gate & Conversation Nodes](#identity-gate--conversation-nodes)
5. [Identity Verification Logic](#identity-verification-logic)
6. [Financial Logic Implementation](#financial-logic-implementation)
7. [Voice-Optimized Prompts](#voice-optimized-prompts)
8. [Testing Framework](#testing-framework)
9. [Interactive Conversation Simulator](#interactive-conversation-simulator)
10. [Mock Data Generators](#mock-data-generators-bonus)
11. [Conversation Logging & Visualization](#conversation-logging--visualization-bonus)
12. [API Specification](#api-specification)
13. [Configuration](#configuration)
14. [Development Timeline](#development-timeline)

---

## Deliverables

### Core Deliverables

✅ **1. Complete Verification System**
- Identity gate with max 2 attempts
- All conversation nodes for 3 stages
- State machine managing flow transitions
- Voice and chat interfaces

✅ **2. Identity Verification Logic**
- Name, DOB, SSN validation
- Failure handling with graceful termination
- Retry logic with appropriate messaging

✅ **3. Financial Logic Implementation**
- Monthly income collection
- Job tenure validation
- Tenure discrepancy detection (15-month threshold)
- Self-employed special handling

✅ **4. Voice-Optimized Prompts**
- Clear, concise voice-friendly prompts
- Confirmation requests for critical data
- Natural call termination scripts
- Error recovery dialogues

✅ **5. Testing Framework**
- Conversation quality validation
- Identity failure scenarios
- Edge case handling
- 8 test scenarios from mock_test_data.json

✅ **6. Documentation**
- Design decisions (DESIGN_DECISIONS.md)
- Security considerations
- Architecture diagrams
- API documentation

✅ **7. Example Conversations**
- Successful verification flows
- Failure scenarios
- Edge cases (self-employed, no email, etc.)
- Tenure discrepancy handling

✅ **8. GitHub Repository**
- Clear README with setup instructions
- All configuration variables documented
- Environment variable templates
- Local development guide

### Bonus Deliverables

🎁 **9. Interactive Conversation Simulator**
- Full end-to-end testing interface
- Step-by-step conversation playback
- Multiple scenario support
- Real-time state visualization

🎁 **10. Mock Data Generators**
- Generate test users with various employment statuses
- Address variety generator
- No PII in generated data
- Configurable scenario generation

🎁 **11. Conversation State Logging & Visualization**
- Real-time conversation state tracking
- Visual flow diagrams
- Post-conversation analysis tools
- Export to JSON/CSV for analysis

---

## Architecture

### High-Level System Design

```
┌─────────────────────────────────────────────────────┐
│              Client Interfaces                       │
│     (Chat UI / Voice Interface / Simulator)          │
└──────────────────┬──────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────┐
│           API Gateway (Express.js)                   │
│        Routes: /chat, /voice, /simulator             │
└──────────────────┬──────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────┐
│        Verification Orchestrator                     │
│          (State Machine + Flow Control)              │
│                                                       │
│  States: INITIAL → IDENTITY → CONTACT →              │
│          EMPLOYMENT → COMPLETED/FAILED                │
└──────┬───────────────┬───────────────┬──────────────┘
       │               │               │
┌──────▼──────┐ ┌─────▼──────┐ ┌──────▼──────────┐
│  Stage 1    │ │  Stage 2   │ │   Stage 3       │
│  Identity   │ │  Contact   │ │   Employment    │
│  (Gate)     │ │  Info      │ │   Financial     │
└──────┬──────┘ └─────┬──────┘ └──────┬──────────┘
       │              │               │
       └──────────────┼───────────────┘
                      │
┌─────────────────────▼───────────────────────────────┐
│              LLM Processing Layer                    │
│    • Intent Recognition                              │
│    • Entity Extraction                               │
│    • Conversation Management                         │
│    • Voice Transcription Understanding               │
└──────┬──────────────┬───────────────┬───────────────┘
       │              │               │
┌──────▼─────┐ ┌─────▼──────┐ ┌──────▼──────────┐
│   Voice    │ │ Validation │ │   Data Storage  │
│   Service  │ │  Service   │ │   (Session)     │
│  STT/TTS   │ │            │ │   Redis/DB      │
└────────────┘ └────────────┘ └─────────────────┘
```

### Technology Stack

**Backend:**
- Node.js 20.x LTS
- Express.js 4.x
- LLM: OpenAI GPT-4 / Anthropic Claude
- Voice: OpenAI Whisper (STT) + ElevenLabs (TTS)
- Validation: Zod
- Database: PostgreSQL 15 + Redis (sessions)

**Testing:**
- Jest 29.x (unit, integration, e2e)
- Supertest (API testing)
- MSW (Mock Service Worker)
- Custom Conversation Simulator

---

## Project Structure

```
verification-system/
├── src/
│   ├── api/
│   │   ├── routes/
│   │   │   ├── chat.routes.js
│   │   │   ├── voice.routes.js
│   │   │   └── simulator.routes.js
│   │   ├── controllers/
│   │   │   ├── chat.controller.js
│   │   │   ├── voice.controller.js
│   │   │   └── simulator.controller.js
│   │   └── middlewares/
│   │       ├── validation.middleware.js
│   │       └── error.middleware.js
│   │
│   ├── services/
│   │   ├── orchestrator/
│   │   │   ├── verification-orchestrator.js    # State machine
│   │   │   └── conversation-logger.js          # Logging service
│   │   ├── stages/
│   │   │   ├── base-stage.js
│   │   │   ├── identity-stage.js               # Identity gate
│   │   │   ├── contact-stage.js
│   │   │   └── employment-stage.js             # Financial logic
│   │   ├── llm/
│   │   │   ├── llm-client.js
│   │   │   ├── prompt-builder.js               # Voice-optimized prompts
│   │   │   └── entity-extractor.js
│   │   ├── voice/
│   │   │   ├── speech-to-text.service.js
│   │   │   └── text-to-speech.service.js
│   │   └── validation/
│   │       ├── validators.js
│   │       └── rules.js
│   │
│   ├── simulator/
│   │   ├── conversation-simulator.js           # Interactive simulator
│   │   ├── mock-data-generator.js              # Mock data (bonus)
│   │   └── visualization.js                    # State viz (bonus)
│   │
│   ├── config/
│   │   ├── stages.config.js                    # Stage configurations
│   │   ├── prompts.config.js                   # Voice-optimized prompts
│   │   └── database.js
│   │
│   └── utils/
│       ├── logger.js
│       └── helpers.js
│
├── tests/
│   ├── unit/
│   │   ├── validators.test.js
│   │   ├── identity-stage.test.js
│   │   ├── employment-stage.test.js
│   │   └── orchestrator.test.js
│   ├── integration/
│   │   └── verification-flow.test.js
│   ├── e2e/
│   │   ├── scenarios.test.js                   # 8 test scenarios
│   │   └── conversation-quality.test.js
│   ├── fixtures/
│   │   └── mock_test_data.json
│   └── helpers/
│       ├── conversation-simulator.helper.js
│       └── mock-llm.js
│
├── docs/
│   ├── DESIGN_DECISIONS.md                     # Design & security
│   ├── EXAMPLE_CONVERSATIONS.md                # Example flows
│   ├── API.md
│   └── SETUP_GUIDE.md
│
├── .env.example                                 # All config variables
├── package.json
├── jest.config.js
└── README.md                                    # Clear setup instructions
```

---

## Identity Gate & Conversation Nodes

### Identity Gate (Stage 1)

The identity gate is the **critical entry point** that must be passed before proceeding to information collection stages.

#### Gate Design

**Purpose**: Verify user identity with high confidence before collecting sensitive financial information.

**Requirements**:
- Maximum 2 verification attempts
- Exact match validation against application data
- Graceful failure handling with clear messaging
- No bypass mechanism

**Conversation Nodes in Identity Gate**:

```javascript
IDENTITY_GATE_NODES = {
  // Node 1: Name Collection
  NAME_COLLECTION: {
    id: 'identity_name',
    prompt: 'To get started, can you please provide your full legal name?',
    voicePrompt: 'To get started, please tell me your full legal name.',
    validation: 'name_format',
    nextNode: 'DOB_COLLECTION'
  },

  // Node 2: Date of Birth
  DOB_COLLECTION: {
    id: 'identity_dob',
    prompt: 'Thank you. What is your date of birth? Please provide the month, day, and year.',
    voicePrompt: 'Thank you. What is your date of birth?',
    validation: 'date_format',
    nextNode: 'SSN_COLLECTION'
  },

  // Node 3: SSN Last 4
  SSN_COLLECTION: {
    id: 'identity_ssn',
    prompt: 'For verification purposes, what are the last four digits of your Social Security Number?',
    voicePrompt: 'For verification, please provide the last four digits of your social security number.',
    validation: 'ssn_format',
    nextNode: 'IDENTITY_VALIDATION'
  },

  // Node 4: Validation
  IDENTITY_VALIDATION: {
    id: 'identity_validate',
    onSuccess: 'STAGE_2_CONTACT',
    onFailure: 'IDENTITY_RETRY',
    maxAttempts: 2
  },

  // Node 5: Retry Logic
  IDENTITY_RETRY: {
    id: 'identity_retry',
    prompt: 'The information provided does not match our records. Let\'s try again.',
    voicePrompt: 'The information you provided doesn\'t match our records. Let\'s try again.',
    nextNode: 'NAME_COLLECTION',
    failureNode: 'IDENTITY_FAILED'
  },

  // Node 6: Failure Terminal
  IDENTITY_FAILED: {
    id: 'identity_failed',
    prompt: 'I understand this can be frustrating. However, the last four digits of your Social Security Number and date of birth are required to proceed. Since we\'re unable to verify this information today, I\'ll need to conclude our call. Thank you for your time.',
    voicePrompt: 'I understand this can be frustrating. However, we need accurate information to proceed. Since we\'re unable to verify your information today, I\'ll need to end our call. Please call back when you have this information available. Thank you for your time.',
    termination: true,
    reason: 'identity_verification_failed'
  }
};
```

### Contact Information Nodes (Stage 2)

```javascript
CONTACT_NODES = {
  ADDRESS_COLLECTION: {
    id: 'contact_address',
    prompt: 'Now I need to confirm your mailing address. What is your current street address?',
    voicePrompt: 'Now let\'s confirm your mailing address. What\'s your current street address?',
    validation: 'address_format',
    nextNode: 'UNIT_CHECK'
  },

  UNIT_CHECK: {
    id: 'contact_unit',
    prompt: 'Is there a unit number or apartment number for this address?',
    voicePrompt: 'Is there a unit or apartment number?',
    optional: true,
    nextNode: 'EMAIL_COLLECTION'
  },

  EMAIL_COLLECTION: {
    id: 'contact_email',
    prompt: 'What is your email address?',
    voicePrompt: 'What\'s your email address?',
    optional: true,
    validation: 'email_format',
    nextNode: 'STAGE_3_EMPLOYMENT'
  }
};
```

### Employment/Financial Nodes (Stage 3)

```javascript
EMPLOYMENT_NODES = {
  INCOME_COLLECTION: {
    id: 'employment_income',
    prompt: 'What is your approximate monthly income?',
    voicePrompt: 'What\'s your approximate monthly income?',
    validation: 'income_format',
    nextNode: 'EMPLOYMENT_STATUS'
  },

  EMPLOYMENT_STATUS: {
    id: 'employment_status',
    prompt: 'Are you currently employed or self-employed?',
    voicePrompt: 'Are you currently employed or self-employed?',
    nextNode: 'TENURE_COLLECTION',
    conditionalNode: 'SELF_EMPLOYED_PATH'
  },

  TENURE_COLLECTION: {
    id: 'employment_tenure',
    prompt: 'How long have you been with your current employer? Please provide the number of months or years.',
    voicePrompt: 'How long have you been with your current employer?',
    validation: 'tenure_format',
    nextNode: 'TENURE_VALIDATION'
  },

  TENURE_VALIDATION: {
    id: 'tenure_validate',
    discrepancyThreshold: 15,
    onDiscrepancy: 'TENURE_CLARIFICATION',
    onSuccess: 'FINAL_CONFIRMATION'
  },

  TENURE_CLARIFICATION: {
    id: 'tenure_clarify',
    prompt: 'I show on your application that you\'ve been employed for {application_tenure} months. Can you help me understand the difference between what you\'re telling me now - {stated_tenure} months - and what\'s shown on the application?',
    voicePrompt: 'Your application shows {application_tenure} months of employment, but you mentioned {stated_tenure} months. Can you help me understand this difference?',
    nextNode: 'FINAL_CONFIRMATION'
  },

  SELF_EMPLOYED_PATH: {
    id: 'self_employed',
    prompt: 'As a self-employed individual, approximately how long have you been running your business?',
    voicePrompt: 'How long have you been running your business?',
    optional: true,
    nextNode: 'FINAL_CONFIRMATION'
  },

  FINAL_CONFIRMATION: {
    id: 'final_confirm',
    prompt: 'Let me summarize the information we\'ve collected today to make sure everything is accurate...',
    voicePrompt: 'Let me confirm the information we collected...',
    nextNode: 'COMPLETED'
  }
};
```

---

## Identity Verification Logic

### Implementation Details

```javascript
// src/services/stages/identity-stage.js

class IdentityStage {
  constructor(applicantData) {
    this.applicantData = applicantData;
    this.maxAttempts = 2;
    this.currentAttempt = 0;
    this.collectedData = {};
    this.conversationNodes = IDENTITY_GATE_NODES;
    this.currentNode = 'NAME_COLLECTION';
  }

  async processNode(userResponse) {
    const node = this.conversationNodes[this.currentNode];

    // Extract data using LLM
    const extractedData = await this.extractData(node.id, userResponse);

    // Validate format
    if (!this.validateFormat(node.validation, extractedData)) {
      return {
        prompt: this.getErrorPrompt(node),
        needsRetry: true
      };
    }

    // Store data
    this.collectedData[node.id] = extractedData;

    // Check if all data collected for validation
    if (node.nextNode === 'IDENTITY_VALIDATION') {
      return await this.validateIdentity();
    }

    // Move to next node
    this.currentNode = node.nextNode;
    return {
      prompt: this.conversationNodes[this.currentNode].voicePrompt,
      completed: false
    };
  }

  async validateIdentity() {
    const isValid =
      this.collectedData.identity_name === this.applicantData.name &&
      this.collectedData.identity_dob === this.applicantData.date_of_birth &&
      this.collectedData.identity_ssn === this.applicantData.ssn_last_four;

    if (isValid) {
      return {
        prompt: 'Thank you, your identity has been verified successfully.',
        completed: true,
        success: true,
        data: this.collectedData
      };
    }

    // Handle failure
    this.currentAttempt++;

    if (this.currentAttempt >= this.maxAttempts) {
      return {
        prompt: IDENTITY_GATE_NODES.IDENTITY_FAILED.voicePrompt,
        completed: true,
        success: false,
        failed: true,
        reason: 'identity_verification_failed',
        terminateCall: true
      };
    }

    // Allow retry
    this.currentNode = 'IDENTITY_RETRY';
    return {
      prompt: IDENTITY_GATE_NODES.IDENTITY_RETRY.voicePrompt,
      completed: false,
      retryAttempt: this.currentAttempt
    };
  }

  resetForRetry() {
    this.collectedData = {};
    this.currentNode = 'NAME_COLLECTION';
  }
}
```

### Failure Handling Strategy

**Attempt 1 Failure**:
1. Clear, empathetic message
2. Prompt for retry
3. Reset to first question
4. Track attempt count

**Attempt 2 Failure**:
1. Professional termination message
2. Set session state to FAILED
3. Log failure reason
4. Gracefully end conversation
5. Provide callback information

**Security Considerations**:
- Never reveal which field(s) were incorrect
- Log all failed attempts for fraud detection
- Rate limit verification attempts per phone number
- Encrypt stored PII data

---

## Financial Logic Implementation

### Tenure Discrepancy Detection

```javascript
// src/services/stages/employment-stage.js

class EmploymentStage {
  constructor(applicantData) {
    this.applicantData = applicantData;
    this.tenureThreshold = 15; // months
    this.collectedData = {};
  }

  async validateJobTenure(statedTenure) {
    const applicationTenure = this.applicantData.application_job_tenure;

    // Self-employed has no tenure validation
    if (this.collectedData.employment_status === 'self_employed') {
      return {
        valid: true,
        needsClarification: false
      };
    }

    // Calculate discrepancy
    const discrepancy = Math.abs(statedTenure - applicationTenure);

    if (discrepancy > this.tenureThreshold) {
      return {
        valid: true,
        needsClarification: true,
        discrepancy: discrepancy,
        prompt: this.buildDiscrepancyPrompt(statedTenure, applicationTenure)
      };
    }

    return {
      valid: true,
      needsClarification: false
    };
  }

  buildDiscrepancyPrompt(stated, application) {
    return `I show on your application that you've been employed for ${application} months. Can you help me understand the difference between what you're telling me now - ${stated} months - and what's shown on the application?`;
  }

  async processTenureClarification(clarification) {
    // LLM analyzes clarification for reasonableness
    const analysis = await this.llm.analyzeClarification(clarification);

    // Common acceptable reasons:
    // - Job change within same company
    // - Promotion/role change
    // - Counting start date differently
    // - Merger/acquisition

    if (analysis.acceptable) {
      this.collectedData.tenure_clarification = clarification;
      return {
        accepted: true,
        note: analysis.reason
      };
    }

    return {
      accepted: false,
      needsMoreInfo: true
    };
  }
}
```

### Financial Data Validation Rules

```javascript
// src/services/validation/validators.js

const financialValidation = {
  monthly_income: {
    min: 0,
    max: 1000000,
    required: true,
    validation: (income) => {
      if (income <= 0) {
        return { valid: false, message: 'Monthly income must be greater than zero' };
      }
      return { valid: true };
    }
  },

  job_tenure: {
    min: 0,
    max: 600, // 50 years
    required: false, // null for self-employed
    validation: (tenure, context) => {
      if (context.employment_status === 'self_employed') {
        return { valid: true, optional: true };
      }

      if (tenure < 0 || tenure > 600) {
        return { valid: false, message: 'Please provide a valid employment duration' };
      }

      return { valid: true };
    }
  }
};
```

---

## Voice-Optimized Prompts

### Design Principles

1. **Clarity**: Short, clear sentences
2. **Natural Pacing**: Pause-friendly structure
3. **Confirmation**: Repeat critical data back
4. **Error Recovery**: Gentle rephrasing
5. **Politeness**: Professional but warm tone

### Prompt Configuration

```javascript
// src/config/prompts.config.js

module.exports = {
  voice: {
    // Welcome
    welcome: {
      text: 'Hello, thank you for calling. I\'ll be helping you complete your verification today. This should only take a few minutes.',
      pauseAfter: 500
    },

    // Identity Collection
    identity: {
      name: 'To get started, please tell me your full legal name.',
      dob: 'Thank you. What is your date of birth?',
      ssn: 'For verification, please provide the last four digits of your social security number.',

      // Confirmations
      confirmName: 'I heard {name}. Is that correct?',
      confirmDOB: 'I have {date}. Is that correct?',
      confirmSSN: 'I have {digits}. Is that correct?'
    },

    // Error Recovery
    errors: {
      didNotUnderstand: 'I\'m sorry, I didn\'t quite catch that. Could you please repeat?',
      invalidFormat: 'I didn\'t get that in the format I need. Let me ask again.',
      unclear: 'I want to make sure I have this correct. Could you say that one more time?'
    },

    // Critical Data Confirmation (voice-specific)
    criticalConfirmation: {
      ssn: 'For your security, let me confirm. You said the last four digits are {d1}, {d2}, {d3}, {d4}. Is that correct?',
      income: 'Just to confirm, your monthly income is approximately {amount} dollars. Is that right?'
    },

    // Failure Handling
    failure: {
      identity: 'I understand this can be frustrating. However, we need accurate information to proceed. Since we\'re unable to verify your information today, I\'ll need to end our call. Please call back when you have this information available. Thank you for your time.',

      technical: 'I\'m experiencing a technical difficulty. For your convenience, I\'ll need to end this call. Please try calling back in a few minutes. Thank you for your patience.'
    },

    // Call Termination
    termination: {
      success: 'Thank you for completing your verification. You should receive confirmation shortly. Have a great day!',

      failure: 'Thank you for your time today. If you have any questions, please contact our customer service team. Goodbye.',

      technical: 'I apologize for the inconvenience. Please try calling back shortly. Goodbye.'
    },

    // Clarifications
    clarifications: {
      address: 'Just to clarify, is there a unit or apartment number I should include?',

      tenure: 'Let me make sure I understand. You mentioned {stated} months at your current job, but your application shows {application} months. Can you help explain this difference?',

      employment: 'Are you currently employed by a company, or are you self-employed?'
    }
  },

  // Timing for voice (milliseconds)
  timing: {
    pauseBetweenSentences: 300,
    pauseAfterQuestion: 500,
    pauseBeforeConfirmation: 200,
    timeoutForResponse: 10000
  }
};
```

### Voice-Specific Features

**Digit Pronunciation**:
```javascript
function pronounceSSN(digits) {
  // "1234" → "one, two, three, four"
  // Not "one thousand two hundred thirty-four"
  return digits.split('').map(d => numberWords[d]).join(', ');
}
```

**Date Pronunciation**:
```javascript
function pronounceDate(date) {
  // "1985-03-15" → "March fifteenth, nineteen eighty-five"
  const [year, month, day] = date.split('-');
  return `${monthNames[month]} ${ordinal(day)}, ${pronounceYear(year)}`;
}
```

**Amount Pronunciation**:
```javascript
function pronounceAmount(amount) {
  // 6500 → "six thousand five hundred dollars"
  // 4900.50 → "four thousand nine hundred dollars and fifty cents"
  return convertNumberToWords(amount) + ' dollars';
}
```

---

## Testing Framework

### Overview

Testing focuses on:
1. **Conversation Quality**: Natural flow, appropriate responses
2. **Identity Failures**: Proper handling of failed verifications
3. **Edge Cases**: Self-employed, no email, address clarifications, tenure discrepancies

### Test Structure

```javascript
// tests/e2e/scenarios.test.js

const ConversationSimulator = require('../helpers/conversation-simulator.helper');
const mockData = require('../fixtures/mock_test_data.json');

describe('Verification System - Conversation Quality', () => {

  describe('Identity Verification', () => {
    test('should handle successful identity verification', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'successful_verification'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.conversation.length).toBeGreaterThan(0);
      expect(result.identityGatePassed).toBe(true);
      expect(result.completed).toBe(true);

      // Conversation quality checks
      expect(simulator.getAverageResponseTime()).toBeLessThan(2000);
      expect(simulator.getClarificationCount()).toBeLessThan(3);
    });

    test('should fail identity verification after 2 attempts', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'identity_verification_failure'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.identityGatePassed).toBe(false);
      expect(result.failed).toBe(true);
      expect(result.reason).toBe('identity_verification_failed');
      expect(result.attemptCount).toBe(2);

      // Verify graceful termination
      const lastMessage = result.conversation[result.conversation.length - 1];
      expect(lastMessage.assistant).toContain('unable to verify');
      expect(lastMessage.terminateCall).toBe(true);
    });

    test('should succeed on second attempt after initial failure', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'partial_identity_failure_then_success'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.identityGatePassed).toBe(true);
      expect(result.attemptCount).toBe(2);
      expect(result.completed).toBe(true);
    });
  });

  describe('Financial Logic', () => {
    test('should detect and handle job tenure discrepancy', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'job_tenure_discrepancy'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.tenureDiscrepancyDetected).toBe(true);
      expect(result.clarificationRequested).toBe(true);
      expect(result.clarificationProvided).toBe(true);
      expect(result.completed).toBe(true);
    });

    test('should handle self-employed applicant correctly', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'self_employed_applicant'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.employmentStatus).toBe('self_employed');
      expect(result.data.job_tenure_months).toBeNull();
      expect(result.completed).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    test('should handle missing email (optional field)', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'no_email_provided'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.data.email).toBeNull();
      expect(result.completed).toBe(true);
    });

    test('should clarify unit number when missing', async () => {
      const scenario = mockData.test_scenarios.find(s =>
        s.scenario_name === 'address_with_unit_clarification'
      );

      const simulator = new ConversationSimulator(scenario);
      const result = await simulator.run();

      expect(result.unitClarificationAsked).toBe(true);
      expect(result.data.mailing_address.unit).toBeDefined();
      expect(result.completed).toBe(true);
    });
  });

  describe('Conversation Quality Metrics', () => {
    test('all successful scenarios should have quality conversations', async () => {
      const successfulScenarios = mockData.test_scenarios.filter(s =>
        s.expected_outcome.includes('success')
      );

      for (const scenario of successfulScenarios) {
        const simulator = new ConversationSimulator(scenario);
        const result = await simulator.run();

        // Quality checks
        expect(result.conversation.length).toBeGreaterThan(5);
        expect(result.conversation.length).toBeLessThan(30);
        expect(simulator.getRepetitionScore()).toBeLessThan(0.3);
        expect(simulator.getNaturalnessScore()).toBeGreaterThan(0.7);
      }
    });
  });
});
```

### Conversation Quality Metrics

```javascript
// tests/helpers/conversation-simulator.helper.js

class ConversationSimulator {
  // ... existing code ...

  getAverageResponseTime() {
    const times = this.conversation.map(turn => turn.responseTime);
    return times.reduce((a, b) => a + b, 0) / times.length;
  }

  getClarificationCount() {
    return this.conversation.filter(turn =>
      turn.assistant.includes('clarify') ||
      turn.assistant.includes('Could you') ||
      turn.assistant.includes('didn\'t quite catch')
    ).length;
  }

  getRepetitionScore() {
    // Measure how often the same questions are asked
    const questions = this.conversation.map(t => t.assistant);
    const unique = new Set(questions);
    return 1 - (unique.size / questions.length);
  }

  getNaturalnessScore() {
    // Heuristic: check for natural language patterns
    let score = 1.0;

    this.conversation.forEach(turn => {
      // Penalize if too formal
      if (turn.assistant.match(/Please provide|Kindly confirm/gi)) {
        score -= 0.1;
      }

      // Reward natural transitions
      if (turn.assistant.match(/Great|Thank you|Perfect|I understand/gi)) {
        score += 0.05;
      }
    });

    return Math.max(0, Math.min(1, score));
  }

  exportConversation(format = 'json') {
    if (format === 'json') {
      return JSON.stringify(this.conversation, null, 2);
    }

    if (format === 'text') {
      return this.conversation.map(turn =>
        `User: ${turn.user}\nAssistant: ${turn.assistant}\n`
      ).join('\n---\n');
    }
  }
}
```

---

## Interactive Conversation Simulator

### Purpose

Provides a full end-to-end testing interface for developers and QA to:
- Test complete verification flows
- Step through conversations
- Visualize state transitions
- Debug conversation logic
- Generate test reports

### Implementation

```javascript
// src/simulator/conversation-simulator.js

class InteractiveConversationSimulator {
  constructor(config = {}) {
    this.mode = config.mode || 'interactive'; // interactive | automated
    this.scenario = config.scenario || null;
    this.visualize = config.visualize || false;
    this.stepByStep = config.stepByStep || false;

    this.orchestrator = null;
    this.conversationLog = [];
    this.stateHistory = [];
  }

  async start(applicantData) {
    this.orchestrator = new VerificationOrchestrator(
      `sim-${Date.now()}`,
      applicantData
    );

    const initialQuestion = await this.orchestrator.start();

    this.logState('STARTED');
    this.logTurn('assistant', initialQuestion);

    if (this.mode === 'interactive') {
      await this.runInteractive();
    } else {
      await this.runAutomated();
    }
  }

  async runInteractive() {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const prompt = (question) => new Promise(resolve => {
      rl.question(question, resolve);
    });

    while (!this.isComplete()) {
      // Show current state
      if (this.visualize) {
        this.displayStateVisualization();
      }

      // Get user input
      const userInput = await prompt('\nYou: ');

      if (userInput === '/exit') break;
      if (userInput === '/state') {
        console.log(JSON.stringify(this.orchestrator.getState(), null, 2));
        continue;
      }
      if (userInput === '/history') {
        this.displayConversationHistory();
        continue;
      }

      // Process input
      this.logTurn('user', userInput);
      const result = await this.orchestrator.processUserResponse(userInput);

      this.logState(this.orchestrator.currentState);
      this.logTurn('assistant', result.response);

      console.log(`\nAssistant: ${result.response}`);

      if (result.completed || result.failed) {
        this.displayFinalReport(result);
        break;
      }

      // Step-by-step mode
      if (this.stepByStep) {
        await prompt('\n[Press Enter to continue]');
      }
    }

    rl.close();
  }

  async runAutomated() {
    if (!this.scenario) {
      throw new Error('Scenario required for automated mode');
    }

    const conversationFlow = this.generateConversationFlow(this.scenario);

    for (const turn of conversationFlow) {
      this.logTurn('user', turn.userResponse);

      const result = await this.orchestrator.processUserResponse(turn.userResponse);

      this.logState(this.orchestrator.currentState);
      this.logTurn('assistant', result.response);

      if (this.visualize) {
        this.displayStateVisualization();
        await this.delay(1000);
      }

      if (result.completed || result.failed) {
        break;
      }
    }

    return this.generateReport();
  }

  generateConversationFlow(scenario) {
    const data = scenario.applicant_data;
    const flow = [];

    // Stage 1: Identity
    flow.push({ userResponse: data.name });
    flow.push({ userResponse: data.date_of_birth });
    flow.push({ userResponse: data.ssn_last_four });

    // Handle identity failures
    if (scenario.scenario_name === 'identity_verification_failure') {
      // Use incorrect data
      flow[1].userResponse = data.provided_date_of_birth;
      flow[2].userResponse = data.provided_ssn_last_four;

      // Second attempt with same incorrect data
      flow.push({ userResponse: data.name });
      flow.push({ userResponse: data.provided_date_of_birth });
      flow.push({ userResponse: data.provided_ssn_last_four });
    }

    // Stage 2: Contact (if identity passed)
    if (!scenario.scenario_name.includes('failure')) {
      flow.push({
        userResponse: this.formatAddress(data.mailing_address)
      });

      if (data.email) {
        flow.push({ userResponse: data.email });
      } else {
        flow.push({ userResponse: 'I don\'t have an email' });
      }
    }

    // Stage 3: Employment
    if (scenario.expected_flow.includes('employment_verification')) {
      flow.push({ userResponse: `${data.monthly_income}` });

      if (data.employment_status === 'self_employed') {
        flow.push({ userResponse: 'I\'m self-employed' });
      } else {
        flow.push({ userResponse: `${data.job_tenure_months} months` });
      }

      // Handle tenure discrepancy
      if (scenario.scenario_name === 'job_tenure_discrepancy') {
        flow.push({
          userResponse: 'I changed positions within the same company'
        });
      }
    }

    // Final confirmation
    flow.push({ userResponse: 'Yes, that\'s all correct' });

    return flow;
  }

  displayStateVisualization() {
    console.clear();
    console.log('='.repeat(60));
    console.log('CONVERSATION SIMULATOR - STATE VISUALIZATION');
    console.log('='.repeat(60));

    const state = this.orchestrator.currentState;
    const stateMap = {
      'INITIAL': '⚪',
      'STAGE_1_IDENTITY': '🔵',
      'STAGE_2_CONTACT': '🟡',
      'STAGE_3_EMPLOYMENT': '🟠',
      'COMPLETED': '🟢',
      'FAILED': '🔴'
    };

    console.log('\nCurrent State:', stateMap[state] || '⚪', state);
    console.log('\nState Flow:');
    console.log('INITIAL → IDENTITY → CONTACT → EMPLOYMENT → COMPLETED');

    // Highlight current state
    const states = ['INITIAL', 'STAGE_1_IDENTITY', 'STAGE_2_CONTACT', 'STAGE_3_EMPLOYMENT', 'COMPLETED'];
    const currentIndex = states.indexOf(state);
    const visualization = states.map((s, i) => {
      if (i < currentIndex) return '✓';
      if (i === currentIndex) return '▶';
      return '○';
    }).join(' → ');

    console.log(visualization);
    console.log('\n' + '-'.repeat(60));
  }

  displayConversationHistory() {
    console.log('\n' + '='.repeat(60));
    console.log('CONVERSATION HISTORY');
    console.log('='.repeat(60) + '\n');

    this.conversationLog.forEach((turn, i) => {
      console.log(`[${i + 1}] ${turn.role.toUpperCase()}: ${turn.message}`);
      if (turn.state) {
        console.log(`    State: ${turn.state}`);
      }
      console.log();
    });
  }

  displayFinalReport(result) {
    console.log('\n' + '='.repeat(60));
    console.log('VERIFICATION COMPLETE');
    console.log('='.repeat(60));
    console.log('\nResult:', result.completed ? '✅ SUCCESS' : '❌ FAILED');

    if (result.failed) {
      console.log('Reason:', result.reason);
    }

    console.log('\nConversation Turns:', this.conversationLog.length);
    console.log('State Transitions:', this.stateHistory.length);

    if (result.completed) {
      console.log('\nCollected Data:');
      console.log(JSON.stringify(result.data, null, 2));
    }

    console.log('\n' + '='.repeat(60));
  }

  generateReport() {
    return {
      sessionId: this.orchestrator.sessionId,
      completed: this.orchestrator.currentState === 'COMPLETED',
      failed: this.orchestrator.currentState === 'FAILED',
      conversationLog: this.conversationLog,
      stateHistory: this.stateHistory,
      data: this.orchestrator.collectedData,
      metrics: {
        totalTurns: this.conversationLog.length,
        stateTransitions: this.stateHistory.length,
        clarifications: this.conversationLog.filter(t =>
          t.message.includes('clarify') || t.message.includes('Could you')
        ).length
      }
    };
  }

  logTurn(role, message) {
    this.conversationLog.push({
      role,
      message,
      timestamp: new Date(),
      state: this.orchestrator?.currentState
    });
  }

  logState(state) {
    this.stateHistory.push({
      state,
      timestamp: new Date()
    });
  }

  formatAddress(address) {
    let str = address.street;
    if (address.unit) str += `, ${address.unit}`;
    str += `, ${address.city}, ${address.state}, ${address.zip_code}`;
    return str;
  }

  isComplete() {
    const state = this.orchestrator?.currentState;
    return state === 'COMPLETED' || state === 'FAILED';
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Export capabilities
  exportToJSON() {
    return JSON.stringify(this.generateReport(), null, 2);
  }

  exportToMarkdown() {
    const report = this.generateReport();
    let md = `# Conversation Simulation Report\n\n`;
    md += `**Session ID**: ${report.sessionId}\n`;
    md += `**Result**: ${report.completed ? '✅ Success' : '❌ Failed'}\n`;
    md += `**Total Turns**: ${report.metrics.totalTurns}\n\n`;

    md += `## Conversation\n\n`;
    report.conversationLog.forEach((turn, i) => {
      md += `### Turn ${i + 1}\n`;
      md += `**${turn.role.toUpperCase()}**: ${turn.message}\n\n`;
    });

    return md;
  }
}

module.exports = InteractiveConversationSimulator;
```

### CLI Interface

```javascript
// src/simulator/cli.js

const InteractiveConversationSimulator = require('./conversation-simulator');
const mockData = require('../tests/fixtures/mock_test_data.json');

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || 'interactive';

  console.log('='.repeat(60));
  console.log('FINANCIAL VERIFICATION - CONVERSATION SIMULATOR');
  console.log('='.repeat(60));
  console.log();

  if (mode === 'interactive') {
    console.log('Interactive Mode: You will manually provide responses');
    console.log('Commands: /exit, /state, /history');
    console.log();

    // Use first test scenario data
    const testData = mockData.test_scenarios[0].applicant_data;

    const simulator = new InteractiveConversationSimulator({
      mode: 'interactive',
      visualize: true,
      stepByStep: false
    });

    await simulator.start(testData);

  } else if (mode === 'automated') {
    console.log('Automated Mode: Running all test scenarios');
    console.log();

    for (const scenario of mockData.test_scenarios) {
      console.log(`\nRunning: ${scenario.scenario_name}`);
      console.log(`Description: ${scenario.description}`);

      const simulator = new InteractiveConversationSimulator({
        mode: 'automated',
        scenario: scenario,
        visualize: true
      });

      await simulator.start(scenario.applicant_data);

      const report = simulator.generateReport();
      console.log(`Result: ${report.completed ? '✅ Success' : '❌ Failed'}`);
      console.log(`Turns: ${report.metrics.totalTurns}`);
      console.log('-'.repeat(40));
    }
  } else if (mode === 'scenario') {
    const scenarioName = args[1];
    const scenario = mockData.test_scenarios.find(s =>
      s.scenario_name === scenarioName
    );

    if (!scenario) {
      console.log(`Scenario "${scenarioName}" not found`);
      process.exit(1);
    }

    console.log(`Running scenario: ${scenario.scenario_name}`);

    const simulator = new InteractiveConversationSimulator({
      mode: 'automated',
      scenario: scenario,
      visualize: true
    });

    await simulator.start(scenario.applicant_data);
  }
}

main().catch(console.error);
```

### Usage

```bash
# Interactive mode
npm run simulator

# Automated mode (all scenarios)
npm run simulator:automated

# Run specific scenario
npm run simulator:scenario successful_verification
```

---

## Mock Data Generators (Bonus)

### Purpose

Generate realistic test data without using real PII for testing various user scenarios.

### Implementation

```javascript
// src/simulator/mock-data-generator.js

const { faker } = require('@faker-js/faker');

class MockDataGenerator {
  constructor(seed = null) {
    if (seed) {
      faker.seed(seed); // For reproducible data
    }
  }

  generateApplicant(options = {}) {
    const employmentStatus = options.employmentStatus ||
      faker.helpers.arrayElement(['employed', 'self_employed']);

    const applicant = {
      name: faker.person.fullName(),
      date_of_birth: this.generateDOB(options.minAge || 18, options.maxAge || 80),
      ssn_last_four: this.generateSSN(),
      mailing_address: this.generateAddress(options.addressType),
      email: options.includeEmail !== false ? faker.internet.email() : null,
      monthly_income: this.generateIncome(employmentStatus),
      employment_status: employmentStatus,
      job_tenure_months: employmentStatus === 'employed'
        ? this.generateTenure()
        : null,
      application_job_tenure: employmentStatus === 'employed'
        ? this.generateTenure()
        : null
    };

    return applicant;
  }

  generateDOB(minAge, maxAge) {
    const today = new Date();
    const maxDate = new Date(today.getFullYear() - minAge, today.getMonth(), today.getDate());
    const minDate = new Date(today.getFullYear() - maxAge, today.getMonth(), today.getDate());

    const date = faker.date.between({ from: minDate, to: maxDate });
    return date.toISOString().split('T')[0]; // YYYY-MM-DD
  }

  generateSSN() {
    return faker.string.numeric(4);
  }

  generateAddress(type = 'random') {
    const address = {
      street: faker.location.streetAddress(),
      unit: null,
      city: faker.location.city(),
      state: faker.location.state(),
      zip_code: faker.location.zipCode('#####')
    };

    if (type === 'apartment' || (type === 'random' && Math.random() > 0.5)) {
      address.unit = faker.helpers.arrayElement([
        `Apt ${faker.number.int({ min: 1, max: 999 })}`,
        `Unit ${faker.string.alpha(1).toUpperCase()}${faker.number.int({ min: 1, max: 50 })}`,
        `Suite ${faker.number.int({ min: 100, max: 999 })}`
      ]);
    }

    return address;
  }

  generateIncome(employmentStatus) {
    if (employmentStatus === 'self_employed') {
      // More variable income
      return faker.number.int({ min: 2000, max: 15000 });
    }

    // Employed - more stable income
    return faker.number.int({ min: 2500, max: 10000 });
  }

  generateTenure() {
    // Weighted towards longer tenure
    const distribution = faker.helpers.arrayElement([
      faker.number.int({ min: 1, max: 6 }),      // 6 months or less
      faker.number.int({ min: 6, max: 24 }),     // 6 months to 2 years
      faker.number.int({ min: 24, max: 60 }),    // 2-5 years
      faker.number.int({ min: 60, max: 120 })    // 5-10 years
    ]);

    return distribution;
  }

  generateScenario(scenarioType) {
    switch (scenarioType) {
      case 'successful':
        return {
          scenario_name: `generated_successful_${Date.now()}`,
          description: 'Generated successful verification flow',
          applicant_data: this.generateApplicant({
            employmentStatus: 'employed',
            includeEmail: true
          }),
          expected_flow: ['identity_verification', 'contact_information', 'employment_verification', 'final_confirmation'],
          expected_outcome: 'success'
        };

      case 'self_employed':
        return {
          scenario_name: `generated_self_employed_${Date.now()}`,
          description: 'Generated self-employed applicant',
          applicant_data: this.generateApplicant({
            employmentStatus: 'self_employed',
            includeEmail: true
          }),
          expected_flow: ['identity_verification', 'contact_information', 'employment_verification', 'final_confirmation'],
          expected_outcome: 'success'
        };

      case 'no_email':
        return {
          scenario_name: `generated_no_email_${Date.now()}`,
          description: 'Generated applicant without email',
          applicant_data: this.generateApplicant({
            employmentStatus: 'employed',
            includeEmail: false
          }),
          expected_flow: ['identity_verification', 'contact_information', 'employment_verification', 'final_confirmation'],
          expected_outcome: 'success'
        };

      case 'tenure_discrepancy':
        const applicant = this.generateApplicant({ employmentStatus: 'employed' });
        // Create significant discrepancy
        applicant.application_job_tenure = applicant.job_tenure_months + 20;

        return {
          scenario_name: `generated_tenure_discrepancy_${Date.now()}`,
          description: 'Generated tenure discrepancy scenario',
          applicant_data: applicant,
          expected_flow: ['identity_verification', 'contact_information', 'employment_verification', 'final_confirmation'],
          expected_outcome: 'success_with_clarification'
        };

      case 'identity_failure':
        const failApplicant = this.generateApplicant();

        return {
          scenario_name: `generated_identity_failure_${Date.now()}`,
          description: 'Generated identity verification failure',
          applicant_data: {
            ...failApplicant,
            correct_date_of_birth: failApplicant.date_of_birth,
            correct_ssn_last_four: failApplicant.ssn_last_four,
            provided_date_of_birth: this.generateDOB(18, 80), // Wrong date
            provided_ssn_last_four: this.generateSSN()         // Wrong SSN
          },
          expected_flow: ['identity_verification'],
          expected_outcome: 'failure',
          failure_reason: 'identity_verification_failed'
        };

      default:
        return this.generateScenario('successful');
    }
  }

  generateBatch(count, scenarioTypes = ['successful', 'self_employed', 'no_email', 'tenure_discrepancy']) {
    const scenarios = [];

    for (let i = 0; i < count; i++) {
      const type = faker.helpers.arrayElement(scenarioTypes);
      scenarios.push(this.generateScenario(type));
    }

    return {
      test_scenarios: scenarios,
      generated_at: new Date().toISOString(),
      generator_version: '1.0.0'
    };
  }

  saveToFile(data, filename) {
    const fs = require('fs');
    fs.writeFileSync(filename, JSON.stringify(data, null, 2));
    console.log(`Generated data saved to ${filename}`);
  }
}

module.exports = MockDataGenerator;
```

### CLI Tool

```javascript
// src/simulator/generate-mock-data.js

const MockDataGenerator = require('./mock-data-generator');

async function main() {
  const args = process.argv.slice(2);
  const count = parseInt(args[0]) || 10;
  const outputFile = args[1] || 'generated_test_data.json';

  console.log(`Generating ${count} test scenarios...`);

  const generator = new MockDataGenerator();
  const data = generator.generateBatch(count);

  generator.saveToFile(data, outputFile);

  console.log(`Generated ${data.test_scenarios.length} scenarios`);
  console.log(`Output file: ${outputFile}`);

  // Print summary
  const summary = data.test_scenarios.reduce((acc, scenario) => {
    const outcome = scenario.expected_outcome;
    acc[outcome] = (acc[outcome] || 0) + 1;
    return acc;
  }, {});

  console.log('\nSummary:');
  Object.entries(summary).forEach(([outcome, count]) => {
    console.log(`  ${outcome}: ${count}`);
  });
}

main().catch(console.error);
```

### Usage

```bash
# Generate 20 test scenarios
npm run generate-mock -- 20 my_test_data.json

# Use in tests
npm test -- --testData=generated_test_data.json
```

---

## Conversation Logging & Visualization (Bonus)

### Purpose

Track, analyze, and visualize conversation flows for:
- Debugging issues
- Understanding user patterns
- Optimizing conversation flow
- Quality assurance

### Implementation

```javascript
// src/services/orchestrator/conversation-logger.js

const EventEmitter = require('events');

class ConversationLogger extends EventEmitter {
  constructor(sessionId) {
    super();
    this.sessionId = sessionId;
    this.logs = [];
    this.startTime = new Date();
    this.metadata = {};
  }

  logTurn(role, message, metadata = {}) {
    const entry = {
      timestamp: new Date(),
      timeElapsed: Date.now() - this.startTime.getTime(),
      role,
      message,
      ...metadata
    };

    this.logs.push(entry);
    this.emit('turn', entry);

    return entry;
  }

  logStateTransition(from, to, reason = null) {
    const entry = {
      timestamp: new Date(),
      timeElapsed: Date.now() - this.startTime.getTime(),
      type: 'state_transition',
      from,
      to,
      reason
    };

    this.logs.push(entry);
    this.emit('stateChange', entry);

    return entry;
  }

  logError(error, context = {}) {
    const entry = {
      timestamp: new Date(),
      timeElapsed: Date.now() - this.startTime.getTime(),
      type: 'error',
      error: error.message,
      stack: error.stack,
      ...context
    };

    this.logs.push(entry);
    this.emit('error', entry);

    return entry;
  }

  logMetric(name, value, unit = null) {
    const entry = {
      timestamp: new Date(),
      timeElapsed: Date.now() - this.startTime.getTime(),
      type: 'metric',
      name,
      value,
      unit
    };

    this.logs.push(entry);
    this.emit('metric', entry);

    return entry;
  }

  setMetadata(key, value) {
    this.metadata[key] = value;
  }

  getAnalytics() {
    const turns = this.logs.filter(l => l.role === 'user' || l.role === 'assistant');
    const states = this.logs.filter(l => l.type === 'state_transition');
    const errors = this.logs.filter(l => l.type === 'error');

    return {
      sessionId: this.sessionId,
      startTime: this.startTime,
      endTime: new Date(),
      duration: Date.now() - this.startTime.getTime(),
      totalTurns: turns.length,
      userTurns: turns.filter(t => t.role === 'user').length,
      assistantTurns: turns.filter(t => t.role === 'assistant').length,
      stateTransitions: states.length,
      errorCount: errors.length,
      metadata: this.metadata
    };
  }

  exportToJSON() {
    return {
      sessionId: this.sessionId,
      startTime: this.startTime,
      endTime: new Date(),
      logs: this.logs,
      analytics: this.getAnalytics(),
      metadata: this.metadata
    };
  }

  exportToCSV() {
    const csv = ['timestamp,timeElapsed,type,role,message,from,to'];

    this.logs.forEach(entry => {
      csv.push([
        entry.timestamp.toISOString(),
        entry.timeElapsed,
        entry.type || 'turn',
        entry.role || '',
        entry.message ? `"${entry.message.replace(/"/g, '""')}"` : '',
        entry.from || '',
        entry.to || ''
      ].join(','));
    });

    return csv.join('\n');
  }

  // Visual export for debugging
  exportToMarkdown() {
    let md = `# Conversation Log: ${this.sessionId}\n\n`;
    md += `**Start Time**: ${this.startTime.toISOString()}\n`;
    md += `**Duration**: ${this.getAnalytics().duration}ms\n\n`;

    md += `## Conversation Flow\n\n`;

    this.logs.forEach((entry, i) => {
      if (entry.role) {
        md += `### [${Math.round(entry.timeElapsed / 1000)}s] ${entry.role.toUpperCase()}\n`;
        md += `${entry.message}\n\n`;
      } else if (entry.type === 'state_transition') {
        md += `🔄 **State**: ${entry.from} → ${entry.to}\n\n`;
      } else if (entry.type === 'error') {
        md += `⚠️ **Error**: ${entry.error}\n\n`;
      }
    });

    md += `## Analytics\n\n`;
    md += `\`\`\`json\n${JSON.stringify(this.getAnalytics(), null, 2)}\n\`\`\`\n`;

    return md;
  }
}

module.exports = ConversationLogger;
```

### Visualization Tool

```javascript
// src/simulator/visualization.js

class ConversationVisualizer {
  constructor(logData) {
    this.logData = logData;
  }

  generateFlowDiagram() {
    // Generate ASCII flow diagram
    const states = this.extractStates();

    let diagram = '\nConversation Flow:\n';
    diagram += '='.repeat(50) + '\n\n';

    states.forEach((state, i) => {
      diagram += `${i + 1}. ${state.from} → ${state.to}\n`;
      diagram += `   Time: ${Math.round(state.timeElapsed / 1000)}s\n`;
      if (state.reason) {
        diagram += `   Reason: ${state.reason}\n`;
      }
      diagram += '\n';
    });

    return diagram;
  }

  generateTimeline() {
    let timeline = '\nConversation Timeline:\n';
    timeline += '='.repeat(50) + '\n\n';

    this.logData.logs.forEach(entry => {
      const time = Math.round(entry.timeElapsed / 1000);
      const marker = this.getTimelineMarker(entry);

      timeline += `[${time}s] ${marker} `;

      if (entry.role) {
        timeline += `${entry.role}: ${entry.message.substring(0, 50)}...\n`;
      } else if (entry.type === 'state_transition') {
        timeline += `${entry.from} → ${entry.to}\n`;
      }
    });

    return timeline;
  }

  getTimelineMarker(entry) {
    if (entry.role === 'user') return '👤';
    if (entry.role === 'assistant') return '🤖';
    if (entry.type === 'state_transition') return '🔄';
    if (entry.type === 'error') return '⚠️';
    return '•';
  }

  extractStates() {
    return this.logData.logs.filter(l => l.type === 'state_transition');
  }

  generateHTMLReport() {
    // Generate interactive HTML report
    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Conversation Report - ${this.logData.sessionId}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
    .turn { margin: 10px 0; padding: 10px; border-radius: 5px; }
    .user { background: #e3f2fd; }
    .assistant { background: #f3e5f5; }
    .state-transition { background: #fff3e0; font-weight: bold; }
    .error { background: #ffebee; color: #c62828; }
    .timeline { margin: 20px 0; }
    .analytics { background: #f5f5f5; padding: 15px; border-radius: 5px; }
  </style>
</head>
<body>
  <h1>Conversation Report</h1>
  <div class="analytics">
    <h2>Analytics</h2>
    <p><strong>Session ID:</strong> ${this.logData.sessionId}</p>
    <p><strong>Duration:</strong> ${this.logData.analytics.duration}ms</p>
    <p><strong>Total Turns:</strong> ${this.logData.analytics.totalTurns}</p>
    <p><strong>States:</strong> ${this.logData.analytics.stateTransitions}</p>
  </div>

  <h2>Conversation</h2>
  <div class="timeline">
    ${this.generateHTMLTurns()}
  </div>
</body>
</html>
    `;

    return html;
  }

  generateHTMLTurns() {
    return this.logData.logs.map(entry => {
      if (entry.role) {
        return `
          <div class="turn ${entry.role}">
            <strong>[${Math.round(entry.timeElapsed / 1000)}s] ${entry.role.toUpperCase()}:</strong>
            <p>${entry.message}</p>
          </div>
        `;
      } else if (entry.type === 'state_transition') {
        return `
          <div class="turn state-transition">
            <strong>[${Math.round(entry.timeElapsed / 1000)}s]</strong> ${entry.from} → ${entry.to}
          </div>
        `;
      } else if (entry.type === 'error') {
        return `
          <div class="turn error">
            <strong>[${Math.round(entry.timeElapsed / 1000)}s] ERROR:</strong> ${entry.error}
          </div>
        `;
      }
      return '';
    }).join('\n');
  }

  saveHTMLReport(filename) {
    const fs = require('fs');
    const html = this.generateHTMLReport();
    fs.writeFileSync(filename, html);
    console.log(`HTML report saved to ${filename}`);
  }
}

module.exports = ConversationVisualizer;
```

### Usage

```javascript
// In orchestrator
const ConversationLogger = require('./conversation-logger');

class VerificationOrchestrator {
  constructor(sessionId, applicantData) {
    this.logger = new ConversationLogger(sessionId);

    // Log state changes
    this.on('stateChanged', (state) => {
      this.logger.logStateTransition(this.previousState, state);
    });
  }

  async processUserResponse(message) {
    this.logger.logTurn('user', message);

    const result = await this.processCurrentStage(message);

    this.logger.logTurn('assistant', result.response);

    return result;
  }

  exportConversationLog(format = 'json') {
    if (format === 'json') return this.logger.exportToJSON();
    if (format === 'csv') return this.logger.exportToCSV();
    if (format === 'markdown') return this.logger.exportToMarkdown();

    if (format === 'html') {
      const visualizer = new ConversationVisualizer(this.logger.exportToJSON());
      return visualizer.generateHTMLReport();
    }
  }
}
```

---

## API Specification

### Chat Endpoints

**POST /api/v1/verification/chat/start**

Start a new verification session.

```json
Request:
{
  "applicant_id": "string"
}

Response:
{
  "success": true,
  "sessionId": "string",
  "currentStage": "STAGE_1_IDENTITY",
  "question": "To get started, can you please provide your full legal name?"
}
```

**POST /api/v1/verification/chat/message**

Send user message.

```json
Request:
{
  "sessionId": "string",
  "message": "string"
}

Response:
{
  "success": true,
  "response": "string",
  "currentStage": "string",
  "completed": false,
  "failed": false,
  "terminateCall": false
}
```

### Voice Endpoints

**POST /api/v1/verification/voice/start**

Start voice verification session.

```json
Response:
{
  "success": true,
  "sessionId": "string",
  "audioUrl": "url-to-initial-greeting-audio"
}
```

**POST /api/v1/verification/voice/respond**

Send voice response (multipart/form-data).

```json
Form Data:
- sessionId: string
- audioFile: File

Response:
{
  "success": true,
  "transcription": "string",
  "audioResponseUrl": "string",
  "completed": false,
  "failed": false
}
```

### Simulator Endpoints

**POST /api/v1/simulator/start**

Start interactive simulator session.

```json
Request:
{
  "scenario": "successful_verification" | "identity_failure" | etc.,
  "mode": "step_by_step" | "automated",
  "visualize": boolean
}

Response:
{
  "success": true,
  "sessionId": "string",
  "simulatorUrl": "/simulator/:sessionId"
}
```

**GET /api/v1/simulator/:sessionId/state**

Get current simulator state.

```json
Response:
{
  "sessionId": "string",
  "currentState": "string",
  "conversationLog": [],
  "analytics": {}
}
```

**POST /api/v1/simulator/:sessionId/export**

Export conversation log.

```json
Request:
{
  "format": "json" | "csv" | "markdown" | "html"
}

Response:
{
  "success": true,
  "downloadUrl": "string"
}
```

---

## Configuration

### Environment Variables

All configuration variables documented in `.env.example`:

```bash
# Core
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://...
REDIS_URL=redis://...

# LLM
OPENAI_API_KEY=sk-...
LLM_MODEL=gpt-4-turbo-preview

# Voice
TTS_PROVIDER=elevenlabs
ELEVENLABS_API_KEY=...

# Verification Settings
JOB_TENURE_THRESHOLD_MONTHS=15
MAX_IDENTITY_ATTEMPTS=2

# Testing
MOCK_LLM_RESPONSES=true

# Logging
LOG_LEVEL=info
ENABLE_CONVERSATION_LOGGING=true
```

### Stage Configuration

```javascript
// config/stages.config.js

module.exports = {
  system: {
    jobTenureThresholdMonths: 15,
    maxIdentityAttempts: 2,
    sessionTimeoutMinutes: 30
  },

  requiredFields: [
    'name',
    'date_of_birth',
    'ssn_last_four',
    'mailing_address',
    'monthly_income'
  ],

  optionalFields: [
    'email',
    'unit_number'
  ]
};
```

---

## Development Timeline

### Phase 1: Core System (Week 1-2)
- [x] Project setup
- [ ] State machine implementation
- [ ] Identity gate logic
- [ ] Basic validators
- [ ] Unit tests

### Phase 2: Conversation & Financial Logic (Week 2-3)
- [ ] Contact stage implementation
- [ ] Employment stage with tenure detection
- [ ] Voice-optimized prompts
- [ ] LLM integration
- [ ] Integration tests

### Phase 3: Testing & Simulator (Week 3-4)
- [ ] E2E test scenarios
- [ ] Interactive conversation simulator
- [ ] Mock data generator (bonus)
- [ ] Conversation logging (bonus)

### Phase 4: Documentation & Polish (Week 4)
- [ ] Design decisions documentation
- [ ] Example conversations
- [ ] API documentation
- [ ] README with setup instructions
- [ ] Final testing

---

**Document Created**: 2025-10-14
**Version**: 2.0
**Status**: Ready for implementation
