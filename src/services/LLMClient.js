/**
 * LLMClient Class
 * Handles interaction with LLM APIs (OpenAI, Anthropic) for entity extraction
 * Supports mock mode for testing without real API keys
 */

const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const promptsConfig = require('../config/prompts.config');
const { parseTenureToMonths, parseIncomeToNumber } = require('../utils/validators');

class LLMClient {
  /**
   * @param {Object} config - LLM configuration
   * @param {Object} logger - Logger instance
   */
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.mockMode = config.mockMode || false;

    // Initialize clients based on provider
    if (!this.mockMode) {
      if (config.provider === 'openai' && config.openaiApiKey) {
        this.openai = new OpenAI({
          apiKey: config.openaiApiKey,
        });
        this.model = config.model || 'gpt-4-turbo-preview';
      } else if (config.provider === 'anthropic' && config.anthropicApiKey) {
        this.anthropic = new Anthropic({
          apiKey: config.anthropicApiKey,
        });
        this.model = config.model || 'claude-3-sonnet-20240229';
      } else {
        this.logger.warn('No LLM provider configured, falling back to mock mode');
        this.mockMode = true;
      }
    }

    this.logger.info(`LLMClient initialized: provider=${config.provider}, mockMode=${this.mockMode}`);
  }

  /**
   * Extract entity from user response
   * @param {string} fieldName - Name of the field to extract
   * @param {string} userResponse - User's raw response
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Extraction result with confidence
   */
  async extractEntity(fieldName, userResponse, mode = 'text') {
    if (this.mockMode) {
      return this.mockExtractEntity(fieldName, userResponse, mode);
    }

    try {
      // Get extraction prompt for the field
      const extractionPrompt = this.getExtractionPrompt(fieldName, userResponse);

      // Call LLM
      let response;
      if (this.openai) {
        response = await this.callOpenAI(extractionPrompt);
      } else if (this.anthropic) {
        response = await this.callAnthropic(extractionPrompt);
      } else {
        throw new Error('No LLM client available');
      }

      // Parse response
      const parsed = this.parseExtractionResponse(response, fieldName);

      this.logger.info(`Entity extracted: ${fieldName}`, {
        confidence: parsed.confidence,
        needsConfirmation: parsed.needs_confirmation,
      });

      return parsed;
    } catch (error) {
      this.logger.error(`Error extracting entity ${fieldName}:`, error);
      throw error;
    }
  }

  /**
   * Get extraction prompt for a field
   * @param {string} fieldName - Field name
   * @param {string} userInput - User input
   * @returns {string} Extraction prompt
   */
  getExtractionPrompt(fieldName, userInput) {
    const prompts = promptsConfig.extractionPrompts;

    // Map field names to prompt keys
    const promptMap = {
      name: 'name',
      dob: 'dateOfBirth',
      ssn: 'ssn',
      address: 'address',
      unit_number: 'address', // Use address prompt
      email: 'email',
      monthly_income: 'income',
      employment_status: 'employmentStatus',
      job_tenure: 'tenure',
    };

    const promptKey = promptMap[fieldName];
    const template = prompts[promptKey];

    if (!template) {
      return `Extract ${fieldName} from: "${userInput}"`;
    }

    return template.replace('{user_input}', userInput);
  }

  /**
   * Call OpenAI API
   * @param {string} prompt - Extraction prompt
   * @returns {Promise<string>} LLM response
   */
  async callOpenAI(prompt) {
    const response = await this.openai.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: promptsConfig.systemPrompts.entityExtraction,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.1, // Low temperature for consistent extraction
      max_tokens: 500,
    });

    return response.choices[0].message.content;
  }

  /**
   * Call Anthropic API
   * @param {string} prompt - Extraction prompt
   * @returns {Promise<string>} LLM response
   */
  async callAnthropic(prompt) {
    const response = await this.anthropic.messages.create({
      model: this.model,
      max_tokens: 500,
      temperature: 0.1,
      system: promptsConfig.systemPrompts.entityExtraction,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    return response.content[0].text;
  }

  /**
   * Parse extraction response from LLM
   * @param {string} response - LLM response (should be JSON)
   * @param {string} fieldName - Field name
   * @returns {Object} Parsed extraction result
   */
  parseExtractionResponse(response, fieldName) {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Ensure correct structure
      return {
        extracted: parsed.extracted || {},
        confidence: parsed.confidence || {},
        needs_confirmation: parsed.needs_confirmation || [],
        normalized: parsed.normalized || parsed.extracted,
      };
    } catch (error) {
      this.logger.error('Failed to parse LLM response:', error);
      // Return low-confidence extraction
      return {
        extracted: {},
        confidence: { [fieldName]: 0.3 },
        needs_confirmation: [fieldName],
        normalized: {},
      };
    }
  }

  /**
   * Mock entity extraction for testing
   * @param {string} fieldName - Field name
   * @param {string} userResponse - User response
   * @param {string} mode - 'text' or 'voice'
   * @returns {Promise<Object>} Mock extraction result
   */
  async mockExtractEntity(fieldName, userResponse, mode) {
    this.logger.info(`Mock extraction: ${fieldName} = "${userResponse}"`);

    const response = userResponse.toLowerCase().trim();

    // Mock extraction logic for each field type
    switch (fieldName) {
      case 'name':
        return this.mockExtractName(userResponse);

      case 'dob':
        return this.mockExtractDate(userResponse);

      case 'ssn':
        return this.mockExtractSSN(userResponse);

      case 'address':
        return this.mockExtractAddress(userResponse);

      case 'unit':
        return this.mockExtractUnitNumber(userResponse);

      case 'email':
        return this.mockExtractEmail(userResponse);

      case 'monthly_income':
        return this.mockExtractIncome(userResponse);

      case 'employment_status':
        return this.mockExtractEmploymentStatus(userResponse);

      case 'job_tenure':
        return this.mockExtractTenure(userResponse);

      default:
        return {
          extracted: { [fieldName]: userResponse },
          confidence: { [fieldName]: 0.7 },
          needs_confirmation: [],
        };
    }
  }

  mockExtractName(input) {
    const name = input.trim();
    return {
      extracted: { name },
      confidence: { name: 0.95 },
      needs_confirmation: [],
    };
  }

  mockExtractDate(input) {
    // Robust date parsing with multiple format support
    const normalized = input.trim().toLowerCase();
    
    // Try to parse various date formats
    let parsedDate = null;
    
    // Remove common separators and standardize
    const cleaned = normalized
      .replace(/,/g, '') // Remove commas
      .replace(/\s+/g, ' '); // Normalize spaces
    
    // Try different parsing strategies
    
    // Strategy 1: Month name formats (e.g., "december 21 1988", "dec 21 1988")
    const monthNameMatch = cleaned.match(/^(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?\s+(\d{4}|\d{2})$/i);
    if (monthNameMatch) {
      const monthMap = {
        jan: 0, january: 0,
        feb: 1, february: 1,
        mar: 2, march: 2,
        apr: 3, april: 3,
        may: 4,
        jun: 5, june: 5,
        jul: 6, july: 6,
        aug: 7, august: 7,
        sep: 8, sept: 8, september: 8,
        oct: 9, october: 9,
        nov: 10, november: 10,
        dec: 11, december: 11
      };
      
      const month = monthMap[monthNameMatch[1].toLowerCase()];
      const day = parseInt(monthNameMatch[2], 10);
      let year = parseInt(monthNameMatch[3], 10);
      
      // Handle 2-digit years
      if (year < 100) {
        year = year < 30 ? 2000 + year : 1900 + year;
      }
      
      parsedDate = new Date(year, month, day);
    }
    
    // Strategy 2: Numeric formats with various separators (e.g., "12/21/1988", "12-21-1988")
    if (!parsedDate) {
      const numericMatch = cleaned.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4}|\d{2})$/);
      if (numericMatch) {
        const month = parseInt(numericMatch[1], 10) - 1; // 0-indexed
        const day = parseInt(numericMatch[2], 10);
        let year = parseInt(numericMatch[3], 10);
        
        // Handle 2-digit years
        if (year < 100) {
          year = year < 30 ? 2000 + year : 1900 + year;
        }
        
        parsedDate = new Date(year, month, day);
      }
    }
    
    // Strategy 3: ISO format or standard Date constructor
    if (!parsedDate) {
      const date = new Date(input);
      if (!isNaN(date.getTime())) {
        parsedDate = date;
      }
    }
    
    // Validate the parsed date
    const isValid = parsedDate && !isNaN(parsedDate.getTime());
    
    if (isValid) {
      // Additional validation: check if date is reasonable (18-100 years old)
      const age = (Date.now() - parsedDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      if (age < 18 || age > 120) {
        return {
          extracted: { dob: input },
          confidence: { dob: 0.3 },
          needs_confirmation: ['dob'],
        };
      }
      
      // Return ISO format date
      return {
        extracted: { dob: parsedDate.toISOString().split('T')[0] },
        confidence: { dob: 0.9 },
        needs_confirmation: [],
      };
    }

    return {
      extracted: { dob: input },
      confidence: { dob: 0.4 },
      needs_confirmation: ['dob'],
    };
  }

  mockExtractSSN(input) {
    const digits = input.replace(/\D/g, '');
    const lastFour = digits.slice(-4);

    return {
      extracted: { ssn: lastFour },
      confidence: { ssn: lastFour.length === 4 ? 0.95 : 0.3 },
      needs_confirmation: lastFour.length === 4 ? ['ssn'] : [],
    };
  }

  mockExtractAddress(input) {
    // Simple address parsing (assumes format: street, city, state, zip)
    const parts = input.split(',').map(p => p.trim());

    if (parts.length >= 4) {
      // Store full address as structured object
      const addressObj = {
        street_address: parts[0],
        city: parts[1],
        state: parts[2],
        zip_code: parts[3].replace(/\D/g, '').slice(0, 5),
      };
      
      return {
        extracted: { address: addressObj },
        confidence: { address: 0.85 },
        needs_confirmation: [],
      };
    }

    return {
      extracted: { address: input },
      confidence: { address: 0.5 },
      needs_confirmation: ['address'],
    };
  }

  mockExtractUnitNumber(input) {
    const normalized = input.toLowerCase();

    if (normalized.includes('no') || normalized.includes('none')) {
      return {
        extracted: { unit: null },
        confidence: { unit: 0.9 },
        needs_confirmation: [],
      };
    }

    // Extract unit number (anything after "unit", "apt", "#")
    const unitMatch = input.match(/(?:unit|apt|apartment|#)\s*([a-zA-Z0-9]+)/i);
    if (unitMatch) {
      return {
        extracted: { unit: unitMatch[1] },
        confidence: { unit: 0.9 },
        needs_confirmation: [],
      };
    }

    return {
      extracted: { unit: input.trim() },
      confidence: { unit: 0.7 },
      needs_confirmation: [],
    };
  }

  mockExtractEmail(input) {
    const normalized = input.toLowerCase();

    if (normalized.includes('no email') || normalized.includes("don't have")) {
      return {
        extracted: { email: null },
        confidence: { email: 0.95 },
        needs_confirmation: [],
      };
    }

    const emailMatch = input.match(/[\w.-]+@[\w.-]+\.\w+/);
    if (emailMatch) {
      return {
        extracted: { email: emailMatch[0] },
        confidence: { email: 0.9 },
        needs_confirmation: [],
      };
    }

    return {
      extracted: { email: input },
      confidence: { email: 0.4 },
      needs_confirmation: ['email'],
    };
  }

  mockExtractIncome(input) {
    const income = parseIncomeToNumber(input);

    return {
      extracted: { monthly_income: income },
      confidence: { monthly_income: income ? 0.9 : 0.3 },
      needs_confirmation: income && income > 1000 ? ['monthly_income'] : [],
    };
  }

  mockExtractEmploymentStatus(input) {
    const normalized = input.toLowerCase();

    let status = null;
    if (normalized.includes('self') || normalized.includes('freelance') || normalized.includes('own business')) {
      status = 'self-employed';
    } else if (normalized.includes('employ')) {
      status = 'employed';
    }

    return {
      extracted: { employment_status: status },
      confidence: { employment_status: status ? 0.9 : 0.5 },
      needs_confirmation: [],
    };
  }

  mockExtractTenure(input) {
    const months = parseTenureToMonths(input);

    return {
      extracted: { job_tenure: months },
      confidence: { job_tenure: months ? 0.85 : 0.3 },
      needs_confirmation: [],
    };
  }

  /**
   * Get conversation response using LLM
   * @param {string} context - Conversation context
   * @param {string} userMessage - User message
   * @returns {Promise<string>} LLM response
   */
  async getConversationResponse(context, userMessage) {
    if (this.mockMode) {
      return 'This is a mock response. Please provide more information.';
    }

    try {
      let response;
      if (this.openai) {
        const completion = await this.openai.chat.completions.create({
          model: this.model,
          messages: [
            {
              role: 'system',
              content: promptsConfig.systemPrompts.conversationManagement,
            },
            {
              role: 'user',
              content: `Context: ${context}\n\nUser: ${userMessage}\n\nAssistant:`,
            },
          ],
          temperature: 0.7,
          max_tokens: 200,
        });
        response = completion.choices[0].message.content;
      } else if (this.anthropic) {
        const completion = await this.anthropic.messages.create({
          model: this.model,
          max_tokens: 200,
          temperature: 0.7,
          system: promptsConfig.systemPrompts.conversationManagement,
          messages: [
            {
              role: 'user',
              content: `Context: ${context}\n\nUser: ${userMessage}\n\nAssistant:`,
            },
          ],
        });
        response = completion.content[0].text;
      }

      return response;
    } catch (error) {
      this.logger.error('Error getting conversation response:', error);
      return promptsConfig.errors.technicalError.text;
    }
  }
}

module.exports = LLMClient;
