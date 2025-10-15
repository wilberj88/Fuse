/**
 * Validators Unit Tests
 */

const {
  validateField,
  validateSchema,
  checkTenureDiscrepancy,
  parseTenureToMonths,
  parseIncomeToNumber,
  formatFullAddress,
} = require('../../src/utils/validators');

describe('Validators', () => {
  describe('validateField', () => {
    describe('name validation', () => {
      test('should accept valid full name', () => {
        const result = validateField('name', 'John Doe');
        expect(result.isValid).toBe(true);
        expect(result.normalized).toBe('John Doe');
      });

      test('should accept name with middle name', () => {
        const result = validateField('name', 'John Michael Doe');
        expect(result.isValid).toBe(true);
      });

      test('should reject name with only first name', () => {
        const result = validateField('name', 'John');
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('first and last name');
      });

      test('should reject name with numbers', () => {
        const result = validateField('name', 'John Doe123');
        expect(result.isValid).toBe(false);
      });

      test('should accept name with hyphens and apostrophes', () => {
        const result = validateField('name', "Mary-Jane O'Connor");
        expect(result.isValid).toBe(true);
      });
    });

    describe('date_of_birth validation', () => {
      test('should accept valid date', () => {
        const result = validateField('date_of_birth', '1985-03-15');
        expect(result.isValid).toBe(true);
        expect(result.normalized).toBe('1985-03-15');
      });

      test('should normalize date formats', () => {
        const result = validateField('date_of_birth', '03/15/1985');
        expect(result.isValid).toBe(true);
        expect(result.normalized).toBe('1985-03-15');
      });

      test('should reject date making person under 18', () => {
        const recentDate = new Date();
        recentDate.setFullYear(recentDate.getFullYear() - 10);
        const result = validateField('date_of_birth', recentDate.toISOString());
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('18 and 100');
      });

      test('should reject date making person over 100', () => {
        const result = validateField('date_of_birth', '1900-01-01');
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('18 and 100');
      });
    });

    describe('ssn_last_four validation', () => {
      test('should accept valid SSN last 4', () => {
        const result = validateField('ssn_last_four', '1234');
        expect(result.isValid).toBe(true);
        expect(result.normalized).toBe('1234');
      });

      test('should reject SSN with letters', () => {
        const result = validateField('ssn_last_four', '12ab');
        expect(result.isValid).toBe(false);
      });

      test('should reject SSN with less than 4 digits', () => {
        const result = validateField('ssn_last_four', '123');
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('exactly 4 digits');
      });

      test('should reject SSN with more than 4 digits', () => {
        const result = validateField('ssn_last_four', '12345');
        expect(result.isValid).toBe(false);
      });
    });

    describe('monthly_income validation', () => {
      test('should accept valid income', () => {
        const result = validateField('monthly_income', 5000);
        expect(result.isValid).toBe(true);
        expect(result.normalized).toBe(5000);
      });

      test('should reject income below minimum', () => {
        const result = validateField('monthly_income', 50);
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('too low');
      });

      test('should reject income above maximum', () => {
        const result = validateField('monthly_income', 150000);
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('too high');
      });

      test('should reject negative income', () => {
        const result = validateField('monthly_income', -1000);
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('positive');
      });
    });

    describe('employment_status validation', () => {
      test('should accept employed', () => {
        const result = validateField('employment_status', 'employed');
        expect(result.isValid).toBe(true);
      });

      test('should accept self-employed', () => {
        const result = validateField('employment_status', 'self-employed');
        expect(result.isValid).toBe(true);
      });

      test('should reject invalid status', () => {
        const result = validateField('employment_status', 'unemployed');
        expect(result.isValid).toBe(false);
      });
    });

    describe('email validation', () => {
      test('should accept valid email', () => {
        const result = validateField('email', 'user@example.com');
        expect(result.isValid).toBe(true);
      });

      test('should accept null for optional email', () => {
        const result = validateField('email', null);
        expect(result.isValid).toBe(true);
      });

      test('should reject invalid email format', () => {
        const result = validateField('email', 'not-an-email');
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('email');
      });
    });
  });

  describe('validateSchema', () => {
    test('should validate complete identity schema', () => {
      const data = {
        name: 'John Doe',
        date_of_birth: '1985-03-15',
        ssn_last_four: '1234',
      };

      const result = validateSchema('identity', data);
      expect(result.isValid).toBe(true);
      expect(result.normalized).toHaveProperty('name');
      expect(result.normalized).toHaveProperty('date_of_birth');
      expect(result.normalized).toHaveProperty('ssn_last_four');
    });

    test('should return errors for invalid identity data', () => {
      const data = {
        name: 'John', // Only first name
        date_of_birth: 'invalid-date',
        ssn_last_four: '123', // Too short
      };

      const result = validateSchema('identity', data);
      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveProperty('name');
      expect(result.errors).toHaveProperty('date_of_birth');
      expect(result.errors).toHaveProperty('ssn_last_four');
    });
  });

  describe('checkTenureDiscrepancy', () => {
    test('should detect discrepancy above threshold', () => {
      const result = checkTenureDiscrepancy(40, 20, 15);
      expect(result.hasDiscrepancy).toBe(true);
      expect(result.difference).toBe(20);
    });

    test('should not detect discrepancy within threshold', () => {
      const result = checkTenureDiscrepancy(40, 35, 15);
      expect(result.hasDiscrepancy).toBe(false);
      expect(result.difference).toBe(5);
    });

    test('should detect discrepancy in both directions', () => {
      const result = checkTenureDiscrepancy(20, 40, 15);
      expect(result.hasDiscrepancy).toBe(true);
      expect(result.difference).toBe(20);
    });

    test('should use default threshold of 15', () => {
      const result = checkTenureDiscrepancy(40, 20);
      expect(result.hasDiscrepancy).toBe(true);
    });
  });

  describe('parseTenureToMonths', () => {
    test('should parse years to months', () => {
      expect(parseTenureToMonths('3 years')).toBe(36);
      expect(parseTenureToMonths('5 years')).toBe(60);
    });

    test('should parse months directly', () => {
      expect(parseTenureToMonths('42 months')).toBe(42);
      expect(parseTenureToMonths('18 months')).toBe(18);
    });

    test('should parse decimal years', () => {
      expect(parseTenureToMonths('3.5 years')).toBe(42);
      expect(parseTenureToMonths('2.5 years')).toBe(30);
    });

    test('should parse word numbers', () => {
      expect(parseTenureToMonths('three years')).toBe(36);
      expect(parseTenureToMonths('five months')).toBe(5);
    });

    test('should return null for unparseable input', () => {
      expect(parseTenureToMonths('not a tenure')).toBeNull();
    });
  });

  describe('parseIncomeToNumber', () => {
    test('should parse numeric income', () => {
      expect(parseIncomeToNumber('$6,500')).toBe(6500);
      expect(parseIncomeToNumber('6500')).toBe(6500);
    });

    test('should parse word-based income', () => {
      expect(parseIncomeToNumber('six thousand five hundred')).toBe(6500);
      expect(parseIncomeToNumber('sixty-five hundred')).toBe(6500);
    });

    test('should handle thousands', () => {
      expect(parseIncomeToNumber('7 thousand')).toBe(7000);
    });

    test('should return null for unparseable input', () => {
      expect(parseIncomeToNumber('not a number')).toBeNull();
    });
  });

  describe('formatFullAddress', () => {
    test('should format address with unit number', () => {
      const data = {
        street_address: '123 Main St',
        unit_number: 'Apt 4B',
        city: 'New York',
        state: 'New York',
        zip_code: '10001',
      };

      const result = formatFullAddress(data);
      expect(result).toBe('123 Main St, Apt 4B, New York, New York, 10001');
    });

    test('should format address without unit number', () => {
      const data = {
        street_address: '456 Oak Ave',
        unit_number: null,
        city: 'Los Angeles',
        state: 'California',
        zip_code: '90001',
      };

      const result = formatFullAddress(data);
      expect(result).toBe('456 Oak Ave, Los Angeles, California, 90001');
    });
  });
});
