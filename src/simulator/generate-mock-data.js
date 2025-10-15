#!/usr/bin/env node

/**
 * Mock Data Generator
 * Generates realistic test scenarios using Faker.js
 * No PII is stored - all data is randomly generated
 */

const { faker } = require('@faker-js/faker');
const fs = require('fs').promises;
const path = require('path');

/**
 * Generate a random applicant profile
 * @param {Object} options - Generation options
 * @returns {Object} Applicant profile
 */
function generateApplicant(options = {}) {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const name = `${firstName} ${lastName}`;

  // Date of birth (between 18 and 70 years old)
  const minAge = 18;
  const maxAge = 70;
  const birthDate = faker.date.birthdate({ min: minAge, max: maxAge, mode: 'age' });
  const dateOfBirth = birthDate.toISOString().split('T')[0];

  // SSN last 4 digits
  const ssnLastFour = faker.string.numeric(4);

  // Address
  const streetAddress = faker.location.streetAddress();
  const city = faker.location.city();
  const state = faker.location.state();
  const zipCode = faker.location.zipCode('#####');

  // Unit number (30% chance of having one)
  const hasUnit = Math.random() < 0.3;
  const unitNumber = hasUnit ? `Apt ${faker.string.numeric(1)}${faker.string.alpha({ length: 1, casing: 'upper' })}` : null;

  // Email (70% chance of having one)
  const hasEmail = Math.random() < 0.7;
  const email = hasEmail ? faker.internet.email({ firstName, lastName }).toLowerCase() : null;

  // Monthly income ($2,000 - $15,000)
  const monthlyIncome = faker.number.int({ min: 2000, max: 15000, multipleOf: 100 });

  // Employment status (80% employed, 20% self-employed)
  const employmentStatus = Math.random() < 0.8 ? 'employed' : 'self-employed';

  // Job tenure (1-120 months for employed, null for self-employed)
  let jobTenureMonths = null;
  if (employmentStatus === 'employed') {
    jobTenureMonths = faker.number.int({ min: 1, max: 120 });
  }

  // Apply custom options
  return {
    name: options.name || name,
    date_of_birth: options.dateOfBirth || dateOfBirth,
    ssn_last_four: options.ssnLastFour || ssnLastFour,
    street_address: options.streetAddress || streetAddress,
    unit_number: options.unitNumber !== undefined ? options.unitNumber : unitNumber,
    city: options.city || city,
    state: options.state || state,
    zip_code: options.zipCode || zipCode,
    email: options.email !== undefined ? options.email : email,
    monthly_income: options.monthlyIncome || monthlyIncome,
    employment_status: options.employmentStatus || employmentStatus,
    job_tenure_months: options.jobTenureMonths !== undefined ? options.jobTenureMonths : jobTenureMonths,
  };
}

/**
 * Generate a test scenario
 * @param {string} scenarioType - Type of scenario to generate
 * @returns {Object} Test scenario
 */
function generateScenario(scenarioType) {
  let scenario;

  switch (scenarioType) {
    case 'successful_verification':
      scenario = generateSuccessfulScenario();
      break;

    case 'self_employed_applicant':
      scenario = generateSelfEmployedScenario();
      break;

    case 'identity_verification_failure':
      scenario = generateIdentityFailureScenario();
      break;

    case 'job_tenure_discrepancy':
      scenario = generateTenureDiscrepancyScenario();
      break;

    case 'no_email_provided':
      scenario = generateNoEmailScenario();
      break;

    case 'address_with_unit_clarification':
      scenario = generateUnitClarificationScenario();
      break;

    case 'recent_job_change':
      scenario = generateRecentJobChangeScenario();
      break;

    case 'partial_identity_failure_then_success':
      scenario = generatePartialIdentityFailureScenario();
      break;

    default:
      // Random scenario
      const types = [
        'successful_verification',
        'self_employed_applicant',
        'job_tenure_discrepancy',
      ];
      const randomType = types[Math.floor(Math.random() * types.length)];
      return generateScenario(randomType);
  }

  return scenario;
}

function generateSuccessfulScenario() {
  const applicant = generateApplicant();

  return {
    scenario_name: 'successful_verification',
    description: 'Standard successful verification with all information provided',
    application_data: applicant,
    expected_outcome: 'success',
  };
}

function generateSelfEmployedScenario() {
  const applicant = generateApplicant({
    employmentStatus: 'self-employed',
    jobTenureMonths: null,
  });

  return {
    scenario_name: 'self_employed_applicant',
    description: 'Self-employed applicant with variable income',
    application_data: applicant,
    expected_outcome: 'success',
  };
}

function generateIdentityFailureScenario() {
  const applicant = generateApplicant();

  // User will provide wrong DOB and SSN
  return {
    scenario_name: 'identity_verification_failure',
    description: 'Identity verification fails after 2 attempts',
    application_data: applicant,
    expected_outcome: 'failed',
    notes: 'User provides incorrect date of birth and SSN twice',
  };
}

function generateTenureDiscrepancyScenario() {
  const applicant = generateApplicant({
    jobTenureMonths: 60, // Application shows 60 months (5 years)
  });

  return {
    scenario_name: 'job_tenure_discrepancy',
    description: 'Job tenure stated differs from application by more than 15 months',
    application_data: applicant,
    expected_outcome: 'success',
    notes: 'User states 8 months but application shows 60 months. Discrepancy explained.',
  };
}

function generateNoEmailScenario() {
  const applicant = generateApplicant({
    email: null,
  });

  return {
    scenario_name: 'no_email_provided',
    description: 'Applicant does not have email address',
    application_data: applicant,
    expected_outcome: 'success',
  };
}

function generateUnitClarificationScenario() {
  const applicant = generateApplicant({
    unitNumber: 'Apt 15F',
  });

  return {
    scenario_name: 'address_with_unit_clarification',
    description: 'User initially forgets unit number, provides it when asked',
    application_data: applicant,
    expected_outcome: 'success',
  };
}

function generateRecentJobChangeScenario() {
  const applicant = generateApplicant({
    jobTenureMonths: 6, // Recent job change (6 months)
  });

  return {
    scenario_name: 'recent_job_change',
    description: 'Applicant recently changed jobs (6 months ago)',
    application_data: applicant,
    expected_outcome: 'success',
  };
}

function generatePartialIdentityFailureScenario() {
  const applicant = generateApplicant();

  return {
    scenario_name: 'partial_identity_failure_then_success',
    description: 'User provides wrong DOB on first attempt, correct on second',
    application_data: applicant,
    expected_outcome: 'success',
    notes: 'First attempt fails, second attempt succeeds',
  };
}

/**
 * Generate multiple test scenarios
 * @param {number} count - Number of scenarios to generate
 * @param {Array<string>} types - Types of scenarios to generate
 * @returns {Object} Test scenarios object
 */
function generateTestScenarios(count = 20, types = null) {
  const defaultTypes = [
    'successful_verification',
    'self_employed_applicant',
    'identity_verification_failure',
    'job_tenure_discrepancy',
    'no_email_provided',
    'address_with_unit_clarification',
    'recent_job_change',
    'partial_identity_failure_then_success',
  ];

  const scenarioTypes = types || defaultTypes;
  const scenarios = [];

  for (let i = 0; i < count; i++) {
    const type = scenarioTypes[i % scenarioTypes.length];
    const scenario = generateScenario(type);

    // Add unique ID
    scenario.id = `test_${i + 1}`;

    scenarios.push(scenario);
  }

  return {
    generated_at: new Date().toISOString(),
    total_scenarios: scenarios.length,
    test_scenarios: scenarios,
  };
}

/**
 * Main CLI
 */
async function main() {
  const args = process.argv.slice(2);
  const count = parseInt(args[0], 10) || 20;

  console.log(`\n=== Mock Data Generator ===`);
  console.log(`Generating ${count} test scenarios...\n`);

  const testData = generateTestScenarios(count);

  // Save to file
  const outputPath = path.join(__dirname, '../../generated_test_data.json');
  await fs.writeFile(outputPath, JSON.stringify(testData, null, 2));

  console.log(`✓ Generated ${testData.total_scenarios} scenarios`);
  console.log(`✓ Saved to: ${outputPath}\n`);

  // Show summary
  const scenarioCounts = {};
  testData.test_scenarios.forEach(scenario => {
    scenarioCounts[scenario.scenario_name] = (scenarioCounts[scenario.scenario_name] || 0) + 1;
  });

  console.log('Scenario breakdown:');
  Object.entries(scenarioCounts).forEach(([name, count]) => {
    console.log(`  ${name}: ${count}`);
  });

  console.log('\nUsage:');
  console.log('  npm run simulator:scenario <scenario_id>');
  console.log('  Example: npm run simulator:scenario test_1');
}

// Run if called directly
if (require.main === module) {
  main().catch(error => {
    console.error('Error:', error);
    process.exit(1);
  });
}

module.exports = {
  generateApplicant,
  generateScenario,
  generateTestScenarios,
};
