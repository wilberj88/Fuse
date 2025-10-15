/**
 * Validators Module
 * Uses Zod for schema validation with detailed error messages
 */

const { z } = require('zod');

/**
 * Name Validation
 * - Must contain at least first and last name
 * - 2-100 characters
 * - Only letters, spaces, hyphens, apostrophes
 * - No numbers or special characters
 */
const nameSchema = z
  .string()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be less than 100 characters')
  .regex(
    /^[a-zA-Z\s'-]+$/,
    'Name can only contain letters, spaces, hyphens, and apostrophes'
  )
  .refine(
    (name) => {
      const parts = name.trim().split(/\s+/);
      return parts.length >= 2;
    },
    { message: 'Please provide both first and last name' }
  );

/**
 * Date of Birth Validation
 * - Must be valid date
 * - Age between 18 and 100 years
 * - ISO format (YYYY-MM-DD) or parseable date string
 */
const dateOfBirthSchema = z
  .string()
  .refine(
    (dateStr) => {
      const date = new Date(dateStr);
      return !isNaN(date.getTime());
    },
    { message: 'Invalid date format' }
  )
  .refine(
    (dateStr) => {
      const date = new Date(dateStr);
      const age = (Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      return age >= 18 && age <= 100;
    },
    { message: 'Age must be between 18 and 100 years' }
  )
  .transform((dateStr) => {
    // Normalize to ISO format
    const date = new Date(dateStr);
    return date.toISOString().split('T')[0];
  });

/**
 * SSN Last Four Digits Validation
 * - Exactly 4 digits
 * - No letters or special characters
 */
const ssnLastFourSchema = z
  .string()
  .length(4, 'SSN last four must be exactly 4 digits')
  .regex(/^\d{4}$/, 'SSN last four must contain only digits');

/**
 * Street Address Validation
 * - Must contain street number and name
 * - 5-200 characters
 */
const streetAddressSchema = z
  .string()
  .min(5, 'Street address is too short')
  .max(200, 'Street address is too long')
  .refine(
    (addr) => {
      // Must contain at least a number and some letters
      return /\d/.test(addr) && /[a-zA-Z]/.test(addr);
    },
    { message: 'Street address must include a street number and name' }
  );

/**
 * City Validation
 * - 2-50 characters
 * - Only letters, spaces, hyphens, apostrophes
 */
const citySchema = z
  .string()
  .min(2, 'City name is too short')
  .max(50, 'City name is too long')
  .regex(
    /^[a-zA-Z\s'-]+$/,
    'City name can only contain letters, spaces, hyphens, and apostrophes'
  );

/**
 * State Validation
 * - Full state name or 2-letter abbreviation
 */
const usStates = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
  'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
  'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia',
  'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'
];

const stateAbbreviations = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

const stateSchema = z
  .string()
  .refine(
    (state) => {
      const normalized = state.trim();
      return (
        usStates.includes(normalized) ||
        stateAbbreviations.includes(normalized.toUpperCase())
      );
    },
    { message: 'Invalid US state' }
  )
  .transform((state) => {
    // Convert abbreviation to full name
    const normalized = state.trim();
    const upperNormalized = normalized.toUpperCase();
    const abbrevIndex = stateAbbreviations.indexOf(upperNormalized);

    if (abbrevIndex !== -1) {
      return usStates[abbrevIndex];
    }

    return normalized;
  });

/**
 * ZIP Code Validation
 * - 5 digits or 5+4 format (12345 or 12345-6789)
 */
const zipCodeSchema = z
  .string()
  .regex(
    /^\d{5}(-\d{4})?$/,
    'ZIP code must be 5 digits or 5+4 format (e.g., 12345 or 12345-6789)'
  )
  .transform((zip) => {
    // Normalize to 5-digit format
    return zip.split('-')[0];
  });

/**
 * Unit Number Validation (Optional)
 * - Can be letters, numbers, or combination
 * - 1-20 characters
 */
const unitNumberSchema = z
  .string()
  .min(1, 'Unit number is too short')
  .max(20, 'Unit number is too long')
  .optional()
  .nullable();

/**
 * Email Validation (Optional)
 * - Standard email format
 */
const emailSchema = z
  .string()
  .email('Invalid email format')
  .optional()
  .nullable();

/**
 * Monthly Income Validation
 * - Positive number
 * - Reasonable range: $100 to $100,000
 */
const monthlyIncomeSchema = z
  .number()
  .positive('Monthly income must be positive')
  .min(100, 'Monthly income seems too low (minimum $100)')
  .max(100000, 'Monthly income seems too high (maximum $100,000)')
  .int('Monthly income must be a whole number');

/**
 * Employment Status Validation
 * - Must be 'employed' or 'self-employed'
 */
const employmentStatusSchema = z.enum(['employed', 'self-employed'], {
  errorMap: () => ({ message: 'Employment status must be either "employed" or "self-employed"' }),
});

/**
 * Job Tenure Validation (in months)
 * - Positive integer
 * - Reasonable range: 0 to 600 months (50 years)
 */
const jobTenureSchema = z
  .number()
  .int('Job tenure must be a whole number of months')
  .min(0, 'Job tenure cannot be negative')
  .max(600, 'Job tenure seems unrealistic (maximum 50 years)');

/**
 * Complete Address Schema
 * Combines all address components
 */
const fullAddressSchema = z.object({
  street_address: streetAddressSchema,
  unit_number: unitNumberSchema,
  city: citySchema,
  state: stateSchema,
  zip_code: zipCodeSchema,
});

/**
 * Identity Verification Schema
 * All fields required for identity gate
 */
const identitySchema = z.object({
  name: nameSchema,
  date_of_birth: dateOfBirthSchema,
  ssn_last_four: ssnLastFourSchema,
});

/**
 * Contact Information Schema
 */
const contactSchema = z.object({
  street_address: streetAddressSchema,
  unit_number: unitNumberSchema,
  city: citySchema,
  state: stateSchema,
  zip_code: zipCodeSchema,
  email: emailSchema,
});

/**
 * Employment Information Schema
 */
const employmentSchema = z.object({
  monthly_income: monthlyIncomeSchema,
  employment_status: employmentStatusSchema,
  job_tenure_months: jobTenureSchema.optional(), // Optional for self-employed
});

/**
 * Complete Verification Schema
 * All fields for complete verification
 */
const completeVerificationSchema = z.object({
  // Identity
  name: nameSchema,
  date_of_birth: dateOfBirthSchema,
  ssn_last_four: ssnLastFourSchema,

  // Contact
  street_address: streetAddressSchema,
  unit_number: unitNumberSchema,
  city: citySchema,
  state: stateSchema,
  zip_code: zipCodeSchema,
  email: emailSchema,

  // Employment
  monthly_income: monthlyIncomeSchema,
  employment_status: employmentStatusSchema,
  job_tenure_months: jobTenureSchema.optional(),
});

/**
 * Helper function to validate a single field
 * @param {string} fieldName - Name of the field to validate
 * @param {any} value - Value to validate
 * @returns {Object} { isValid: boolean, error?: string, normalized?: any }
 */
function validateField(fieldName, value) {
  const schemas = {
    name: nameSchema,
    date_of_birth: dateOfBirthSchema,
    ssn_last_four: ssnLastFourSchema,
    street_address: streetAddressSchema,
    unit_number: unitNumberSchema,
    city: citySchema,
    state: stateSchema,
    zip_code: zipCodeSchema,
    email: emailSchema,
    monthly_income: monthlyIncomeSchema,
    employment_status: employmentStatusSchema,
    job_tenure_months: jobTenureSchema,
  };

  const schema = schemas[fieldName];
  if (!schema) {
    return {
      isValid: false,
      error: `Unknown field: ${fieldName}`,
    };
  }

  try {
    const normalized = schema.parse(value);
    return {
      isValid: true,
      normalized,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        isValid: false,
        error: error.errors[0].message,
      };
    }
    return {
      isValid: false,
      error: 'Validation failed',
    };
  }
}

/**
 * Helper function to validate an object against a schema
 * @param {string} schemaName - Name of schema to use
 * @param {Object} data - Data to validate
 * @returns {Object} { isValid: boolean, errors?: Object, normalized?: Object }
 */
function validateSchema(schemaName, data) {
  const schemas = {
    identity: identitySchema,
    contact: contactSchema,
    employment: employmentSchema,
    fullAddress: fullAddressSchema,
    complete: completeVerificationSchema,
  };

  const schema = schemas[schemaName];
  if (!schema) {
    return {
      isValid: false,
      errors: { _schema: `Unknown schema: ${schemaName}` },
    };
  }

  try {
    const normalized = schema.parse(data);
    return {
      isValid: true,
      normalized,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = {};
      error.errors.forEach((err) => {
        const path = err.path.join('.');
        errors[path] = err.message;
      });
      return {
        isValid: false,
        errors,
      };
    }
    return {
      isValid: false,
      errors: { _unknown: 'Validation failed' },
    };
  }
}

/**
 * Helper function to check if tenure discrepancy exceeds threshold
 * @param {number} statedTenure - Tenure stated by user (in months)
 * @param {number} applicationTenure - Tenure from application (in months)
 * @param {number} threshold - Threshold in months (default: 15)
 * @returns {Object} { hasDiscrepancy: boolean, difference: number }
 */
function checkTenureDiscrepancy(statedTenure, applicationTenure, threshold = 15) {
  const difference = Math.abs(statedTenure - applicationTenure);
  return {
    hasDiscrepancy: difference > threshold,
    difference,
    statedTenure,
    applicationTenure,
  };
}

/**
 * Helper function to format full address
 * @param {Object} addressData - Address components
 * @returns {string} Formatted address string
 */
function formatFullAddress(addressData) {
  const {
    street_address,
    unit_number,
    city,
    state,
    zip_code,
  } = addressData;

  let address = street_address;

  if (unit_number) {
    address += `, ${unit_number}`;
  }

  address += `, ${city}, ${state}, ${zip_code}`;

  return address;
}

/**
 * Helper function to parse tenure string to months
 * Handles: "3 years", "42 months", "3.5 years", "three years"
 * @param {string} tenureStr - Tenure string from user
 * @returns {number|null} Tenure in months or null if unparseable
 */
function parseTenureToMonths(tenureStr) {
  const str = tenureStr.toLowerCase().trim();

  // Number words to digits
  const wordToNumber = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
    'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
    'eleven': 11, 'twelve': 12, 'fifteen': 15, 'twenty': 20,
    'thirty': 30, 'forty': 40, 'fifty': 50,
  };

  // Replace word numbers
  let processed = str;
  Object.entries(wordToNumber).forEach(([word, num]) => {
    processed = processed.replace(new RegExp(`\\b${word}\\b`, 'g'), num.toString());
  });

  // Extract number
  const numberMatch = processed.match(/[\d.]+/);
  if (!numberMatch) return null;

  const number = parseFloat(numberMatch[0]);

  // Check for years or months
  if (processed.includes('year')) {
    return Math.round(number * 12);
  } else if (processed.includes('month')) {
    return Math.round(number);
  }

  // Default to months if no unit specified
  return Math.round(number);
}

/**
 * Helper function to parse income string to number
 * Handles: "$6,500", "6500", "six thousand five hundred", "sixty-five hundred"
 * @param {string} incomeStr - Income string from user
 * @returns {number|null} Income as integer or null if unparseable
 */
function parseIncomeToNumber(incomeStr) {
  const str = incomeStr.toLowerCase().trim();

  // Remove currency symbols and commas
  let processed = str.replace(/[$,]/g, '');

  // Number words to digits
  const wordToNumber = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
    'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
    'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
    'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19,
    'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60,
    'seventy': 70, 'eighty': 80, 'ninety': 90,
  };

  // Replace word numbers
  Object.entries(wordToNumber).forEach(([word, num]) => {
    processed = processed.replace(new RegExp(`\\b${word}\\b`, 'g'), num.toString());
  });

  // Handle compound numbers like "60-5" or "60 5" → "65" (only with space/hyphen separator)
  processed = processed.replace(/(\d0)[\s-]+(\d)(?!\d)/g, (match, tens, ones) => {
    return (parseInt(tens) + parseInt(ones)).toString();
  });

  // Handle "thousand" and "hundred"
  const thousandMatch = processed.match(/([\d.]+)\s*thousand/);
  const hundredMatch = processed.match(/([\d.]+)\s*hundred/);

  if (thousandMatch && hundredMatch) {
    // e.g., "six thousand five hundred" → "6 thousand 5 hundred"
    const thousands = parseFloat(thousandMatch[1]);
    const hundreds = parseFloat(hundredMatch[1]);
    return Math.round((thousands * 1000) + (hundreds * 100));
  } else if (thousandMatch) {
    // e.g., "six thousand" → "6 thousand"
    return Math.round(parseFloat(thousandMatch[1]) * 1000);
  } else if (hundredMatch) {
    // e.g., "sixty-five hundred" → "65 hundred"
    return Math.round(parseFloat(hundredMatch[1]) * 100);
  }

  // Try direct number extraction
  const numberMatch = processed.match(/[\d.]+/);
  if (numberMatch) {
    return Math.round(parseFloat(numberMatch[0]));
  }

  return null;
}

module.exports = {
  // Schemas
  nameSchema,
  dateOfBirthSchema,
  ssnLastFourSchema,
  streetAddressSchema,
  citySchema,
  stateSchema,
  zipCodeSchema,
  unitNumberSchema,
  emailSchema,
  monthlyIncomeSchema,
  employmentStatusSchema,
  jobTenureSchema,
  fullAddressSchema,
  identitySchema,
  contactSchema,
  employmentSchema,
  completeVerificationSchema,

  // Validation functions
  validateField,
  validateSchema,

  // Helper functions
  checkTenureDiscrepancy,
  formatFullAddress,
  parseTenureToMonths,
  parseIncomeToNumber,

  // Constants
  usStates,
  stateAbbreviations,
};
