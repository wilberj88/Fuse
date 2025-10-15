/**
 * Prompts Configuration
 * Voice-optimized prompts with timing, pauses, and pronunciation guidance
 */

module.exports = {
  // System prompts for LLM
  systemPrompts: {
    entityExtraction: `You are an AI assistant helping with financial verification. Your role is to:
1. Extract specific information from user responses
2. Validate the extracted information against expected formats
3. Provide confidence scores for each extraction
4. Handle ambiguous or unclear responses by asking for clarification

IMPORTANT RULES:
- Extract only the requested information
- Return confidence scores (0.0 to 1.0) for each extraction
- If confidence is below 0.8, mark as needs_confirmation
- Handle natural language variations (e.g., "March 15th 1985" = "03/15/1985")
- For voice: expect digit-by-digit SSN (e.g., "seven two three four" = "7234")
- Never make up information - if unsure, request clarification

RESPONSE FORMAT:
{
  "extracted": {
    "field_name": "extracted_value"
  },
  "confidence": {
    "field_name": 0.95
  },
  "needs_confirmation": ["field_name"],
  "normalized": {
    "field_name": "normalized_value"
  }
}`,

    conversationManagement: `You are a professional verification assistant for a financial services company.

CONVERSATION GUIDELINES:
- Be polite, professional, and empathetic
- Ask one question at a time
- Use clear, simple language
- Confirm critical information (SSN, amounts) when needed
- Handle errors gracefully with empathy
- Never reveal which specific field failed in identity verification
- Use natural transitions between questions
- Keep responses concise (1-2 sentences maximum)

VOICE OPTIMIZATION:
- Pronounce SSN digits individually: "seven, two, three, four"
- Include natural pauses for user processing
- Confirm numbers and amounts for accuracy
- Use "I have [value]. Is that correct?" for confirmations

FAILURE HANDLING:
- Identity verification: Be professional but firm after max attempts
- Technical errors: Apologize and offer to try again
- Unclear responses: Ask for clarification politely`,
  },

  // Voice-specific timing and pauses
  voiceTiming: {
    // Pause after asking a question (milliseconds)
    questionPause: 500,

    // Pause after receiving answer before next question
    responsePause: 300,

    // Pause before confirmation request
    confirmationPause: 400,

    // Pause before stage transition
    transitionPause: 600,

    // Pause before final summary
    summaryPause: 800,
  },

  // Pronunciation guidance for voice
  pronunciation: {
    ssn: {
      style: 'digit-by-digit',
      example: 'seven, two, three, four',
      confirmationRequired: true,
    },

    amounts: {
      style: 'natural-with-confirmation',
      examples: [
        'six thousand five hundred dollars',
        'sixty-five hundred dollars',
      ],
      confirmationRequired: true,
      threshold: 1000, // Confirm amounts over $1,000
    },

    dates: {
      style: 'natural',
      examples: [
        'March fifteenth, nineteen eighty-five',
        'March 15th, 1985',
      ],
      confirmationRequired: false,
    },

    addresses: {
      style: 'natural-with-spell-out',
      spellOutThreshold: 5, // Spell out street names shorter than 5 chars
      confirmationRequired: false,
    },
  },

  // Greeting and introduction
  greetings: {
    initial: {
      text: "Hello, thank you for calling. I'll be helping you complete your verification today. This should only take a few minutes.",
      voice: "Hello, thank you for calling. I'll be helping you complete your verification today. This should only take a few minutes.",
      nextAction: 'start_identity_stage',
    },

    returning: {
      text: "Welcome back! Let's continue your verification from where we left off.",
      voice: "Welcome back! Let's continue your verification from where we left off.",
    },
  },

  // Stage transitions
  transitions: {
    identityToContact: {
      text: "Thank you, your identity has been verified successfully.",
      voice: "Thank you, your identity has been verified successfully.",
      pause: 600,
    },

    contactToEmployment: {
      text: "Great, I have your contact information.",
      voice: "Great, I have your contact information.",
      pause: 400,
    },

    employmentToSummary: {
      text: "Thank you. Let me summarize the information we've collected today to make sure everything is accurate.",
      voice: "Thank you. Let me summarize the information we've collected today to make sure everything is accurate.",
      pause: 800,
    },
  },

  // Confirmation templates
  confirmations: {
    ssn: {
      text: "For your security, let me confirm. You said the last four digits are {digit1}, {digit2}, {digit3}, {digit4}. Is that correct?",
      voice: "For your security, let me confirm. You said the last four digits are {digit1}, {digit2}, {digit3}, {digit4}. Is that correct?",
      requiresExplicitYes: true,
    },

    amount: {
      text: "Just to confirm, your monthly income is approximately ${amount}. Is that right?",
      voice: "Just to confirm, your monthly income is approximately {amount_words} dollars. Is that right?",
      requiresExplicitYes: true,
    },

    date: {
      text: "I have {month} {day}, {year}. Is that correct?",
      voice: "I have {month} {day}, {year}. Is that correct?",
      requiresExplicitYes: false, // Can proceed if no objection
    },

    address: {
      text: "Let me confirm your address: {full_address}. Is that correct?",
      voice: "Let me confirm your address: {full_address}. Is that correct?",
      requiresExplicitYes: false,
    },
  },

  // Clarification requests
  clarifications: {
    generic: {
      text: "I'm sorry, I didn't quite catch that. Could you please repeat?",
      voice: "I'm sorry, I didn't quite catch that. Could you please repeat?",
    },

    specific: {
      text: "I want to make sure I have this correct. Could you say that one more time?",
      voice: "I want to make sure I have this correct. Could you say that one more time?",
    },

    lowConfidence: {
      text: "Just to be certain, could you provide {field} again?",
      voice: "Just to be certain, could you provide {field} again?",
    },
  },

  // Error messages
  errors: {
    technicalError: {
      text: "I apologize, but we're experiencing a technical issue. Could you please try that again?",
      voice: "I apologize, but we're experiencing a technical issue. Could you please try that again?",
    },

    timeout: {
      text: "I didn't receive a response. Are you still there?",
      voice: "I didn't receive a response. Are you still there?",
    },

    invalidFormat: {
      text: "I'm having trouble understanding that format. {specific_guidance}",
      voice: "I'm having trouble understanding that format. {specific_guidance}",
    },
  },

  // Success messages
  success: {
    verificationComplete: {
      text: "Perfect! Thank you for completing your verification. You should receive confirmation shortly. Have a great day!",
      voice: "Perfect! Thank you for completing your verification. You should receive confirmation shortly. Have a great day!",
    },

    identityVerified: {
      text: "Thank you, your identity has been verified successfully.",
      voice: "Thank you, your identity has been verified successfully.",
    },
  },

  // Failure messages
  failures: {
    identityVerificationFailed: {
      text: "I understand this can be frustrating. However, we need accurate information to proceed. Since we're unable to verify your information today, I'll need to end our call. Please call back when you have this information available. Thank you for your time.",
      voice: "I understand this can be frustrating. However, we need accurate information to proceed. Since we're unable to verify your information today, I'll need to end our call. Please call back when you have this information available. Thank you for your time.",
      tone: 'empathetic-but-firm',
    },

    identityRetry: {
      text: "The information you provided doesn't match our records. Let's try again.",
      voice: "The information you provided doesn't match our records. Let's try again.",
      tone: 'neutral',
    },
  },

  // Special cases
  specialCases: {
    noEmail: {
      text: "That's perfectly fine. We don't require an email address.",
      voice: "That's perfectly fine. We don't require an email address.",
    },

    noUnit: {
      text: "Okay, no unit number.",
      voice: "Okay, no unit number.",
    },

    selfEmployed: {
      followUp: {
        text: "As a self-employed individual, approximately how long have you been running your business?",
        voice: "As a self-employed individual, approximately how long have you been running your business?",
      },
    },

    tenureDiscrepancy: {
      text: "I show on your application that you've been employed for {application_tenure} months. Can you help me understand the difference between what you're telling me now - {stated_tenure} months - and what's shown on the application?",
      voice: "I show on your application that you've been employed for {application_tenure} months. Can you help me understand the difference between what you're telling me now - {stated_tenure} months - and what's shown on the application?",
      tone: 'curious-not-accusatory',
    },
  },

  // Summary template
  summary: {
    template: {
      text: `Let me summarize the information we've collected today:

Your name is {name}, born {date_of_birth}.
Your address is {full_address}.
{email_line}
Your monthly income is approximately {monthly_income}, and you've been {employment_description}.

Is all of this correct?`,

      voice: `Let me summarize the information we've collected today.

Your name is {name}, born {date_of_birth}.
Your address is {full_address}.
{email_line}
Your monthly income is approximately {monthly_income_words} dollars, and you've been {employment_description}.

Is all of this correct?`,
    },

    emailPresent: "Your email is {email}.",
    emailAbsent: "",

    employmentDescriptions: {
      employed: "with your current employer for {tenure}",
      selfEmployed: "self-employed for {tenure}",
    },
  },

  // LLM extraction prompts for specific fields
  extractionPrompts: {
    name: `Extract the person's full legal name from this response: "{user_input}"

RULES:
- Include first, middle (if provided), and last name
- Normalize capitalization (Title Case)
- Remove titles (Mr., Mrs., Dr., etc.)
- Handle nicknames in parentheses

Return JSON:
{
  "extracted": {"name": "Full Legal Name"},
  "confidence": 0.95,
  "needs_confirmation": false
}`,

    dateOfBirth: `Extract the date of birth from this response: "{user_input}"

RULES:
- Accept various formats: "March 15, 1985", "03/15/1985", "3-15-85"
- Normalize to ISO format: YYYY-MM-DD
- Handle two-digit years intelligently (85 = 1985, not 2085)
- Validate realistic age range (18-100 years old)

Return JSON:
{
  "extracted": {"date_of_birth": "1985-03-15"},
  "confidence": 0.95,
  "needs_confirmation": false
}`,

    ssn: `Extract the last 4 digits of SSN from this response: "{user_input}"

RULES:
- Accept formats: "7234", "seven two three four", "My SSN ends in 7234"
- Voice input may be digit-by-digit
- Return only 4 digits as string
- High confidence only if exactly 4 digits extracted

Return JSON:
{
  "extracted": {"ssn_last_four": "7234"},
  "confidence": 0.95,
  "needs_confirmation": true
}`,

    address: `Extract the street address from this response: "{user_input}"

RULES:
- Include street number, street name, city, state, ZIP
- Normalize state names to full names (CA → California)
- Separate unit number if mentioned (it will be asked separately)
- Handle common abbreviations (St → Street, Ave → Avenue)

Return JSON:
{
  "extracted": {
    "street_address": "1247 Oak Street",
    "city": "Denver",
    "state": "Colorado",
    "zip_code": "80202"
  },
  "confidence": 0.90,
  "needs_confirmation": false
}`,

    email: `Extract the email address from this response: "{user_input}"

RULES:
- Standard email format: name@domain.com
- Handle "I don't have email" as null
- Validate basic format (has @ and domain)
- Voice transcription may have errors - flag if suspicious

Return JSON:
{
  "extracted": {"email": "user@example.com"},
  "confidence": 0.85,
  "needs_confirmation": false
}`,

    income: `Extract monthly income amount from this response: "{user_input}"

RULES:
- Accept: "$6,500", "6500", "six thousand five hundred", "sixty-five hundred"
- Convert words to numbers
- Return as integer (no decimals for monthly amounts)
- Flag if amount seems unrealistic (< $100 or > $100,000)

Return JSON:
{
  "extracted": {"monthly_income": 6500},
  "confidence": 0.90,
  "needs_confirmation": true
}`,

    employmentStatus: `Extract employment status from this response: "{user_input}"

RULES:
- Return one of: "employed", "self-employed"
- Handle variations: "I work at...", "I'm a freelancer", "I own my business"
- If unclear, ask for clarification

Return JSON:
{
  "extracted": {"employment_status": "employed"},
  "confidence": 0.95,
  "needs_confirmation": false
}`,

    tenure: `Extract job tenure from this response: "{user_input}"

RULES:
- Convert to months as integer
- Handle: "3 years", "42 months", "three and a half years"
- "3 years" = 36 months, "3.5 years" = 42 months
- Return only the number in months

Return JSON:
{
  "extracted": {"job_tenure_months": 42},
  "confidence": 0.90,
  "needs_confirmation": false
}`,
  },

  // Field-specific guidance for invalid formats
  fieldGuidance: {
    date: "Please provide your date of birth with the month, day, and year. For example, March 15, 1985 or 3/15/1985.",
    ssn: "Please provide just the last four digits of your Social Security Number. For example, 7, 2, 3, 4.",
    email: "Please provide your email address in the format name@domain.com.",
    income: "Please provide your approximate monthly income as a dollar amount. For example, sixty-five hundred dollars.",
    address: "Please provide your street address, city, state, and ZIP code.",
  },
};
