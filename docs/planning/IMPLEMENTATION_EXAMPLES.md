# Ejemplos de Implementación - Componentes Clave

Este documento contiene ejemplos de código para los componentes principales del sistema de verificación.

---

## 1. State Machine / Verification Orchestrator

```javascript
// src/services/orchestrator/verification-orchestrator.js

const EventEmitter = require('events');
const IdentityStage = require('../stages/identity-stage');
const ContactStage = require('../stages/contact-stage');
const EmploymentStage = require('../stages/employment-stage');
const logger = require('../../utils/logger');

class VerificationOrchestrator extends EventEmitter {
  constructor(sessionId, applicantData) {
    super();
    this.sessionId = sessionId;
    this.applicantData = applicantData;
    this.currentState = 'INITIAL';
    this.collectedData = {};
    this.conversationHistory = [];

    // Initialize stages
    this.stages = {
      identity: new IdentityStage(applicantData),
      contact: new ContactStage(applicantData),
      employment: new EmploymentStage(applicantData)
    };

    this.stateTransitions = {
      'INITIAL': 'STAGE_1_IDENTITY',
      'STAGE_1_IDENTITY': 'STAGE_2_CONTACT',
      'STAGE_2_CONTACT': 'STAGE_3_EMPLOYMENT',
      'STAGE_3_EMPLOYMENT': 'COMPLETED'
    };
  }

  async start() {
    logger.info(`Starting verification for session ${this.sessionId}`);
    this.currentState = 'STAGE_1_IDENTITY';
    this.emit('stateChanged', this.currentState);

    return await this.getCurrentQuestion();
  }

  async processUserResponse(userMessage) {
    this.conversationHistory.push({
      role: 'user',
      message: userMessage,
      timestamp: new Date(),
      state: this.currentState
    });

    try {
      const result = await this.processCurrentStage(userMessage);

      this.conversationHistory.push({
        role: 'assistant',
        message: result.response,
        timestamp: new Date(),
        state: this.currentState
      });

      return result;
    } catch (error) {
      logger.error(`Error processing response: ${error.message}`);
      throw error;
    }
  }

  async processCurrentStage(userMessage) {
    const stage = this.getCurrentStage();

    if (!stage) {
      throw new Error(`Invalid state: ${this.currentState}`);
    }

    const stageResult = await stage.processResponse(userMessage);

    // Handle stage completion
    if (stageResult.completed) {
      // Save collected data from this stage
      this.collectedData = { ...this.collectedData, ...stageResult.data };

      // Check if we can advance to next stage
      if (this.canAdvanceToNextStage()) {
        await this.advanceToNextStage();

        return {
          response: stageResult.response,
          nextQuestion: await this.getCurrentQuestion(),
          completed: false,
          failed: false,
          currentStage: this.currentState
        };
      } else {
        // All stages completed
        return await this.completeVerification();
      }
    }

    // Handle stage failure
    if (stageResult.failed) {
      return await this.failVerification(stageResult.reason);
    }

    // Stage in progress
    return {
      response: stageResult.response,
      completed: false,
      failed: false,
      currentStage: this.currentState
    };
  }

  getCurrentStage() {
    switch (this.currentState) {
      case 'STAGE_1_IDENTITY':
        return this.stages.identity;
      case 'STAGE_2_CONTACT':
        return this.stages.contact;
      case 'STAGE_3_EMPLOYMENT':
        return this.stages.employment;
      default:
        return null;
    }
  }

  async getCurrentQuestion() {
    const stage = this.getCurrentStage();
    return stage ? await stage.getNextQuestion() : null;
  }

  canAdvanceToNextStage() {
    return this.stateTransitions[this.currentState] !== 'COMPLETED';
  }

  async advanceToNextStage() {
    const nextState = this.stateTransitions[this.currentState];
    logger.info(`Advancing from ${this.currentState} to ${nextState}`);
    this.currentState = nextState;
    this.emit('stateChanged', this.currentState);
  }

  async completeVerification() {
    this.currentState = 'COMPLETED';
    this.emit('completed', this.collectedData);

    logger.info(`Verification completed for session ${this.sessionId}`);

    return {
      response: this.buildFinalConfirmation(),
      completed: true,
      failed: false,
      data: this.collectedData,
      currentStage: 'COMPLETED'
    };
  }

  async failVerification(reason) {
    this.currentState = 'FAILED';
    this.emit('failed', reason);

    logger.warn(`Verification failed for session ${this.sessionId}: ${reason}`);

    return {
      response: this.getFailureMessage(reason),
      completed: false,
      failed: true,
      reason: reason,
      currentStage: 'FAILED'
    };
  }

  buildFinalConfirmation() {
    return `Permítame resumir la información que hemos recopilado hoy:

Nombre: ${this.collectedData.name}
Fecha de nacimiento: ${this.collectedData.date_of_birth}
Dirección: ${this.formatAddress(this.collectedData.mailing_address)}
${this.collectedData.email ? `Email: ${this.collectedData.email}` : ''}
Ingreso mensual: $${this.collectedData.monthly_income}
${this.collectedData.job_tenure_months ? `Antigüedad en empleo: ${this.collectedData.job_tenure_months} meses` : 'Estado: Autónomo'}

¿Es correcta toda esta información?`;
  }

  formatAddress(address) {
    let formatted = `${address.street}`;
    if (address.unit) formatted += `, ${address.unit}`;
    formatted += `, ${address.city}, ${address.state} ${address.zip_code}`;
    return formatted;
  }

  getFailureMessage(reason) {
    const templates = require('../../config/stages.config').responseTemplates;

    switch (reason) {
      case 'identity_verification_failed':
        return templates.identityFailure;
      default:
        return 'Lo siento, no podemos completar la verificación en este momento. Por favor, contacte a nuestro equipo de soporte.';
    }
  }

  getState() {
    return {
      sessionId: this.sessionId,
      currentState: this.currentState,
      collectedData: this.collectedData,
      conversationHistory: this.conversationHistory
    };
  }
}

module.exports = VerificationOrchestrator;
```

---

## 2. Identity Stage (Etapa 1)

```javascript
// src/services/stages/identity-stage.js

const BaseStage = require('./base-stage');
const LLMClient = require('../llm/llm-client');
const { validateDateOfBirth, validateSSN, validateName } = require('../validation/validators');
const logger = require('../../utils/logger');

class IdentityStage extends BaseStage {
  constructor(applicantData) {
    super('identity_verification');
    this.applicantData = applicantData;
    this.maxAttempts = 2;
    this.currentAttempt = 0;
    this.llmClient = new LLMClient();

    this.questions = [
      { id: 'name', asked: false, collected: false },
      { id: 'date_of_birth', asked: false, collected: false },
      { id: 'ssn_last_four', asked: false, collected: false }
    ];

    this.collectedData = {};
  }

  async getNextQuestion() {
    // Find first question not yet asked
    const nextQuestion = this.questions.find(q => !q.asked);

    if (!nextQuestion) {
      // All questions asked, validate
      return await this.validateIdentity();
    }

    const prompts = {
      name: '¿Cuál es su nombre completo?',
      date_of_birth: '¿Cuál es su fecha de nacimiento? Por favor, proporcione el mes, día y año.',
      ssn_last_four: 'Para verificar su identidad, ¿podría proporcionar los últimos cuatro dígitos de su número de seguro social?'
    };

    nextQuestion.asked = true;
    this.currentQuestionId = nextQuestion.id;

    return prompts[nextQuestion.id];
  }

  async processResponse(userMessage) {
    logger.info(`Processing identity stage response for question: ${this.currentQuestionId}`);

    try {
      // Extract data using LLM
      const extractedData = await this.llmClient.extractEntity(
        this.currentQuestionId,
        userMessage,
        this.getStageName()
      );

      // Validate extracted data
      const validation = this.validateField(this.currentQuestionId, extractedData);

      if (!validation.valid) {
        return {
          response: validation.message,
          completed: false,
          failed: false
        };
      }

      // Store collected data
      this.collectedData[this.currentQuestionId] = extractedData;
      const question = this.questions.find(q => q.id === this.currentQuestionId);
      question.collected = true;

      // Check if all data is collected
      const allCollected = this.questions.every(q => q.collected);

      if (allCollected) {
        return await this.validateIdentity();
      }

      // Get next question
      const nextQuestion = await this.getNextQuestion();
      return {
        response: `Gracias. ${nextQuestion}`,
        completed: false,
        failed: false
      };

    } catch (error) {
      logger.error(`Error processing identity response: ${error.message}`);
      return {
        response: 'Disculpe, no pude entender su respuesta. ¿Podría repetirla?',
        completed: false,
        failed: false
      };
    }
  }

  validateField(fieldId, value) {
    switch (fieldId) {
      case 'name':
        return validateName(value);

      case 'date_of_birth':
        return validateDateOfBirth(value);

      case 'ssn_last_four':
        return validateSSN(value);

      default:
        return { valid: false, message: 'Campo desconocido' };
    }
  }

  async validateIdentity() {
    const isValid = this.verifyAgainstApplication();

    if (isValid) {
      logger.info('Identity verification successful');
      return {
        response: 'Gracias, hemos verificado su identidad exitosamente.',
        completed: true,
        failed: false,
        data: this.collectedData
      };
    } else {
      this.currentAttempt++;

      if (this.currentAttempt >= this.maxAttempts) {
        logger.warn('Identity verification failed - max attempts reached');
        return {
          response: 'Entiendo que esto puede ser frustrante. Sin embargo, los últimos cuatro dígitos de su número de Seguro Social y su fecha de nacimiento son necesarios para proceder con la verificación. Como no podemos verificar esta información hoy, necesitaré concluir nuestra llamada. Gracias por su tiempo, y no dude en volver a llamar cuando tenga esta información disponible.',
          completed: false,
          failed: true,
          reason: 'identity_verification_failed'
        };
      } else {
        logger.info(`Identity verification failed - attempt ${this.currentAttempt}/${this.maxAttempts}`);
        // Reset for retry
        this.resetQuestionsForRetry();
        return {
          response: 'Los datos proporcionados no coinciden con nuestros registros. Por favor, verifique la información e intentemos nuevamente. ¿Cuál es su nombre completo?',
          completed: false,
          failed: false
        };
      }
    }
  }

  verifyAgainstApplication() {
    // Compare collected data with application data
    const nameMatch = this.collectedData.name.toLowerCase().trim() ===
                      this.applicantData.name.toLowerCase().trim();

    const dobMatch = this.collectedData.date_of_birth ===
                     this.applicantData.date_of_birth;

    const ssnMatch = this.collectedData.ssn_last_four ===
                     this.applicantData.ssn_last_four;

    return nameMatch && dobMatch && ssnMatch;
  }

  resetQuestionsForRetry() {
    this.questions.forEach(q => {
      q.asked = false;
      q.collected = false;
    });
    this.collectedData = {};
    this.currentQuestionId = null;
  }

  getProgress() {
    const collected = this.questions.filter(q => q.collected).length;
    return {
      total: this.questions.length,
      completed: collected,
      percentage: (collected / this.questions.length) * 100
    };
  }
}

module.exports = IdentityStage;
```

---

## 3. LLM Client (Entity Extraction)

```javascript
// src/services/llm/llm-client.js

const { OpenAI } = require('openai');
const logger = require('../../utils/logger');

class LLMClient {
  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    this.model = process.env.LLM_MODEL || 'gpt-4-turbo-preview';
  }

  async extractEntity(fieldId, userResponse, stage) {
    const systemPrompt = this.buildSystemPrompt(stage);
    const userPrompt = this.buildExtractionPrompt(fieldId, userResponse);

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(completion.choices[0].message.content);
      logger.info(`Extracted entity for ${fieldId}:`, result);

      return result.value;
    } catch (error) {
      logger.error(`LLM extraction error: ${error.message}`);
      throw error;
    }
  }

  buildSystemPrompt(stage) {
    return `Eres un asistente de verificación para una compañía de servicios financieros.
Tu trabajo es extraer información específica de las respuestas del usuario.

Reglas:
1. Extrae SOLO la información solicitada
2. Normaliza los datos al formato estándar
3. Si la información no está clara, marca como "unclear"
4. Nunca inventes información
5. Para fechas, usa formato YYYY-MM-DD
6. Para números de SSN, extrae solo los 4 dígitos

Etapa actual: ${stage}

Responde SIEMPRE en formato JSON con esta estructura:
{
  "value": "valor extraído o null",
  "confidence": 0.0-1.0,
  "needs_clarification": true/false
}`;
  }

  buildExtractionPrompt(fieldId, userResponse) {
    const prompts = {
      name: `Extrae el nombre completo de la siguiente respuesta: "${userResponse}"`,

      date_of_birth: `Extrae la fecha de nacimiento y conviértela a formato YYYY-MM-DD de la siguiente respuesta: "${userResponse}".
Ejemplos:
- "15 de marzo del 85" -> "1985-03-15"
- "June 22, 1990" -> "1990-06-22"
- "08/08/82" -> "1982-08-08"`,

      ssn_last_four: `Extrae los últimos 4 dígitos del número de seguro social de la siguiente respuesta: "${userResponse}".
Ejemplos:
- "siete dos tres cuatro" -> "7234"
- "1537" -> "1537"
- "Mi SSN termina en 5639" -> "5639"`,

      monthly_income: `Extrae el ingreso mensual como número de la siguiente respuesta: "${userResponse}".
Ejemplos:
- "Gano como seis mil quinientos al mes" -> 6500
- "$4,900 per month" -> 4900
- "My monthly income is around 7200" -> 7200`,

      job_tenure_months: `Extrae la antigüedad en el empleo en MESES de la siguiente respuesta: "${userResponse}".
Ejemplos:
- "Llevo 3 años y medio" -> 42
- "6 months" -> 6
- "He trabajado ahí desde hace 8 años" -> 96`
    };

    return prompts[fieldId] || `Extrae el valor de ${fieldId} de: "${userResponse}"`;
  }

  async generateConversationalResponse(context, userMessage) {
    const systemPrompt = `Eres un asistente de verificación profesional y cortés.
Genera respuestas naturales y conversacionales pero mantén un tono profesional.
Nunca uses emojis. Sé conciso pero amable.`;

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Contexto: ${JSON.stringify(context)}\n\nMensaje del usuario: ${userMessage}\n\nGenera una respuesta apropiada.` }
        ],
        temperature: 0.7,
        max_tokens: 150
      });

      return completion.choices[0].message.content;
    } catch (error) {
      logger.error(`LLM response generation error: ${error.message}`);
      throw error;
    }
  }
}

module.exports = LLMClient;
```

---

## 4. Validators

```javascript
// src/services/validation/validators.js

const { z } = require('zod');

/**
 * Validates full name
 */
function validateName(name) {
  const schema = z.string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(100, 'El nombre es demasiado largo')
    .regex(/^[a-zA-Z\s\-']+$/, 'El nombre contiene caracteres inválidos');

  try {
    schema.parse(name);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione un nombre completo válido.'
    };
  }
}

/**
 * Validates date of birth (format: YYYY-MM-DD)
 */
function validateDateOfBirth(dob) {
  const schema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

  try {
    schema.parse(dob);

    const date = new Date(dob);
    const now = new Date();
    const age = now.getFullYear() - date.getFullYear();

    if (age < 18) {
      return {
        valid: false,
        message: 'Debe ser mayor de 18 años para aplicar.'
      };
    }

    if (age > 120) {
      return {
        valid: false,
        message: 'Por favor, verifique la fecha de nacimiento proporcionada.'
      };
    }

    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione una fecha de nacimiento válida en formato mes, día y año.'
    };
  }
}

/**
 * Validates last 4 digits of SSN
 */
function validateSSN(ssn) {
  const schema = z.string().regex(/^\d{4}$/, 'Deben ser exactamente 4 dígitos');

  try {
    schema.parse(ssn);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione los últimos 4 dígitos de su número de seguro social.'
    };
  }
}

/**
 * Validates US address
 */
function validateAddress(address) {
  const schema = z.object({
    street: z.string().min(5),
    unit: z.string().nullable(),
    city: z.string().min(2),
    state: z.string().min(2),
    zip_code: z.string().regex(/^\d{5}(-\d{4})?$/)
  });

  try {
    schema.parse(address);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione una dirección completa y válida.'
    };
  }
}

/**
 * Validates email
 */
function validateEmail(email) {
  if (email === null || email === '') {
    return { valid: true, optional: true }; // Email is optional
  }

  const schema = z.string().email();

  try {
    schema.parse(email);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione una dirección de email válida.'
    };
  }
}

/**
 * Validates monthly income
 */
function validateMonthlyIncome(income) {
  const schema = z.number().positive().min(0);

  try {
    schema.parse(Number(income));
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione un ingreso mensual válido.'
    };
  }
}

/**
 * Validates job tenure
 */
function validateJobTenure(months, applicationMonths, threshold = 15) {
  if (months === null) {
    return { valid: true, needsClarification: false }; // Self-employed
  }

  const schema = z.number().int().min(0);

  try {
    schema.parse(Number(months));

    // Check for discrepancy
    if (applicationMonths && Math.abs(months - applicationMonths) > threshold) {
      return {
        valid: true,
        needsClarification: true,
        message: `Veo en su solicitud que ha estado empleado durante ${applicationMonths} meses. ¿Puede ayudarme a entender la diferencia entre lo que me está diciendo ahora - ${months} meses - y lo que aparece en la solicitud?`
      };
    }

    return { valid: true, needsClarification: false };
  } catch (error) {
    return {
      valid: false,
      message: 'Por favor, proporcione una antigüedad válida en meses.'
    };
  }
}

module.exports = {
  validateName,
  validateDateOfBirth,
  validateSSN,
  validateAddress,
  validateEmail,
  validateMonthlyIncome,
  validateJobTenure
};
```

---

## 5. E2E Test Example (usando mock_test_data.json)

```javascript
// tests/e2e/scenarios.test.js

const VerificationOrchestrator = require('../../src/services/orchestrator/verification-orchestrator');
const testData = require('../fixtures/mock_test_data.json');
const { mockLLMClient } = require('../helpers/mock-llm');

describe('Verification System E2E - Test Scenarios', () => {

  beforeAll(() => {
    // Mock LLM client for testing
    mockLLMClient();
  });

  testData.test_scenarios.forEach(scenario => {
    describe(`Scenario: ${scenario.scenario_name}`, () => {
      let orchestrator;

      beforeEach(() => {
        orchestrator = new VerificationOrchestrator(
          `test-session-${Date.now()}`,
          scenario.applicant_data
        );
      });

      test(scenario.description, async () => {
        const flowStages = [];
        let result;

        // Start verification
        await orchestrator.start();
        flowStages.push('identity_verification');

        // STAGE 1: Identity Verification
        if (scenario.applicant_data.first_attempt) {
          // Handle partial failure scenario
          result = await orchestrator.processUserResponse(
            buildIdentityResponse(scenario.applicant_data.first_attempt)
          );

          if (!result.failed) {
            result = await orchestrator.processUserResponse(
              buildIdentityResponse(scenario.applicant_data)
            );
          }
        } else if (scenario.scenario_name === 'identity_verification_failure') {
          // Handle identity failure scenario
          result = await orchestrator.processUserResponse(
            buildIdentityResponse({
              name: scenario.applicant_data.name,
              date_of_birth: scenario.applicant_data.provided_date_of_birth,
              ssn_last_four: scenario.applicant_data.provided_ssn_last_four
            })
          );

          // Second attempt (also failing)
          if (!result.failed) {
            result = await orchestrator.processUserResponse(
              buildIdentityResponse({
                name: scenario.applicant_data.name,
                date_of_birth: scenario.applicant_data.provided_date_of_birth,
                ssn_last_four: scenario.applicant_data.provided_ssn_last_four
              })
            );
          }

          expect(result.failed).toBe(true);
          expect(result.reason).toBe('identity_verification_failed');
          expect(flowStages).toEqual(scenario.expected_flow);
          return; // End test for failure scenario
        } else {
          // Normal identity verification
          result = await orchestrator.processUserResponse(
            scenario.applicant_data.name
          );

          result = await orchestrator.processUserResponse(
            scenario.applicant_data.date_of_birth
          );

          result = await orchestrator.processUserResponse(
            scenario.applicant_data.ssn_last_four
          );
        }

        // STAGE 2: Contact Information
        if (!result.failed && scenario.expected_flow.includes('contact_information')) {
          flowStages.push('contact_information');

          if (scenario.applicant_data.initial_address) {
            // Address with unit clarification scenario
            result = await orchestrator.processUserResponse(
              scenario.applicant_data.initial_address
            );

            // System asks for unit
            result = await orchestrator.processUserResponse(
              scenario.applicant_data.complete_address.unit
            );
          } else {
            result = await orchestrator.processUserResponse(
              formatAddress(scenario.applicant_data.mailing_address)
            );
          }

          // Email
          result = await orchestrator.processUserResponse(
            scenario.applicant_data.email || 'No tengo email'
          );
        }

        // STAGE 3: Employment Verification
        if (!result.failed && scenario.expected_flow.includes('employment_verification')) {
          flowStages.push('employment_verification');

          result = await orchestrator.processUserResponse(
            `${scenario.applicant_data.monthly_income}`
          );

          if (scenario.applicant_data.employment_status === 'self_employed') {
            result = await orchestrator.processUserResponse('Soy autónomo');
          } else {
            result = await orchestrator.processUserResponse(
              `Llevo ${scenario.applicant_data.job_tenure_months} meses en mi trabajo`
            );

            // Handle job tenure discrepancy
            if (scenario.scenario_name === 'job_tenure_discrepancy') {
              expect(result.response).toContain('diferencia');
              result = await orchestrator.processUserResponse(
                'Cambié de puesto internamente pero es la misma empresa'
              );
            }
          }
        }

        // FINAL: Confirmation
        if (!result.failed && scenario.expected_flow.includes('final_confirmation')) {
          flowStages.push('final_confirmation');

          // Confirm data
          result = await orchestrator.processUserResponse('Sí, todo es correcto');
        }

        // Assertions
        expect(flowStages).toEqual(scenario.expected_flow);
        expect(result.completed).toBe(scenario.expected_outcome === 'success' || scenario.expected_outcome === 'success_with_clarification');
        expect(result.failed).toBe(scenario.expected_outcome === 'failure');

        if (scenario.expected_outcome === 'success') {
          expect(result.data.name).toBe(scenario.applicant_data.name);
          expect(result.data.date_of_birth).toBe(scenario.applicant_data.date_of_birth);
        }
      });
    });
  });
});

// Helper functions
function buildIdentityResponse(data) {
  return `Mi nombre es ${data.name}, nací el ${data.date_of_birth} y mi SSN termina en ${data.ssn_last_four}`;
}

function formatAddress(address) {
  let formatted = address.street;
  if (address.unit) formatted += `, ${address.unit}`;
  formatted += `, ${address.city}, ${address.state}, ${address.zip_code}`;
  return formatted;
}
```

---

## 6. Mock LLM Helper para Testing

```javascript
// tests/helpers/mock-llm.js

const LLMClient = require('../../src/services/llm/llm-client');

function mockLLMClient() {
  jest.spyOn(LLMClient.prototype, 'extractEntity').mockImplementation(
    async (fieldId, userResponse) => {
      // Simple pattern matching for testing
      switch (fieldId) {
        case 'name':
          return extractName(userResponse);

        case 'date_of_birth':
          return extractDateOfBirth(userResponse);

        case 'ssn_last_four':
          return extractSSN(userResponse);

        case 'monthly_income':
          return extractIncome(userResponse);

        case 'job_tenure_months':
          return extractJobTenure(userResponse);

        default:
          return null;
      }
    }
  );
}

function extractName(text) {
  const match = text.match(/nombre es ([A-Za-z\s]+)/i);
  return match ? match[1].trim() : text.trim();
}

function extractDateOfBirth(text) {
  // Match YYYY-MM-DD format
  const match = text.match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function extractSSN(text) {
  const match = text.match(/(\d{4})/);
  return match ? match[1] : null;
}

function extractIncome(text) {
  const match = text.match(/(\d+)/);
  return match ? parseInt(match[1]) : null;
}

function extractJobTenure(text) {
  if (text.toLowerCase().includes('autónomo') || text.toLowerCase().includes('self')) {
    return null;
  }
  const match = text.match(/(\d+)\s*(meses|months)/i);
  return match ? parseInt(match[1]) : null;
}

module.exports = { mockLLMClient };
```

---

## 7. Base Stage Class

```javascript
// src/services/stages/base-stage.js

class BaseStage {
  constructor(stageName) {
    this.stageName = stageName;
  }

  getStageName() {
    return this.stageName;
  }

  async getNextQuestion() {
    throw new Error('getNextQuestion must be implemented by subclass');
  }

  async processResponse(userMessage) {
    throw new Error('processResponse must be implemented by subclass');
  }

  async validate() {
    throw new Error('validate must be implemented by subclass');
  }

  getProgress() {
    return {
      total: 0,
      completed: 0,
      percentage: 0
    };
  }
}

module.exports = BaseStage;
```

---

## 8. Express API Controller Example

```javascript
// src/api/controllers/chat.controller.js

const VerificationOrchestrator = require('../../services/orchestrator/verification-orchestrator');
const logger = require('../../utils/logger');

// Store active sessions (in production, use Redis)
const activeSessions = new Map();

async function startVerification(req, res) {
  try {
    const { applicant_id } = req.body;

    // In production, fetch applicant data from database
    const applicantData = await fetchApplicantData(applicant_id);

    const sessionId = generateSessionId();
    const orchestrator = new VerificationOrchestrator(sessionId, applicantData);

    // Store session
    activeSessions.set(sessionId, orchestrator);

    // Start verification
    const initialQuestion = await orchestrator.start();

    logger.info(`Started verification session: ${sessionId}`);

    res.status(200).json({
      success: true,
      sessionId,
      currentStage: orchestrator.currentState,
      question: initialQuestion
    });

  } catch (error) {
    logger.error(`Error starting verification: ${error.message}`);
    res.status(500).json({
      success: false,
      error: 'Failed to start verification'
    });
  }
}

async function sendMessage(req, res) {
  try {
    const { sessionId, message } = req.body;

    if (!sessionId || !message) {
      return res.status(400).json({
        success: false,
        error: 'sessionId and message are required'
      });
    }

    const orchestrator = activeSessions.get(sessionId);

    if (!orchestrator) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    const result = await orchestrator.processUserResponse(message);

    // If completed or failed, clean up session
    if (result.completed || result.failed) {
      activeSessions.delete(sessionId);
    }

    res.status(200).json({
      success: true,
      ...result
    });

  } catch (error) {
    logger.error(`Error processing message: ${error.message}`);
    res.status(500).json({
      success: false,
      error: 'Failed to process message'
    });
  }
}

async function getSessionStatus(req, res) {
  try {
    const { sessionId } = req.params;

    const orchestrator = activeSessions.get(sessionId);

    if (!orchestrator) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    const state = orchestrator.getState();

    res.status(200).json({
      success: true,
      ...state
    });

  } catch (error) {
    logger.error(`Error getting session status: ${error.message}`);
    res.status(500).json({
      success: false,
      error: 'Failed to get session status'
    });
  }
}

function generateSessionId() {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

async function fetchApplicantData(applicantId) {
  // Mock implementation - in production, query database
  return {
    name: 'John Doe',
    date_of_birth: '1985-01-01',
    ssn_last_four: '1234',
    application_job_tenure: 36
  };
}

module.exports = {
  startVerification,
  sendMessage,
  getSessionStatus
};
```

---

## Notas de Implementación

1. **LLM Client**: El ejemplo usa OpenAI, pero puede cambiarse fácilmente a Claude u otro LLM modificando la clase LLMClient.

2. **Testing**: Los tests usan mocks del LLM para evitar costos de API y asegurar determinismo.

3. **State Management**: En producción, las sesiones deben almacenarse en Redis para persistencia y escalabilidad.

4. **Error Handling**: Todos los componentes deben implementar manejo robusto de errores y logging.

5. **Voice Integration**: Para voz, agregar capas de STT/TTS que llamen a los mismos métodos del orchestrator.
