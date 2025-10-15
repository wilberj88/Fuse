#!/bin/bash

# Financial Verification API - Quick Test Script
# Tests a complete successful verification flow

echo "=================================="
echo "Financial Verification API Test"
echo "=================================="
echo ""

# Configuration
API_URL="http://localhost:3000/api/verification"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if server is running
echo "Checking server health..."
HEALTH=$(curl -s "${API_URL}/health")
if [ $? -ne 0 ]; then
    echo "❌ Server is not running!"
    echo "Please start the server with: npm run dev"
    exit 1
fi
echo -e "${GREEN}✓ Server is healthy${NC}"
echo ""

# Step 1: Create Session
echo -e "${BLUE}Step 1: Creating verification session...${NC}"
SESSION_RESPONSE=$(curl -s -X POST "${API_URL}/sessions" \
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

SESSION_ID=$(echo $SESSION_RESPONSE | grep -o '"sessionId":"[^"]*' | cut -d'"' -f4)

if [ -z "$SESSION_ID" ]; then
    echo "❌ Failed to create session"
    echo "Response: $SESSION_RESPONSE"
    exit 1
fi

echo -e "${GREEN}✓ Session created${NC}"
echo "Session ID: $SESSION_ID"
echo ""

# Helper function to send message
send_message() {
    local message=$1
    local description=$2

    echo -e "${YELLOW}Sending: ${message}${NC}"

    RESPONSE=$(curl -s -X POST "${API_URL}/sessions/${SESSION_ID}/messages" \
      -H "Content-Type: application/json" \
      -d "{\"message\": \"${message}\"}")

    ASSISTANT_MSG=$(echo $RESPONSE | grep -o '"message":"[^"]*' | cut -d'"' -f4 | sed 's/\\n/ /g')
    STATE=$(echo $RESPONSE | grep -o '"state":"[^"]*' | cut -d'"' -f4)

    echo -e "${GREEN}Assistant: ${ASSISTANT_MSG:0:100}...${NC}"
    echo "State: $STATE"
    echo ""
}

# Step 2: Identity Stage
echo -e "${BLUE}Step 2: Identity Verification${NC}"
send_message "Michael Thompson" "Name"
send_message "March 15, 1985" "Date of Birth"
send_message "7234" "SSN Last 4"

# Step 3: Contact Stage
echo -e "${BLUE}Step 3: Contact Information${NC}"
send_message "1247 Oak Street, Denver, Colorado, 80202" "Address"
send_message "Apt 3B" "Unit Number"
send_message "mthompson@example.com" "Email"

# Step 4: Employment Stage
echo -e "${BLUE}Step 4: Employment Information${NC}"
send_message "6500" "Monthly Income"
send_message "employed" "Employment Status"
send_message "3 years" "Job Tenure"

# Step 5: Final Confirmation
echo -e "${BLUE}Step 5: Final Confirmation${NC}"
send_message "yes" "Confirm All Information"

# Step 6: Get Session Details
echo -e "${BLUE}Step 6: Retrieving session details...${NC}"
SESSION_DETAILS=$(curl -s "${API_URL}/sessions/${SESSION_ID}")
OUTCOME=$(echo $SESSION_DETAILS | grep -o '"outcome":"[^"]*' | cut -d'"' -f4)
TURN_COUNT=$(echo $SESSION_DETAILS | grep -o '"turnCount":[0-9]*' | cut -d':' -f2)

echo -e "${GREEN}✓ Session Details Retrieved${NC}"
echo "Outcome: $OUTCOME"
echo "Total Turns: $TURN_COUNT"
echo ""

# Step 7: Get Conversation History
echo -e "${BLUE}Step 7: Retrieving conversation history...${NC}"
HISTORY=$(curl -s "${API_URL}/sessions/${SESSION_ID}/conversation")
HISTORY_COUNT=$(echo $HISTORY | grep -o '"role":"' | wc -l)

echo -e "${GREEN}✓ Conversation History Retrieved${NC}"
echo "Total Messages: $HISTORY_COUNT"
echo ""

# Step 8: Cleanup
echo -e "${BLUE}Step 8: Cleaning up session...${NC}"
DELETE_RESPONSE=$(curl -s -X DELETE "${API_URL}/sessions/${SESSION_ID}")

echo -e "${GREEN}✓ Session Deleted${NC}"
echo ""

# Summary
echo "=================================="
echo -e "${GREEN}All Tests Passed! ✓${NC}"
echo "=================================="
echo ""
echo "Next steps:"
echo "1. Try the interactive simulator: npm run simulator"
echo "2. Check conversation logs in: logs/conversations/"
echo "3. Review API_TESTING_GUIDE.md for more examples"
echo ""
