#!/usr/bin/env node

/**
 * Interactive Conversation Simulator
 * Allows testing verification flows with mock data
 */

const readline = require('readline');
const { v4: uuidv4 } = require('uuid');

// Enable mock mode
process.env.MOCK_LLM_RESPONSES = 'true';
process.env.ENABLE_CONVERSATION_LOGGING = 'true';
process.env.LOG_LEVEL = 'warn';

const LLMClient = require('../services/LLMClient');
const VerificationOrchestrator = require('../services/VerificationOrchestrator');
const ConversationLogger = require('../services/ConversationLogger');
const logger = require('../utils/logger');

// Load test scenarios
const testScenarios = require('../../generated_test_data.json');

/**
 * Interactive Mode
 * User types responses in real-time
 */
async function runInteractive() {
  console.log('\n=== Financial Verification System - Interactive Simulator ===\n');
  console.log('Available test scenarios:');

  testScenarios.test_scenarios.forEach((scenario, index) => {
    console.log(`${index + 1}. ${scenario.scenario_name} - ${scenario.description}`);
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt) => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };

  const scenarioIndex = parseInt(await question('\nSelect scenario number: '), 10) - 1;

  if (scenarioIndex < 0 || scenarioIndex >= testScenarios.test_scenarios.length) {
    console.log('Invalid scenario number');
    rl.close();
    return;
  }

  const scenario = testScenarios.test_scenarios[scenarioIndex];

  console.log(`\n=== Starting: ${scenario.scenario_name} ===`);
  console.log(`Description: ${scenario.description}\n`);

  // Initialize services
  const llmClient = new LLMClient({ mockMode: true }, logger);
  const conversationLogger = new ConversationLogger({ enabled: true }, logger);
  const orchestrator = new VerificationOrchestrator(llmClient, logger, conversationLogger);

  // Create session
  const sessionId = uuidv4();
  const result = orchestrator.createSession(
    sessionId,
    scenario.application_data,
    'text'
  );

  console.log(`\nASSISTANT: ${result.message}\n`);

  // Conversation loop
  let sessionActive = true;

  while (sessionActive) {
    const userInput = await question('YOU: ');

    if (userInput.toLowerCase() === 'quit' || userInput.toLowerCase() === 'exit') {
      console.log('\nExiting simulator...');
      break;
    }

    if (!userInput.trim()) {
      continue;
    }

    const response = await orchestrator.processMessage(sessionId, userInput);

    console.log(`\nASSISTANT: ${response.message}\n`);

    if (response.verificationComplete) {
      console.log('=== Verification Complete ===');
      console.log('Collected Data:', JSON.stringify(response.collectedData, null, 2));
      sessionActive = false;
    } else if (response.verificationFailed) {
      console.log('=== Verification Failed ===');
      console.log('Reason:', response.reason);
      sessionActive = false;
    }

    // Show state transitions
    if (response.stageTransition) {
      console.log(`[State: ${response.previousStage} → ${response.currentStage}]`);
    }
  }

  // Show session summary
  const session = orchestrator.getSession(sessionId);
  if (session) {
    console.log('\n=== Session Summary ===');
    console.log(`Total Turns: ${session.metadata.turnCount}`);
    console.log(`Outcome: ${session.outcome || 'incomplete'}`);
    console.log(`Duration: ${
      new Date(session.metadata.lastActivityAt).getTime() -
      new Date(session.metadata.createdAt).getTime()
    }ms`);
  }

  rl.close();
}

/**
 * Automated Mode
 * Runs all test scenarios with expected responses
 */
async function runAutomated() {
  console.log('\n=== Running Automated Test Scenarios ===\n');

  // Initialize services
  const llmClient = new LLMClient({ mockMode: true }, logger);
  const conversationLogger = new ConversationLogger({ enabled: true }, logger);
  const orchestrator = new VerificationOrchestrator(llmClient, logger, conversationLogger);

  const results = [];

  for (const scenario of testScenarios.test_scenarios) {
    console.log(`\nRunning: ${scenario.scenario_name}...`);

    const sessionId = uuidv4();
    const result = orchestrator.createSession(
      sessionId,
      scenario.application_data,
      'text'
    );

    // Simulate conversation using expected responses
    const responses = scenario.expected_conversation?.user_responses || [];

    for (const userResponse of responses) {
      await orchestrator.processMessage(sessionId, userResponse);
    }

    const session = orchestrator.getSession(sessionId);

    const testResult = {
      scenario: scenario.scenario_name,
      expectedOutcome: scenario.expected_outcome,
      actualOutcome: session.outcome,
      passed: session.outcome === scenario.expected_outcome,
      turns: session.metadata.turnCount,
    };

    results.push(testResult);

    console.log(`  Outcome: ${testResult.actualOutcome} (expected: ${testResult.expectedOutcome})`);
    console.log(`  Status: ${testResult.passed ? '✓ PASSED' : '✗ FAILED'}`);
  }

  // Summary
  console.log('\n=== Test Summary ===');
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  console.log(`${passed}/${total} scenarios passed (${((passed/total)*100).toFixed(1)}%)`);

  // Failed scenarios
  const failed = results.filter(r => !r.passed);
  if (failed.length > 0) {
    console.log('\nFailed scenarios:');
    failed.forEach(f => {
      console.log(`  - ${f.scenario}: expected ${f.expectedOutcome}, got ${f.actualOutcome}`);
    });
  }

  // Generate quality report
  console.log('\n=== Conversation Quality Report ===');
  const qualityReport = await conversationLogger.generateQualityReport();
  console.log(JSON.stringify(qualityReport, null, 2));
}

/**
 * Single Scenario Mode
 * Run a specific scenario by name
 */
async function runScenario(scenarioName) {
  const scenario = testScenarios.test_scenarios.find(
    s => s.scenario_name.toLowerCase() === scenarioName.toLowerCase()
  );

  if (!scenario) {
    console.log(`Scenario not found: ${scenarioName}`);
    console.log('\nAvailable scenarios:');
    testScenarios.test_scenarios.forEach(s => {
      console.log(`  - ${s.scenario_name}`);
    });
    return;
  }

  console.log(`\n=== Running: ${scenario.scenario_name} ===`);
  console.log(`Description: ${scenario.description}\n`);

  // Initialize services
  const llmClient = new LLMClient({ mockMode: true }, logger);
  const conversationLogger = new ConversationLogger({ enabled: true }, logger);
  const orchestrator = new VerificationOrchestrator(llmClient, logger, conversationLogger);

  const sessionId = uuidv4();
  const result = orchestrator.createSession(
    sessionId,
    scenario.application_data,
    'text'
  );

  console.log(`ASSISTANT: ${result.message}\n`);

  // Simulate conversation
  const responses = scenario.expected_conversation?.user_responses || [];

  for (const userResponse of responses) {
    console.log(`USER: ${userResponse}`);

    const response = await orchestrator.processMessage(sessionId, userResponse);

    console.log(`ASSISTANT: ${response.message}\n`);

    if (response.verificationComplete || response.verificationFailed) {
      break;
    }
  }

  // Show result
  const session = orchestrator.getSession(sessionId);
  console.log('=== Result ===');
  console.log(`Outcome: ${session.outcome}`);
  console.log(`Expected: ${scenario.expected_outcome}`);
  console.log(`Status: ${session.outcome === scenario.expected_outcome ? '✓ PASSED' : '✗ FAILED'}`);
  console.log(`Total Turns: ${session.metadata.turnCount}`);
}

/**
 * Main Entry Point
 */
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'interactive';

  try {
    switch (command) {
      case 'interactive':
        await runInteractive();
        break;

      case 'automated':
        await runAutomated();
        break;

      case 'scenario':
        if (!args[1]) {
          console.log('Usage: npm run simulator:scenario <scenario_name>');
          console.log('\nAvailable scenarios:');
          testScenarios.test_scenarios.forEach(s => {
            console.log(`  - ${s.scenario_name}`);
          });
        } else {
          await runScenario(args[1]);
        }
        break;

      default:
        console.log('Unknown command:', command);
        console.log('\nAvailable commands:');
        console.log('  interactive - Interactive mode (default)');
        console.log('  automated   - Run all scenarios automatically');
        console.log('  scenario    - Run a specific scenario');
        break;
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { runInteractive, runAutomated, runScenario };
