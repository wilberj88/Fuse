# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial release of Financial Verification System
- Three-stage verification flow (Identity, Contact, Employment)
- LLM-powered natural language understanding with OpenAI and Anthropic support
- Voice-optimized conversational prompts
- Identity gate with 2-attempt limit
- Automatic job tenure discrepancy detection (15-month threshold)
- Interactive conversation simulator with 3 modes
- Mock data generator using Faker.js
- Conversation logger with quality metrics
- Comprehensive test suite (40 tests, 76% coverage)
- REST API with Express.js
- Session management with 30-minute timeout
- Zod-based input validation
- Mock LLM mode for testing without API keys

### Security
- No field hints on identity verification failure
- Exact match validation for identity gate
- Audit logging for all verification attempts
- PII handling guidelines

## [1.0.0] - 2025-10-15

### Added
- Initial project release

---

## Guidelines for Updating This Changelog

### Types of Changes

- **Added** - New features
- **Changed** - Changes in existing functionality
- **Deprecated** - Soon-to-be removed features
- **Removed** - Removed features
- **Fixed** - Bug fixes
- **Security** - Security improvements

### Example Entry

```markdown
## [1.1.0] - 2025-11-01

### Added
- Voice mode support with speech-to-text integration
- Multi-language support (English, Spanish)

### Changed
- Improved LLM prompt engineering for better accuracy
- Updated session timeout to 45 minutes

### Fixed
- Fixed date parsing for two-digit years
- Resolved tenure calculation edge case

### Security
- Added rate limiting for API endpoints
```

### Commit Message Reference

When creating entries, reference the commit type from our Conventional Commits:
- `feat:` → **Added**
- `fix:` → **Fixed**
- `docs:` → (Update documentation section)
- `refactor:` → **Changed**
- `security:` → **Security**
