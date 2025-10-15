/**
 * API Test Script
 * Node.js version - easy to run on any platform
 *
 * Usage: node test-api.js
 */

const http = require('http');

const API_URL = 'http://localhost:3000/api/verification';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
};

/**
 * Make HTTP request
 */
function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(body);
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

/**
 * Log with color
 */
function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Main test flow
 */
async function runTests() {
  console.log('==================================');
  console.log('Financial Verification API Test');
  console.log('==================================\n');

  try {
    // Check server health
    log('Checking server health...', 'blue');
    const health = await makeRequest('GET', '/health');
    if (!health.success) {
      throw new Error('Server health check failed');
    }
    log('✓ Server is healthy\n', 'green');

    // Step 1: Create Session
    log('Step 1: Creating verification session...', 'blue');
    const sessionData = {
      applicationData: {
        name: "Michael Thompson",
        date_of_birth: "1985-03-15",
        ssn_last_four: "7234",
        street_address: "1247 Oak Street",
        unit_number: "Apt 3B",
        city: "Denver",
        state: "Colorado",
        zip_code: "80202",
        email: "mthompson@example.com",
        monthly_income: 6500,
        employment_status: "employed",
        job_tenure_months: 36
      },
      mode: "text"
    };

    const sessionResponse = await makeRequest('POST', '/sessions', sessionData);
    const sessionId = sessionResponse.sessionId;

    if (!sessionId) {
      throw new Error('Failed to create session');
    }

    log('✓ Session created', 'green');
    log(`Session ID: ${sessionId}\n`);

    // Helper function to send message
    async function sendMessage(message, description) {
      log(`Sending: ${description}`, 'yellow');
      const response = await makeRequest('POST', `/sessions/${sessionId}/messages`, { message });

      const shortMsg = response.message.substring(0, 100);
      log(`Assistant: ${shortMsg}...`, 'green');
      log(`State: ${response.state}\n`);

      return response;
    }

    // Step 2: Identity Stage
    log('Step 2: Identity Verification', 'blue');
    await sendMessage("Michael Thompson", "Name");
    await sendMessage("March 15, 1985", "Date of Birth");
    await sendMessage("7234", "SSN Last 4");

    // Step 3: Contact Stage
    log('Step 3: Contact Information', 'blue');
    await sendMessage("1247 Oak Street, Denver, Colorado, 80202", "Address");
    await sendMessage("Apt 3B", "Unit Number");
    await sendMessage("mthompson@example.com", "Email");

    // Step 4: Employment Stage
    log('Step 4: Employment Information', 'blue');
    await sendMessage("6500", "Monthly Income");
    await sendMessage("employed", "Employment Status");
    await sendMessage("3 years", "Job Tenure");

    // Step 5: Final Confirmation
    log('Step 5: Final Confirmation', 'blue');
    const finalResponse = await sendMessage("yes", "Confirm All Information");

    // Step 6: Get Session Details
    log('Step 6: Retrieving session details...', 'blue');
    const sessionDetails = await makeRequest('GET', `/sessions/${sessionId}`);

    log('✓ Session Details Retrieved', 'green');
    log(`Outcome: ${sessionDetails.session.outcome}`);
    log(`Total Turns: ${sessionDetails.session.metadata.turnCount}\n`);

    // Step 7: Get Conversation History
    log('Step 7: Retrieving conversation history...', 'blue');
    const history = await makeRequest('GET', `/sessions/${sessionId}/conversation`);

    log('✓ Conversation History Retrieved', 'green');
    log(`Total Messages: ${history.conversationHistory.length}\n`);

    // Display some conversation
    log('Last 3 messages:', 'blue');
    const lastThree = history.conversationHistory.slice(-3);
    lastThree.forEach((msg, i) => {
      const role = msg.role === 'user' ? 'YOU' : 'ASSISTANT';
      const msgText = msg.message.substring(0, 80);
      log(`${i + 1}. ${role}: ${msgText}...`);
    });
    console.log();

    // Step 8: Cleanup
    log('Step 8: Cleaning up session...', 'blue');
    await makeRequest('DELETE', `/sessions/${sessionId}`);
    log('✓ Session Deleted\n', 'green');

    // Summary
    console.log('==================================');
    log('All Tests Passed! ✓', 'green');
    console.log('==================================\n');

    console.log('Next steps:');
    console.log('1. Try the interactive simulator: npm run simulator');
    console.log('2. Check conversation logs in: logs/conversations/');
    console.log('3. Review API_TESTING_GUIDE.md for more examples\n');

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, 'red');

    if (error.code === 'ECONNREFUSED') {
      log('\nServer is not running!', 'red');
      log('Please start the server with: npm run dev', 'yellow');
    }

    process.exit(1);
  }
}

// Run tests
runTests();
