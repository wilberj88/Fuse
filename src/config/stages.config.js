/**
 * Stage Configuration
 * Defines all stages, questions, and system variables
 */

module.exports = {
  // System-wide configuration
  system: {
    jobTenureThresholdMonths: 15,
    maxIdentityAttempts: 2,
    sessionTimeoutMinutes: 30,
  },

  // Required fields for verification
  requiredFields: [
    'name',
    'date_of_birth',
    'ssn_last_four',
    'mailing_address',
    'monthly_income',
  ],

  // Optional fields
  optionalFields: [
    'email',
    'unit_number',
  ],

  // Stage 1: Identity Verification (Gate)
  stages: {
    identity: {
      name: 'identity_verification',
      questions: [
        {
          id: 'name',
          prompt: 'To get started, can you please provide your full legal name?',
          voicePrompt: 'To get started, please tell me your full legal name.',
          validation: 'name',
        },
        {
          id: 'dob',
          prompt: 'Thank you. What is your date of birth? Please provide the month, day, and year.',
          voicePrompt: 'Thank you. What is your date of birth?',
          validation: 'date',
        },
        {
          id: 'ssn',
          prompt: 'For verification purposes, what are the last four digits of your Social Security Number?',
          voicePrompt: 'For verification, please provide the last four digits of your social security number.',
          validation: 'ssn',
        },
      ],
      maxAttempts: 2,
    },

    // Stage 2: Contact Information
    contact: {
      name: 'contact_information',
      questions: [
        {
          id: 'address',
          prompt: 'Now I need to confirm your mailing address. What is your current street address?',
          voicePrompt: 'Now let\'s confirm your mailing address. What\'s your current street address?',
          validation: 'address',
        },
        {
          id: 'unit',
          prompt: 'Is there a unit number or apartment number for this address?',
          voicePrompt: 'Is there a unit or apartment number?',
          optional: true,
          conditional: true,
        },
        {
          id: 'email',
          prompt: 'What is your email address?',
          voicePrompt: 'What\'s your email address?',
          optional: true,
          validation: 'email',
        },
      ],
    },

    // Stage 3: Employment/Financial Information
    employment: {
      name: 'employment_verification',
      questions: [
        {
          id: 'monthly_income',
          prompt: 'What is your approximate monthly income?',
          voicePrompt: 'What\'s your approximate monthly income?',
          validation: 'income',
        },
        {
          id: 'employment_status',
          prompt: 'Are you currently employed or self-employed?',
          voicePrompt: 'Are you currently employed or self-employed?',
          validation: 'employment_status',
        },
        {
          id: 'job_tenure',
          prompt: 'How long have you been with your current employer? Please provide the number of months or years.',
          voicePrompt: 'How long have you been with your current employer?',
          conditional: 'employment_status === "employed"',
          validation: 'tenure',
        },
      ],
    },
  },

  // Response templates
  responseTemplates: {
    // Identity failure (after max attempts)
    identityFailure: "I understand this can be frustrating. However, the last four digits of your Social Security Number and date of birth are required to proceed with the verification. Since we're unable to verify this information today, I'll need to conclude our call. Thank you for your time, and please feel free to call back when you have this information available.",

    // Job tenure discrepancy
    jobTenureDiscrepancy: "I show on your application that you've been employed for {application_tenure} months. Can you help me understand the difference between what you're telling me now - {stated_tenure} months - and what's shown on the application?",

    // Unit number prompt
    unitNumberPrompt: "Is there a unit number or apartment number for this address?",

    // Final confirmation
    finalConfirmation: "Let me summarize the information we've collected today to make sure everything is accurate...",

    // Retry after failed verification
    identityRetry: "The information provided does not match our records. Let's try again.",

    // Success messages
    identitySuccess: "Thank you, your identity has been verified successfully.",
    verificationComplete: "Perfect! Thank you for completing your verification. You should receive confirmation shortly. Have a great day!",

    // Clarifications
    didNotUnderstand: "I'm sorry, I didn't quite catch that. Could you please repeat?",
    needsClarification: "I want to make sure I have this correct. Could you say that one more time?",
  },
};
