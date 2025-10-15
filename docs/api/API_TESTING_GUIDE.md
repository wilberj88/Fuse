# API Testing Guide

Complete guide to testing the Financial Verification System API endpoints.

## Table of Contents
1. [Quick Start](#quick-start)
2. [API Endpoints](#api-endpoints)
3. [Complete Example Flow](#complete-example-flow)
4. [Testing Tools](#testing-tools)
5. [Common Scenarios](#common-scenarios)

---

## Quick Start

### Start the Server

```bash
# Terminal 1: Start the server
npm run dev
```

The server will run on `http://localhost:3000`

### Health Check

```bash
curl http://localhost:3000/api/verification/health
```

Expected response:
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2025-10-14T..."
}
```

---

## API Endpoints

### 1. Create Verification Session

**POST** `/api/verification/sessions`

Creates a new verification session with applicant data.

**Request:**
```bash
curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "Michael Thompson",
      "date_of_birth": "1985-03-15",
      "ssn_last_four": "7234",
      "job_tenure_months": 36
    },
    "mode": "text"
  }'
```

**Response:**
```json
{
  "success": true,
  "sessionId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "message": "Hello, thank you for calling. I'll be helping you complete your verification today. This should only take a few minutes. To get started, please tell me your full legal name.",
  "state": "STAGE_1_IDENTITY"
}
```

**Save the sessionId** - you'll need it for subsequent requests!

---

### 2. Send User Message

**POST** `/api/verification/sessions/:sessionId/messages`

Send a user response to progress through verification.

**Example: Answer identity questions**

```bash
# Replace SESSION_ID with your actual session ID from step 1
export SESSION_ID="a1b2c3d4-e5f6-7890-abcd-ef1234567890"

# Question 1: Name
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "Michael Thompson"}'
```

**Response:**
```json
{
  "success": true,
  "message": "Thank you. What is your date of birth?",
  "state": "STAGE_1_IDENTITY"
}
```

```bash
# Question 2: Date of Birth
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "March 15, 1985"}'
```

```bash
# Question 3: SSN Last 4
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "7234"}'
```

**Response (Identity Verified):**
```json
{
  "success": true,
  "message": "Thank you, your identity has been verified successfully. Now let's confirm your mailing address. What's your current street address?",
  "state": "STAGE_2_CONTACT",
  "stageTransition": true,
  "previousStage": "identity",
  "currentStage": "contact"
}
```

---

### 3. Get Session Details

**GET** `/api/verification/sessions/:sessionId`

Get current session status and metadata.

**Request:**
```bash
curl http://localhost:3000/api/verification/sessions/$SESSION_ID
```

**Response:**
```json
{
  "success": true,
  "session": {
    "sessionId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "state": "STAGE_2_CONTACT",
    "currentStage": "contact",
    "metadata": {
      "createdAt": "2025-10-14T10:30:00.000Z",
      "lastActivityAt": "2025-10-14T10:32:15.000Z",
      "turnCount": 6
    },
    "outcome": null
  }
}
```

---

### 4. Get Conversation History

**GET** `/api/verification/sessions/:sessionId/conversation`

Get full conversation history.

**Request:**
```bash
curl http://localhost:3000/api/verification/sessions/$SESSION_ID/conversation
```

**Response:**
```json
{
  "success": true,
  "conversationHistory": [
    {
      "role": "assistant",
      "message": "Hello, thank you for calling...",
      "timestamp": "2025-10-14T10:30:00.000Z"
    },
    {
      "role": "user",
      "message": "Michael Thompson",
      "timestamp": "2025-10-14T10:30:15.000Z"
    },
    {
      "role": "assistant",
      "message": "Thank you. What is your date of birth?",
      "timestamp": "2025-10-14T10:30:16.000Z"
    }
  ],
  "metadata": {
    "createdAt": "2025-10-14T10:30:00.000Z",
    "lastActivityAt": "2025-10-14T10:32:15.000Z",
    "turnCount": 6
  }
}
```

---

### 5. Delete Session

**DELETE** `/api/verification/sessions/:sessionId`

Delete a session when done.

**Request:**
```bash
curl -X DELETE http://localhost:3000/api/verification/sessions/$SESSION_ID
```

**Response:**
```json
{
  "success": true,
  "message": "Session deleted"
}
```

---

## Complete Example Flow

Here's a complete successful verification flow:

```bash
#!/bin/bash

# 1. Create session
echo "Creating session..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "Michael Thompson",
      "date_of_birth": "1985-03-15",
      "ssn_last_four": "7234",
      "street_address": "1247 Oak Street",
      "unit_number": "Apt 3B",
      "city": "Denver",
      "state": "Colorado",
      "zip_code": "80202",
      "email": "mthompson@example.com",
      "monthly_income": 6500,
      "employment_status": "employed",
      "job_tenure_months": 36
    },
    "mode": "text"
  }')

SESSION_ID=$(echo $RESPONSE | grep -o '"sessionId":"[^"]*' | cut -d'"' -f4)
echo "Session ID: $SESSION_ID"
echo ""

# 2. Identity Stage
echo "Stage 1: Identity Verification"
echo "Sending name..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "Michael Thompson"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending DOB..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "March 15, 1985"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending SSN..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "7234"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

# 3. Contact Stage
echo "Stage 2: Contact Information"
echo "Sending address..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "1247 Oak Street, Denver, Colorado, 80202"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending unit number..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "Apt 3B"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending email..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "mthompson@example.com"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

# 4. Employment Stage
echo "Stage 3: Employment Information"
echo "Sending income..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "6500"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending employment status..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "employed"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Sending tenure..."
curl -s -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{"message": "3 years"}' | grep -o '"message":"[^"]*' | cut -d'"' -f4
echo ""

echo "Verification complete!"
```

Save this as `test-api.sh` and run:
```bash
chmod +x test-api.sh
./test-api.sh
```

---

## Testing Tools

### Option 1: curl (Command Line)

Most examples above use curl. Easy to script and automate.

### Option 2: Postman

Import this collection:

```json
{
  "info": {
    "name": "Financial Verification API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Create Session",
      "request": {
        "method": "POST",
        "header": [{"key": "Content-Type", "value": "application/json"}],
        "body": {
          "mode": "raw",
          "raw": "{\n  \"applicationData\": {\n    \"name\": \"Michael Thompson\",\n    \"date_of_birth\": \"1985-03-15\",\n    \"ssn_last_four\": \"7234\",\n    \"job_tenure_months\": 36\n  },\n  \"mode\": \"text\"\n}"
        },
        "url": {
          "raw": "http://localhost:3000/api/verification/sessions",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "verification", "sessions"]
        }
      }
    },
    {
      "name": "Send Message",
      "request": {
        "method": "POST",
        "header": [{"key": "Content-Type", "value": "application/json"}],
        "body": {
          "mode": "raw",
          "raw": "{\n  \"message\": \"Michael Thompson\"\n}"
        },
        "url": {
          "raw": "http://localhost:3000/api/verification/sessions/{{sessionId}}/messages",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "verification", "sessions", "{{sessionId}}", "messages"]
        }
      }
    }
  ]
}
```

### Option 3: Interactive Simulator (Recommended!)

The easiest way to test:

```bash
npm run simulator
```

This provides:
- Pre-configured test scenarios
- Interactive typing
- State visualization
- No need to manage session IDs

### Option 4: JavaScript/Node.js

```javascript
const axios = require('axios');

async function testVerification() {
  const baseURL = 'http://localhost:3000/api/verification';

  // Create session
  const sessionResponse = await axios.post(`${baseURL}/sessions`, {
    applicationData: {
      name: "Michael Thompson",
      date_of_birth: "1985-03-15",
      ssn_last_four: "7234",
      job_tenure_months: 36
    },
    mode: "text"
  });

  const sessionId = sessionResponse.data.sessionId;
  console.log('Session created:', sessionId);

  // Send messages
  const messages = [
    "Michael Thompson",
    "March 15, 1985",
    "7234"
  ];

  for (const message of messages) {
    const response = await axios.post(
      `${baseURL}/sessions/${sessionId}/messages`,
      { message }
    );
    console.log('Response:', response.data.message);
  }
}

testVerification();
```

---

## Common Scenarios

### Scenario 1: Successful Verification

```bash
# All information matches application data
# No discrepancies, no retries needed

curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "John Doe",
      "date_of_birth": "1990-01-15",
      "ssn_last_four": "1234",
      "job_tenure_months": 24
    }
  }'

# Then send: "John Doe" → "January 15, 1990" → "1234" → ...
```

---

### Scenario 2: Identity Verification Failure

```bash
# Wrong SSN will cause identity failure after 2 attempts

# Create session with correct data
curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "Jane Smith",
      "date_of_birth": "1988-05-20",
      "ssn_last_four": "5678"
    }
  }'

# Attempt 1: Send WRONG SSN
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "Jane Smith"}'
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "May 20, 1988"}'
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "9999"}'  # WRONG!

# Response: "The information you provided doesn't match our records. Let's try again."

# Attempt 2: Send WRONG SSN again
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "Jane Smith"}'
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "May 20, 1988"}'
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "8888"}'  # WRONG AGAIN!

# Response: "I understand this can be frustrating..."
# State: FAILED
```

---

### Scenario 3: Tenure Discrepancy

```bash
# Application shows 60 months, user states 8 months (>15 month difference)

curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "Bob Wilson",
      "date_of_birth": "1975-11-30",
      "ssn_last_four": "9156",
      "job_tenure_months": 60
    }
  }'

# After completing identity and contact stages...

# Send employment info
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "8500"}'  # Income

curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "employed"}'  # Status

curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "8 months"}'  # DISCREPANCY!

# Response: "I show on your application that you've been employed for 60 months.
# Can you help me understand the difference between what you're telling me now -
# 8 months - and what's shown on the application?"

# User explains
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "I changed positions within the same company 8 months ago"}'

# Verification continues...
```

---

### Scenario 4: Optional Fields

```bash
# No email, no unit number

curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "Dorothy Wilson",
      "date_of_birth": "1955-04-12",
      "ssn_last_four": "2847",
      "email": null,
      "unit_number": null
    }
  }'

# When asked for unit number:
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "no"}'

# Response: "Okay, no unit number."

# When asked for email:
curl -X POST http://localhost:3000/api/verification/sessions/$SESSION_ID/messages \
  -d '{"message": "I don\'t have email"}'

# Response: "That's perfectly fine. We don't require an email address."
```

---

## Error Handling

### Invalid Session ID

```bash
curl -X POST http://localhost:3000/api/verification/sessions/invalid-id/messages \
  -d '{"message": "test"}'
```

Response:
```json
{
  "success": false,
  "errors": [
    {
      "msg": "Invalid session ID",
      "param": "sessionId"
    }
  ]
}
```

### Missing Required Fields

```bash
curl -X POST http://localhost:3000/api/verification/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "applicationData": {
      "name": "John Doe"
    }
  }'
```

Response:
```json
{
  "success": false,
  "errors": [
    {
      "msg": "Date of birth is required",
      "param": "applicationData.date_of_birth"
    },
    {
      "msg": "SSN last 4 digits required",
      "param": "applicationData.ssn_last_four"
    }
  ]
}
```

---

## Debugging Tips

### 1. Check Server Logs

The server outputs detailed logs. Watch them while testing:

```bash
npm run dev
```

### 2. Enable Mock Mode

For testing without LLM API keys:

```bash
# In .env file
MOCK_LLM_RESPONSES=true
```

### 3. Get Full Session State

```bash
curl http://localhost:3000/api/verification/sessions/$SESSION_ID
```

This shows current stage, turn count, and metadata.

### 4. Review Conversation History

```bash
curl http://localhost:3000/api/verification/sessions/$SESSION_ID/conversation
```

See all messages exchanged.

### 5. Use Conversation Logs

Check `logs/conversations/` for detailed session logs with quality metrics.

---

## Next Steps

1. **Try the Interactive Simulator** (easiest):
   ```bash
   npm run simulator
   ```

2. **Use the bash script** above for automated testing

3. **Import Postman collection** for manual API exploration

4. **Write integration tests** using the examples as templates

---

## Support

For issues:
- Check server logs
- Verify `.env` configuration
- Review `QUICKSTART.md` for setup
- Check `README.md` for API documentation

**Happy Testing!** 🚀
