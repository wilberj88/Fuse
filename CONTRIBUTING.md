# Contributing to Financial Verification System

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to this project.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Documentation](#documentation)

---

## Code of Conduct

This project adheres to a Code of Conduct that all contributors are expected to follow. Please read and follow these guidelines to create a welcoming and harassment-free environment.

### Our Pledge

- Use welcoming and inclusive language
- Be respectful of differing viewpoints
- Accept constructive criticism gracefully
- Focus on what is best for the community
- Show empathy towards other community members

---

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates. When creating a bug report, include:

- **Clear title and description**
- **Steps to reproduce** the behavior
- **Expected vs. actual behavior**
- **Environment details** (Node.js version, OS, etc.)
- **Code samples** or error messages

Example:
```markdown
## Bug: Identity verification fails with valid data

**Environment:**
- Node.js: 20.11.0
- OS: Windows 11

**Steps to Reproduce:**
1. Start server with `npm run dev`
2. Create session with valid application data
3. Send correct SSN

**Expected:** Identity verification succeeds
**Actual:** Returns "information doesn't match" error

**Error logs:**
\`\`\`
[ERROR] Identity verification failed: ...
\`\`\`
```

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion, include:

- **Clear title and description**
- **Use case**: Why is this enhancement needed?
- **Proposed solution**: How should it work?
- **Alternatives considered**: Other approaches you've thought about

### Pull Requests

1. **Fork the repository** and create your branch from `main`
2. **Make your changes** following our coding standards
3. **Add tests** if you've added functionality
4. **Update documentation** as needed
5. **Ensure tests pass**: Run `npm test`
6. **Submit a pull request**

---

## Development Setup

### Prerequisites

- Node.js 20.x or higher
- Git
- (Optional) PostgreSQL 15+ for persistence features
- (Optional) Redis for session management

### Setup Steps

```bash
# 1. Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/Fuse.git
cd Fuse

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your configuration

# 4. Run tests to verify setup
npm test

# 5. Start development server
npm run dev
```

### Development Workflow

```bash
# Create a feature branch
git checkout -b feature/my-feature

# Make changes and test
npm run dev          # Start dev server
npm run test:watch   # Run tests in watch mode

# Check code style
npm run lint
npm run lint:fix

# Run full test suite
npm test

# Commit and push
git add .
git commit -m "feat: add my feature"
git push origin feature/my-feature
```

---

## Pull Request Process

### Before Submitting

- [ ] **Tests pass**: Run `npm test` and ensure all tests pass
- [ ] **Linting passes**: Run `npm run lint` with no errors
- [ ] **Coverage maintained**: Keep coverage above 70%
- [ ] **Documentation updated**: Update relevant docs
- [ ] **Commit messages**: Follow conventional commits format

### PR Guidelines

1. **Title**: Use a clear, descriptive title
   - ✅ Good: `feat: add SSN confirmation for voice mode`
   - ❌ Bad: `update code`

2. **Description**: Provide context and details
   - What does this PR do?
   - Why is this change needed?
   - How was it tested?
   - Screenshots (if applicable)

3. **Size**: Keep PRs focused and reasonably sized
   - Smaller PRs are easier to review
   - Consider splitting large changes into multiple PRs

4. **Reviews**: Address review comments promptly
   - Respond to all comments
   - Make requested changes or explain why not

### Example PR Template

```markdown
## Description
Brief description of changes made.

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing performed

## Checklist
- [ ] Tests pass locally
- [ ] Linting passes
- [ ] Documentation updated
- [ ] Changelog updated (if applicable)
```

---

## Coding Standards

### Code Style

We use ESLint for code style enforcement.

```bash
# Check linting
npm run lint

# Auto-fix issues
npm run lint:fix
```

### JavaScript Style Guide

- **ES6+**: Use modern JavaScript features
- **Async/Await**: Prefer over promises/callbacks
- **Arrow Functions**: Use for short functions
- **Const/Let**: No `var`
- **Template Literals**: For string interpolation

**Good:**
```javascript
const getUserName = async (userId) => {
  const user = await findUserById(userId);
  return `${user.firstName} ${user.lastName}`;
};
```

**Bad:**
```javascript
var getUserName = function(userId) {
  return findUserById(userId).then(function(user) {
    return user.firstName + ' ' + user.lastName;
  });
};
```

### File Organization

```javascript
// 1. External dependencies
const express = require('express');
const { z } = require('zod');

// 2. Internal dependencies
const LLMClient = require('./LLMClient');
const logger = require('../utils/logger');

// 3. Constants
const MAX_ATTEMPTS = 2;

// 4. Class/Function definition
class IdentityStage {
  // ...
}

// 5. Exports
module.exports = IdentityStage;
```

### Naming Conventions

- **Files**: kebab-case (`identity-stage.js`)
- **Classes**: PascalCase (`class IdentityStage`)
- **Functions**: camelCase (`processResponse()`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_ATTEMPTS`)
- **Private methods**: Prefix with `_` (`_validateInternal()`)

### Comments

- Use JSDoc for functions and classes
- Explain **why**, not **what**
- Keep comments up-to-date

```javascript
/**
 * Verify collected identity data against application data
 * @param {Object} applicationData - Data from the application
 * @returns {Object} Verification result with success flag
 */
verifyIdentity(applicationData) {
  // Check all three fields match exactly (security requirement)
  const allMatch = nameMatch && dobMatch && ssnMatch;

  // ...
}
```

---

## Testing Guidelines

### Test Coverage

- **Minimum coverage**: 70% (global)
- **Validators**: 90% coverage required
- **Stages**: 85% coverage required
- **Orchestrator**: 80% coverage required

### Writing Tests

```javascript
describe('IdentityStage', () => {
  describe('verifyIdentity', () => {
    it('should succeed with matching data', () => {
      // Arrange
      const stage = new IdentityStage(config, llmClient, logger);
      const applicationData = { ... };

      // Act
      const result = stage.verifyIdentity(applicationData);

      // Assert
      expect(result.success).toBe(true);
    });

    it('should fail after 2 attempts', () => {
      // Test implementation
    });
  });
});
```

### Test Types

1. **Unit Tests**: Test individual functions/methods
   ```bash
   npm run test:unit
   ```

2. **Integration Tests**: Test component interactions
   ```bash
   npm run test:integration
   ```

3. **E2E Tests**: Test complete flows
   ```bash
   npm run test:e2e
   ```

### Running Tests

```bash
# All tests with coverage
npm test

# Watch mode
npm run test:watch

# Specific file
npm test -- tests/unit/validators.test.js

# With verbose output
npm test -- --verbose
```

---

## Documentation

### What to Document

- **New features**: Update README.md and relevant docs
- **API changes**: Update docs/api/
- **Breaking changes**: Add to CHANGELOG.md
- **Configuration**: Update .env.example and docs

### Documentation Style

- Use clear, concise language
- Include code examples
- Keep docs in sync with code
- Use proper markdown formatting

### Updating Documentation

```bash
# Update README for new features
docs/README.md

# Add API examples
docs/api/API_TESTING_GUIDE.md

# Document design decisions
docs/planning/DESIGN_DECISIONS.md

# Add conversation examples
docs/examples/EXAMPLE_CONVERSATIONS.md
```

---

## Commit Message Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/).

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `test`: Adding/updating tests
- `chore`: Maintenance tasks

### Examples

```bash
feat(identity): add SSN confirmation prompt for voice mode

Add confirmation request after SSN extraction in voice mode
to ensure accuracy. Implements security requirement from #123.

Closes #123

fix(validators): handle two-digit year dates correctly

Dates with two-digit years (e.g., "12/25/85") now correctly
parse to 1985 instead of 2085.

docs: update API examples with new session endpoints

test(stages): add tests for tenure discrepancy edge cases

chore: upgrade dependencies to latest versions
```

---

## Project-Specific Guidelines

### Security

- **Never log PII**: Use sanitized logs
- **Validate all inputs**: Use Zod schemas
- **No field hints**: Don't reveal which field failed
- **Audit logging**: Log all verification attempts

### Voice Optimization

When working on voice features:

- Test pronunciation (e.g., "7-2-3-4" for SSN)
- Add pauses for user processing
- Use confirmations for critical data
- Keep sentences short and clear

### State Machine

When modifying state machine:

- Maintain state transitions diagram
- Update state enum in VerificationOrchestrator
- Add tests for new states
- Document edge cases

---

## Questions?

- **Documentation**: Check [docs/](docs/) folder
- **Issues**: Open a GitHub issue
- **Discussions**: Use GitHub Discussions

---

Thank you for contributing! 🎉
