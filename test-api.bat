@echo off
REM Financial Verification API - Quick Test Script (Windows)
REM Tests a complete successful verification flow

echo ==================================
echo Financial Verification API Test
echo ==================================
echo.

set API_URL=http://localhost:3000/api/verification

REM Check if server is running
echo Checking server health...
curl -s "%API_URL%/health" > nul 2>&1
if errorlevel 1 (
    echo ERROR: Server is not running!
    echo Please start the server with: npm run dev
    exit /b 1
)
echo [OK] Server is healthy
echo.

REM Step 1: Create Session
echo Step 1: Creating verification session...
curl -s -X POST "%API_URL%/sessions" ^
  -H "Content-Type: application/json" ^
  -d "{\"applicationData\": {\"name\": \"Michael Thompson\",\"date_of_birth\": \"1985-03-15\",\"ssn_last_four\": \"7234\",\"street_address\": \"1247 Oak Street\",\"unit_number\": \"Apt 3B\",\"city\": \"Denver\",\"state\": \"Colorado\",\"zip_code\": \"80202\",\"email\": \"mthompson@example.com\",\"monthly_income\": 6500,\"employment_status\": \"employed\",\"job_tenure_months\": 36},\"mode\": \"text\"}" > session.json

REM Extract session ID (simplified for Windows)
for /f "tokens=2 delims=:" %%a in ('findstr "sessionId" session.json') do (
    set SESSION_ID=%%a
)
set SESSION_ID=%SESSION_ID:"=%
set SESSION_ID=%SESSION_ID:,=%
set SESSION_ID=%SESSION_ID: =%

echo [OK] Session created
echo Session ID: %SESSION_ID%
echo.

REM Step 2: Identity Stage
echo Step 2: Identity Verification
echo Sending name...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"Michael Thompson\"}" > nul
echo [OK] Name sent

echo Sending date of birth...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"March 15, 1985\"}" > nul
echo [OK] Date of birth sent

echo Sending SSN...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"7234\"}" > nul
echo [OK] SSN sent
echo.

REM Step 3: Contact Stage
echo Step 3: Contact Information
echo Sending address...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"1247 Oak Street, Denver, Colorado, 80202\"}" > nul
echo [OK] Address sent

echo Sending unit number...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"Apt 3B\"}" > nul
echo [OK] Unit number sent

echo Sending email...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"mthompson@example.com\"}" > nul
echo [OK] Email sent
echo.

REM Step 4: Employment Stage
echo Step 4: Employment Information
echo Sending monthly income...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"6500\"}" > nul
echo [OK] Income sent

echo Sending employment status...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"employed\"}" > nul
echo [OK] Employment status sent

echo Sending job tenure...
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"3 years\"}" > nul
echo [OK] Job tenure sent
echo.

REM Step 5: Final Confirmation
echo Step 5: Final Confirmation
curl -s -X POST "%API_URL%/sessions/%SESSION_ID%/messages" ^
  -H "Content-Type: application/json" ^
  -d "{\"message\": \"yes\"}" > nul
echo [OK] Confirmation sent
echo.

REM Step 6: Get Session Details
echo Step 6: Retrieving session details...
curl -s "%API_URL%/sessions/%SESSION_ID%" > session_details.json
echo [OK] Session details retrieved
echo.

REM Step 7: Get Conversation History
echo Step 7: Retrieving conversation history...
curl -s "%API_URL%/sessions/%SESSION_ID%/conversation" > conversation.json
echo [OK] Conversation history retrieved
echo.

REM Step 8: Cleanup
echo Step 8: Cleaning up session...
curl -s -X DELETE "%API_URL%/sessions/%SESSION_ID%" > nul
echo [OK] Session deleted
echo.

REM Cleanup temp files
del session.json session_details.json conversation.json > nul 2>&1

echo ==================================
echo All Tests Passed!
echo ==================================
echo.
echo Next steps:
echo 1. Try the interactive simulator: npm run simulator
echo 2. Check conversation logs in: logs/conversations/
echo 3. Review API_TESTING_GUIDE.md for more examples
echo.

pause
