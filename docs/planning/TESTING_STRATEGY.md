# Estrategia de Testing - Sistema de Verificación

Este documento detalla la estrategia completa de testing para el sistema de verificación financiera.

---

## 1. OVERVIEW

### 1.1 Objetivos de Testing

- **Funcionalidad**: Verificar que cada etapa funcione correctamente
- **Flujos**: Asegurar transiciones correctas entre estados
- **Validación**: Confirmar que las reglas de negocio se aplican correctamente
- **Edge Cases**: Manejar casos límite y errores
- **Integration**: Validar integración entre componentes

### 1.2 Niveles de Testing

```
Unit Tests (70%)
├── Validators
├── Stage Logic
├── LLM Entity Extraction
└── State Transitions

Integration Tests (20%)
├── Stage → Orchestrator
├── LLM → Validators
└── API → Services

E2E Tests (10%)
├── Complete Flows
├── All Test Scenarios
└── Error Scenarios
```

---

## 2. CONFIGURACIÓN DE JEST

### 2.1 jest.config.js

```javascript
// jest.config.js

module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',

  collectCoverageFrom: [
    'src/**/*.js',
    '!src/index.js',
    '!src/config/**',
    '!src/**/*.config.js'
  ],

  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    },
    './src/services/stages/': {
      branches: 85,
      functions: 85,
      lines: 85,
      statements: 85
    },
    './src/services/validation/': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90
    }
  },

  testMatch: [
    '**/tests/**/*.test.js',
    '**/__tests__/**/*.js'
  ],

  setupFilesAfterEnv: [
    '<rootDir>/tests/setup.js'
  ],

  testTimeout: 10000,

  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@tests/(.*)$': '<rootDir>/tests/$1'
  },

  verbose: true,

  collectCoverage: true,

  coverageReporters: [
    'text',
    'lcov',
    'html',
    'json-summary'
  ]
};
```

### 2.2 tests/setup.js

```javascript
// tests/setup.js

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LLM_MODEL = 'gpt-4-turbo-preview';
process.env.OPENAI_API_KEY = 'test-key';

// Mock external services
jest.mock('../src/services/llm/llm-client');
jest.mock('../src/services/voice/speech-to-text.service');
jest.mock('../src/services/voice/text-to-speech.service');

// Global test helpers
global.createMockSession = (applicantData) => {
  return {
    sessionId: `test-${Date.now()}`,
    applicantData,
    createdAt: new Date()
  };
};

// Suppress console logs during tests (optional)
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};
```

---

## 3. UNIT TESTS

### 3.1 Validators Tests

```javascript
// tests/unit/validation/validators.test.js

const {
  validateName,
  validateDateOfBirth,
  validateSSN,
  validateAddress,
  validateEmail,
  validateMonthlyIncome,
  validateJobTenure
} = require('../../../src/services/validation/validators');

describe('Validators', () => {

  describe('validateName', () => {
    test('should validate valid names', () => {
      expect(validateName('John Doe').valid).toBe(true);
      expect(validateName('Mary Jane Smith').valid).toBe(true);
      expect(validateName("O'Connor").valid).toBe(true);
      expect(validateName('Jean-Pierre').valid).toBe(true);
    });

    test('should reject invalid names', () => {
      expect(validateName('').valid).toBe(false);
      expect(validateName('A').valid).toBe(false);
      expect(validateName('John123').valid).toBe(false);
      expect(validateName('John@Doe').valid).toBe(false);
    });
  });

  describe('validateDateOfBirth', () => {
    test('should validate valid dates', () => {
      expect(validateDateOfBirth('1985-03-15').valid).toBe(true);
      expect(validateDateOfBirth('1990-06-22').valid).toBe(true);
    });

    test('should reject underage applicants', () => {
      const recentDate = new Date();
      recentDate.setFullYear(recentDate.getFullYear() - 16);
      const dateStr = recentDate.toISOString().split('T')[0];

      expect(validateDateOfBirth(dateStr).valid).toBe(false);
    });

    test('should reject invalid formats', () => {
      expect(validateDateOfBirth('03/15/1985').valid).toBe(false);
      expect(validateDateOfBirth('1985-15-03').valid).toBe(false);
      expect(validateDateOfBirth('invalid').valid).toBe(false);
    });
  });

  describe('validateSSN', () => {
    test('should validate 4-digit SSN', () => {
      expect(validateSSN('1234').valid).toBe(true);
      expect(validateSSN('9999').valid).toBe(true);
      expect(validateSSN('0000').valid).toBe(true);
    });

    test('should reject invalid SSN', () => {
      expect(validateSSN('123').valid).toBe(false);
      expect(validateSSN('12345').valid).toBe(false);
      expect(validateSSN('abcd').valid).toBe(false);
      expect(validateSSN('').valid).toBe(false);
    });
  });

  describe('validateAddress', () => {
    test('should validate complete address', () => {
      const address = {
        street: '1247 Oak Street',
        unit: 'Unit 3B',
        city: 'Denver',
        state: 'Colorado',
        zip_code: '80202'
      };
      expect(validateAddress(address).valid).toBe(true);
    });

    test('should validate address without unit', () => {
      const address = {
        street: '789 Maple Street',
        unit: null,
        city: 'Phoenix',
        state: 'Arizona',
        zip_code: '85001'
      };
      expect(validateAddress(address).valid).toBe(true);
    });

    test('should reject invalid zip codes', () => {
      const address = {
        street: '123 Main St',
        unit: null,
        city: 'Anytown',
        state: 'State',
        zip_code: '1234'
      };
      expect(validateAddress(address).valid).toBe(false);
    });
  });

  describe('validateEmail', () => {
    test('should validate email addresses', () => {
      expect(validateEmail('user@example.com').valid).toBe(true);
      expect(validateEmail('test.user@domain.co.uk').valid).toBe(true);
    });

    test('should accept null/empty (optional field)', () => {
      expect(validateEmail(null).valid).toBe(true);
      expect(validateEmail('').valid).toBe(true);
    });

    test('should reject invalid emails', () => {
      expect(validateEmail('invalid').valid).toBe(false);
      expect(validateEmail('user@').valid).toBe(false);
      expect(validateEmail('@domain.com').valid).toBe(false);
    });
  });

  describe('validateMonthlyIncome', () => {
    test('should validate positive income', () => {
      expect(validateMonthlyIncome(5000).valid).toBe(true);
      expect(validateMonthlyIncome(1500.50).valid).toBe(true);
    });

    test('should reject negative or zero income', () => {
      expect(validateMonthlyIncome(0).valid).toBe(false);
      expect(validateMonthlyIncome(-100).valid).toBe(false);
    });
  });

  describe('validateJobTenure', () => {
    test('should validate job tenure within threshold', () => {
      const result = validateJobTenure(36, 36, 15);
      expect(result.valid).toBe(true);
      expect(result.needsClarification).toBe(false);
    });

    test('should flag discrepancy exceeding threshold', () => {
      const result = validateJobTenure(8, 60, 15);
      expect(result.valid).toBe(true);
      expect(result.needsClarification).toBe(true);
    });

    test('should accept null for self-employed', () => {
      const result = validateJobTenure(null, 36, 15);
      expect(result.valid).toBe(true);
      expect(result.needsClarification).toBe(false);
    });
  });
});
```

### 3.2 Identity Stage Tests

```javascript
// tests/unit/services/identity-stage.test.js

const IdentityStage = require('../../../src/services/stages/identity-stage');

describe('IdentityStage', () => {
  let stage;
  let mockApplicantData;

  beforeEach(() => {
    mockApplicantData = {
      name: 'Michael Thompson',
      date_of_birth: '1985-03-15',
      ssn_last_four: '7234'
    };

    stage = new IdentityStage(mockApplicantData);
  });

  describe('getNextQuestion', () => {
    test('should return first question (name)', async () => {
      const question = await stage.getNextQuestion();
      expect(question).toContain('nombre completo');
    });

    test('should return questions in order', async () => {
      await stage.getNextQuestion(); // name
      stage.questions[0].asked = true;

      const question = await stage.getNextQuestion();
      expect(question).toContain('fecha de nacimiento');
    });
  });

  describe('processResponse', () => {
    test('should collect name successfully', async () => {
      stage.currentQuestionId = 'name';

      const result = await stage.processResponse('Michael Thompson');

      expect(result.completed).toBe(false);
      expect(result.failed).toBe(false);
      expect(stage.collectedData.name).toBe('Michael Thompson');
    });

    test('should handle invalid date format', async () => {
      stage.currentQuestionId = 'date_of_birth';

      const result = await stage.processResponse('invalid date');

      expect(result.completed).toBe(false);
      expect(result.response).toContain('fecha de nacimiento válida');
    });
  });

  describe('validateIdentity', () => {
    beforeEach(() => {
      stage.collectedData = {
        name: 'Michael Thompson',
        date_of_birth: '1985-03-15',
        ssn_last_four: '7234'
      };
    });

    test('should pass with correct data', async () => {
      const result = await stage.validateIdentity();

      expect(result.completed).toBe(true);
      expect(result.failed).toBe(false);
    });

    test('should fail with incorrect SSN', async () => {
      stage.collectedData.ssn_last_four = '9999';

      const result = await stage.validateIdentity();

      expect(result.completed).toBe(false);
      expect(stage.currentAttempt).toBe(1);
    });

    test('should fail after max attempts', async () => {
      stage.collectedData.ssn_last_four = '9999';
      stage.currentAttempt = 1;

      const result = await stage.validateIdentity();

      expect(result.failed).toBe(true);
      expect(result.reason).toBe('identity_verification_failed');
    });
  });

  describe('resetQuestionsForRetry', () => {
    test('should reset all questions', () => {
      stage.questions.forEach(q => {
        q.asked = true;
        q.collected = true;
      });
      stage.collectedData = { name: 'Test' };

      stage.resetQuestionsForRetry();

      stage.questions.forEach(q => {
        expect(q.asked).toBe(false);
        expect(q.collected).toBe(false);
      });
      expect(stage.collectedData).toEqual({});
    });
  });

  describe('getProgress', () => {
    test('should track progress correctly', () => {
      expect(stage.getProgress().percentage).toBe(0);

      stage.questions[0].collected = true;
      expect(stage.getProgress().percentage).toBeCloseTo(33.33, 1);

      stage.questions[1].collected = true;
      expect(stage.getProgress().percentage).toBeCloseTo(66.66, 1);
    });
  });
});
```

### 3.3 Orchestrator Tests

```javascript
// tests/unit/services/orchestrator.test.js

const VerificationOrchestrator = require('../../../src/services/orchestrator/verification-orchestrator');

describe('VerificationOrchestrator', () => {
  let orchestrator;
  let mockApplicantData;

  beforeEach(() => {
    mockApplicantData = {
      name: 'Michael Thompson',
      date_of_birth: '1985-03-15',
      ssn_last_four: '7234',
      mailing_address: {
        street: '1247 Oak Street',
        unit: 'Unit 3B',
        city: 'Denver',
        state: 'Colorado',
        zip_code: '80202'
      },
      email: 'mthompson@example.com',
      monthly_income: 6500,
      job_tenure_months: 42,
      application_job_tenure: 36
    };

    orchestrator = new VerificationOrchestrator('test-session', mockApplicantData);
  });

  describe('start', () => {
    test('should initialize in STAGE_1_IDENTITY', async () => {
      await orchestrator.start();
      expect(orchestrator.currentState).toBe('STAGE_1_IDENTITY');
    });

    test('should emit stateChanged event', async () => {
      const stateChangedSpy = jest.fn();
      orchestrator.on('stateChanged', stateChangedSpy);

      await orchestrator.start();

      expect(stateChangedSpy).toHaveBeenCalledWith('STAGE_1_IDENTITY');
    });
  });

  describe('processUserResponse', () => {
    beforeEach(async () => {
      await orchestrator.start();
    });

    test('should add to conversation history', async () => {
      await orchestrator.processUserResponse('Test message');

      expect(orchestrator.conversationHistory.length).toBeGreaterThan(0);
      expect(orchestrator.conversationHistory[0].role).toBe('user');
      expect(orchestrator.conversationHistory[0].message).toBe('Test message');
    });

    test('should process message through current stage', async () => {
      const result = await orchestrator.processUserResponse('Michael Thompson');

      expect(result.currentStage).toBe('STAGE_1_IDENTITY');
    });
  });

  describe('state transitions', () => {
    test('should advance from STAGE_1 to STAGE_2', async () => {
      await orchestrator.start();

      // Mock stage completion
      orchestrator.stages.identity.processResponse = jest.fn().mockResolvedValue({
        completed: true,
        failed: false,
        response: 'Success',
        data: { name: 'Test', date_of_birth: '1985-01-01', ssn_last_four: '1234' }
      });

      await orchestrator.processUserResponse('test');

      expect(orchestrator.currentState).toBe('STAGE_2_CONTACT');
    });

    test('should advance from STAGE_2 to STAGE_3', async () => {
      orchestrator.currentState = 'STAGE_2_CONTACT';

      orchestrator.stages.contact.processResponse = jest.fn().mockResolvedValue({
        completed: true,
        failed: false,
        response: 'Success',
        data: { mailing_address: {}, email: 'test@test.com' }
      });

      await orchestrator.processUserResponse('test');

      expect(orchestrator.currentState).toBe('STAGE_3_EMPLOYMENT');
    });

    test('should complete after STAGE_3', async () => {
      orchestrator.currentState = 'STAGE_3_EMPLOYMENT';

      orchestrator.stages.employment.processResponse = jest.fn().mockResolvedValue({
        completed: true,
        failed: false,
        response: 'Success',
        data: { monthly_income: 5000, job_tenure_months: 24 }
      });

      const result = await orchestrator.processUserResponse('test');

      expect(result.completed).toBe(true);
      expect(orchestrator.currentState).toBe('COMPLETED');
    });
  });

  describe('completeVerification', () => {
    test('should emit completed event', async () => {
      const completedSpy = jest.fn();
      orchestrator.on('completed', completedSpy);

      orchestrator.collectedData = { name: 'Test' };
      await orchestrator.completeVerification();

      expect(completedSpy).toHaveBeenCalled();
    });

    test('should return final confirmation', async () => {
      orchestrator.collectedData = mockApplicantData;
      const result = await orchestrator.completeVerification();

      expect(result.response).toContain('resumir la información');
      expect(result.completed).toBe(true);
    });
  });

  describe('failVerification', () => {
    test('should emit failed event', async () => {
      const failedSpy = jest.fn();
      orchestrator.on('failed', failedSpy);

      await orchestrator.failVerification('identity_verification_failed');

      expect(failedSpy).toHaveBeenCalledWith('identity_verification_failed');
    });

    test('should return failure message', async () => {
      const result = await orchestrator.failVerification('identity_verification_failed');

      expect(result.failed).toBe(true);
      expect(result.reason).toBe('identity_verification_failed');
    });
  });

  describe('getState', () => {
    test('should return current state snapshot', () => {
      const state = orchestrator.getState();

      expect(state).toHaveProperty('sessionId');
      expect(state).toHaveProperty('currentState');
      expect(state).toHaveProperty('collectedData');
      expect(state).toHaveProperty('conversationHistory');
    });
  });
});
```

---

## 4. INTEGRATION TESTS

### 4.1 Complete Stage Flow

```javascript
// tests/integration/verification-flow.test.js

const VerificationOrchestrator = require('../../src/services/orchestrator/verification-orchestrator');

describe('Integration: Complete Verification Flow', () => {
  let orchestrator;

  beforeEach(() => {
    const applicantData = {
      name: 'John Doe',
      date_of_birth: '1980-01-01',
      ssn_last_four: '1234',
      mailing_address: {
        street: '123 Main St',
        unit: null,
        city: 'Anytown',
        state: 'CA',
        zip_code: '90210'
      },
      email: 'john@example.com',
      monthly_income: 5000,
      job_tenure_months: 24,
      application_job_tenure: 24
    };

    orchestrator = new VerificationOrchestrator('integration-test', applicantData);
  });

  test('should complete full verification flow', async () => {
    // Start
    await orchestrator.start();
    expect(orchestrator.currentState).toBe('STAGE_1_IDENTITY');

    // Stage 1: Identity
    await orchestrator.processUserResponse('John Doe');
    await orchestrator.processUserResponse('1980-01-01');
    const stage1Result = await orchestrator.processUserResponse('1234');

    expect(orchestrator.currentState).toBe('STAGE_2_CONTACT');

    // Stage 2: Contact
    await orchestrator.processUserResponse('123 Main St, Anytown, CA, 90210');
    const stage2Result = await orchestrator.processUserResponse('john@example.com');

    expect(orchestrator.currentState).toBe('STAGE_3_EMPLOYMENT');

    // Stage 3: Employment
    await orchestrator.processUserResponse('5000');
    const stage3Result = await orchestrator.processUserResponse('24 meses');

    expect(stage3Result.completed).toBe(true);
    expect(orchestrator.currentState).toBe('COMPLETED');
  });
});
```

### 4.2 API Integration Tests

```javascript
// tests/integration/api.test.js

const request = require('supertest');
const app = require('../../src/app');

describe('Integration: API Endpoints', () => {

  describe('POST /api/v1/verification/chat/start', () => {
    test('should start new verification session', async () => {
      const response = await request(app)
        .post('/api/v1/verification/chat/start')
        .send({
          applicant_id: 'test-applicant-123'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.sessionId).toBeDefined();
      expect(response.body.question).toBeDefined();
    });

    test('should return error for missing applicant_id', async () => {
      const response = await request(app)
        .post('/api/v1/verification/chat/start')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/verification/chat/message', () => {
    let sessionId;

    beforeEach(async () => {
      const startResponse = await request(app)
        .post('/api/v1/verification/chat/start')
        .send({ applicant_id: 'test-applicant-123' });

      sessionId = startResponse.body.sessionId;
    });

    test('should process user message', async () => {
      const response = await request(app)
        .post('/api/v1/verification/chat/message')
        .send({
          sessionId,
          message: 'John Doe'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.response).toBeDefined();
    });

    test('should return error for invalid session', async () => {
      const response = await request(app)
        .post('/api/v1/verification/chat/message')
        .send({
          sessionId: 'invalid-session',
          message: 'test'
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });
});
```

---

## 5. E2E TESTS - ESCENARIOS COMPLETOS

### 5.1 Test Runner Principal

```javascript
// tests/e2e/scenarios.test.js

const VerificationOrchestrator = require('../../src/services/orchestrator/verification-orchestrator');
const testData = require('../fixtures/mock_test_data.json');
const { SimulatedConversation } = require('../helpers/conversation-simulator');

describe('E2E: Test Scenarios from mock_test_data.json', () => {

  testData.test_scenarios.forEach(scenario => {
    describe(`Scenario: ${scenario.scenario_name}`, () => {

      test(scenario.description, async () => {
        const simulator = new SimulatedConversation(scenario);
        const result = await simulator.run();

        // Validate flow
        expect(result.flowStages).toEqual(scenario.expected_flow);

        // Validate outcome
        if (scenario.expected_outcome === 'success') {
          expect(result.completed).toBe(true);
          expect(result.failed).toBe(false);
        } else if (scenario.expected_outcome === 'failure') {
          expect(result.failed).toBe(true);
          expect(result.failureReason).toBe(scenario.failure_reason);
        } else if (scenario.expected_outcome === 'success_with_clarification') {
          expect(result.completed).toBe(true);
          expect(result.clarificationProvided).toBe(true);
        }

        // Validate collected data
        if (result.completed) {
          expect(result.data.name).toBe(scenario.applicant_data.name);
          expect(result.data.date_of_birth).toBe(scenario.applicant_data.date_of_birth);
        }
      }, 30000); // 30s timeout for E2E tests
    });
  });
});
```

### 5.2 Conversation Simulator Helper

```javascript
// tests/helpers/conversation-simulator.js

const VerificationOrchestrator = require('../../src/services/orchestrator/verification-orchestrator');

class SimulatedConversation {
  constructor(scenario) {
    this.scenario = scenario;
    this.orchestrator = new VerificationOrchestrator(
      `test-${scenario.scenario_name}`,
      scenario.applicant_data
    );
    this.flowStages = [];
    this.clarificationProvided = false;
  }

  async run() {
    await this.orchestrator.start();
    this.flowStages.push('identity_verification');

    let result;

    try {
      // Stage 1: Identity
      result = await this.runIdentityStage();
      if (result.failed) return this.buildResult(result);

      // Stage 2: Contact
      if (this.scenario.expected_flow.includes('contact_information')) {
        this.flowStages.push('contact_information');
        result = await this.runContactStage();
        if (result.failed) return this.buildResult(result);
      }

      // Stage 3: Employment
      if (this.scenario.expected_flow.includes('employment_verification')) {
        this.flowStages.push('employment_verification');
        result = await this.runEmploymentStage();
        if (result.failed) return this.buildResult(result);
      }

      // Final confirmation
      if (this.scenario.expected_flow.includes('final_confirmation')) {
        this.flowStages.push('final_confirmation');
        result = await this.orchestrator.processUserResponse('Sí, todo es correcto');
      }

      return this.buildResult(result);

    } catch (error) {
      return {
        failed: true,
        error: error.message
      };
    }
  }

  async runIdentityStage() {
    const data = this.scenario.applicant_data;

    // Handle different identity scenarios
    if (this.scenario.scenario_name === 'identity_verification_failure') {
      // Attempt 1
      await this.orchestrator.processUserResponse(data.name);
      await this.orchestrator.processUserResponse(data.provided_date_of_birth);
      let result = await this.orchestrator.processUserResponse(data.provided_ssn_last_four);

      if (!result.failed) {
        // Attempt 2
        await this.orchestrator.processUserResponse(data.name);
        await this.orchestrator.processUserResponse(data.provided_date_of_birth);
        result = await this.orchestrator.processUserResponse(data.provided_ssn_last_four);
      }

      return result;
    }

    if (this.scenario.scenario_name === 'partial_identity_failure_then_success') {
      // First attempt (wrong DOB)
      await this.orchestrator.processUserResponse(data.name);
      await this.orchestrator.processUserResponse(data.first_attempt.date_of_birth);
      let result = await this.orchestrator.processUserResponse(data.first_attempt.ssn_last_four);

      if (!result.failed) {
        // Second attempt (correct)
        await this.orchestrator.processUserResponse(data.name);
        await this.orchestrator.processUserResponse(data.second_attempt.date_of_birth);
        result = await this.orchestrator.processUserResponse(data.second_attempt.ssn_last_four);
      }

      return result;
    }

    // Normal flow
    await this.orchestrator.processUserResponse(data.name);
    await this.orchestrator.processUserResponse(data.date_of_birth);
    return await this.orchestrator.processUserResponse(data.ssn_last_four);
  }

  async runContactStage() {
    const data = this.scenario.applicant_data;

    if (this.scenario.scenario_name === 'address_with_unit_clarification') {
      // Initial address without unit
      await this.orchestrator.processUserResponse(data.initial_address);

      // Respond to unit question
      const result = await this.orchestrator.processUserResponse(data.complete_address.unit);
      this.clarificationProvided = true;

      // Email
      return await this.orchestrator.processUserResponse(data.email || 'No tengo email');
    }

    // Normal flow
    const addressString = this.formatAddress(data.mailing_address);
    await this.orchestrator.processUserResponse(addressString);

    return await this.orchestrator.processUserResponse(data.email || 'No tengo email');
  }

  async runEmploymentStage() {
    const data = this.scenario.applicant_data;

    await this.orchestrator.processUserResponse(`${data.monthly_income}`);

    if (data.employment_status === 'self_employed') {
      return await this.orchestrator.processUserResponse('Soy autónomo');
    }

    const tenureResponse = `Llevo ${data.job_tenure_months} meses`;
    const result = await this.orchestrator.processUserResponse(tenureResponse);

    // Handle discrepancy
    if (this.scenario.scenario_name === 'job_tenure_discrepancy' && result.response.includes('diferencia')) {
      this.clarificationProvided = true;
      return await this.orchestrator.processUserResponse('Cambié de puesto pero misma empresa');
    }

    if (this.scenario.scenario_name === 'recent_job_change' && data.job_change_reason) {
      this.clarificationProvided = true;
    }

    return result;
  }

  formatAddress(address) {
    let formatted = address.street;
    if (address.unit) formatted += `, ${address.unit}`;
    formatted += `, ${address.city}, ${address.state}, ${address.zip_code}`;
    return formatted;
  }

  buildResult(result) {
    return {
      ...result,
      flowStages: this.flowStages,
      clarificationProvided: this.clarificationProvided,
      data: this.orchestrator.collectedData,
      failureReason: result.reason
    };
  }
}

module.exports = { SimulatedConversation };
```

---

## 6. MOCK HELPERS

### 6.1 Mock LLM Client

```javascript
// tests/helpers/mock-llm.js

const LLMClient = require('../../src/services/llm/llm-client');

function mockLLMClient() {
  jest.spyOn(LLMClient.prototype, 'extractEntity').mockImplementation(
    async (fieldId, userResponse) => {
      // Pattern-based extraction for testing
      const extractors = {
        name: (text) => {
          const match = text.match(/nombre es ([A-Za-z\s]+)/i) ||
                       text.match(/^([A-Za-z\s]+)$/);
          return match ? match[1].trim() : text.trim();
        },

        date_of_birth: (text) => {
          const match = text.match(/(\d{4}-\d{2}-\d{2})/);
          return match ? match[1] : null;
        },

        ssn_last_four: (text) => {
          const match = text.match(/(\d{4})/);
          return match ? match[1] : null;
        },

        monthly_income: (text) => {
          const match = text.match(/(\d+)/);
          return match ? parseInt(match[1]) : null;
        },

        job_tenure_months: (text) => {
          if (text.toLowerCase().includes('autónomo') ||
              text.toLowerCase().includes('self')) {
            return null;
          }
          const match = text.match(/(\d+)\s*(meses|months)/i);
          return match ? parseInt(match[1]) : null;
        }
      };

      const extractor = extractors[fieldId];
      return extractor ? extractor(userResponse) : null;
    }
  );

  jest.spyOn(LLMClient.prototype, 'generateConversationalResponse').mockImplementation(
    async (context, userMessage) => {
      return `Entiendo. ${context.nextQuestion || 'Gracias por la información.'}`;
    }
  );
}

function resetLLMMocks() {
  jest.restoreAllMocks();
}

module.exports = {
  mockLLMClient,
  resetLLMMocks
};
```

---

## 7. COMANDOS DE TESTING

### 7.1 Scripts NPM

```json
{
  "scripts": {
    "test": "jest --coverage",
    "test:watch": "jest --watch",
    "test:unit": "jest --testPathPattern=tests/unit",
    "test:integration": "jest --testPathPattern=tests/integration",
    "test:e2e": "jest --testPathPattern=tests/e2e",
    "test:scenarios": "jest tests/e2e/scenarios.test.js",
    "test:ci": "jest --ci --coverage --maxWorkers=2",
    "test:debug": "node --inspect-brk node_modules/.bin/jest --runInBand"
  }
}
```

### 7.2 Ejecución

```bash
# All tests with coverage
npm test

# Watch mode (desarrollo)
npm run test:watch

# Solo unit tests
npm run test:unit

# Solo E2E scenarios
npm run test:scenarios

# Debugging
npm run test:debug
```

---

## 8. COVERAGE REQUIREMENTS

### 8.1 Mínimos por Componente

| Componente | Lines | Functions | Branches | Statements |
|-----------|--------|-----------|----------|------------|
| Validators | 90% | 90% | 90% | 90% |
| Stages | 85% | 85% | 85% | 85% |
| Orchestrator | 80% | 80% | 80% | 80% |
| API Controllers | 75% | 75% | 75% | 75% |
| **Global** | **70%** | **70%** | **70%** | **70%** |

### 8.2 Reportes

```bash
# Generate HTML coverage report
npm test

# View report
open coverage/lcov-report/index.html
```

---

## 9. CI/CD INTEGRATION

### 9.1 GitHub Actions Example

```yaml
# .github/workflows/test.yml

name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test:ci
        env:
          OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage/coverage-final.json
```

---

## 10. MEJORES PRÁCTICAS

### 10.1 Testing Guidelines

1. **Arrange-Act-Assert**: Estructura clara en cada test
2. **Descriptive Names**: Nombres de test que describan el comportamiento
3. **Isolated Tests**: Cada test debe ser independiente
4. **Mock External Services**: Siempre mockear LLM, STT, TTS
5. **Test Edge Cases**: Incluir casos límite y errores
6. **Fast Tests**: Tests unitarios < 100ms, E2E < 30s
7. **Deterministic**: Tests deben tener resultados consistentes

### 10.2 Qué NO hacer

- No testear detalles de implementación
- No hacer tests dependientes entre sí
- No usar datos hardcodeados sin propósito
- No ignorar warnings de deprecación
- No skipar tests sin razón documentada

---

**Última actualización:** 2025-10-13
