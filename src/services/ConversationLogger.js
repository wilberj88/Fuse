/**
 * ConversationLogger Class
 * Logs and tracks conversations for analysis, auditing, and quality metrics
 */

const fs = require('fs').promises;
const path = require('path');

class ConversationLogger {
  /**
   * @param {Object} config - Logger configuration
   * @param {Object} logger - Base logger instance
   */
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.logsDir = config.logsDir || path.join(__dirname, '../../logs/conversations');
    this.enabled = config.enabled !== false;

    // In-memory storage for current sessions
    this.sessionLogs = new Map();

    // Ensure logs directory exists
    if (this.enabled) {
      this.ensureLogsDirectory();
    }
  }

  /**
   * Ensure logs directory exists
   */
  async ensureLogsDirectory() {
    try {
      await fs.mkdir(this.logsDir, { recursive: true });
    } catch (error) {
      this.logger.error('Failed to create logs directory:', error);
    }
  }

  /**
   * Log session start
   * @param {string} sessionId - Session identifier
   * @param {Object} applicationData - Application data (sanitized, no PII)
   */
  logSessionStart(sessionId, applicationData) {
    if (!this.enabled) return;

    const sessionLog = {
      sessionId,
      startedAt: new Date().toISOString(),
      metadata: {
        hasApplicationData: !!applicationData,
      },
      turns: [],
      outcome: null,
      metrics: {
        totalTurns: 0,
        clarifications: 0,
        confirmations: 0,
        validationErrors: 0,
        durationMs: 0,
      },
    };

    this.sessionLogs.set(sessionId, sessionLog);

    this.logger.info(`Conversation started: ${sessionId}`);
  }

  /**
   * Log conversation turn
   * @param {string} sessionId - Session identifier
   * @param {Object} turn - Turn data
   */
  logTurn(sessionId, turn) {
    if (!this.enabled) return;

    const sessionLog = this.sessionLogs.get(sessionId);
    if (!sessionLog) {
      this.logger.warn(`No session log found for: ${sessionId}`);
      return;
    }

    sessionLog.turns.push({
      ...turn,
      turnNumber: sessionLog.turns.length + 1,
    });

    sessionLog.metrics.totalTurns = sessionLog.turns.length;

    // Track metrics from turn
    if (turn.needsClarification) {
      sessionLog.metrics.clarifications++;
    }
    if (turn.needsConfirmation) {
      sessionLog.metrics.confirmations++;
    }
    if (turn.validationError) {
      sessionLog.metrics.validationErrors++;
    }
  }

  /**
   * Log session completion
   * @param {string} sessionId - Session identifier
   * @param {Object} result - Completion result
   */
  async logSessionComplete(sessionId, result) {
    if (!this.enabled) return;

    const sessionLog = this.sessionLogs.get(sessionId);
    if (!sessionLog) {
      this.logger.warn(`No session log found for: ${sessionId}`);
      return;
    }

    sessionLog.completedAt = new Date().toISOString();
    sessionLog.outcome = result.outcome;
    sessionLog.metadata = {
      ...sessionLog.metadata,
      ...result.metadata,
    };

    // Calculate duration
    const startTime = new Date(sessionLog.startedAt).getTime();
    const endTime = new Date(sessionLog.completedAt).getTime();
    sessionLog.metrics.durationMs = endTime - startTime;
    sessionLog.metrics.durationMinutes = (sessionLog.metrics.durationMs / 1000 / 60).toFixed(2);

    // Calculate conversation quality metrics
    sessionLog.quality = this.calculateQualityMetrics(sessionLog);

    this.logger.info(`Conversation completed: ${sessionId}`, {
      outcome: result.outcome,
      duration: sessionLog.metrics.durationMinutes,
      turns: sessionLog.metrics.totalTurns,
    });

    // Save to file
    await this.saveSessionLog(sessionLog);

    // Remove from memory
    this.sessionLogs.delete(sessionId);
  }

  /**
   * Calculate conversation quality metrics
   * @param {Object} sessionLog - Session log
   * @returns {Object} Quality metrics
   */
  calculateQualityMetrics(sessionLog) {
    const { metrics } = sessionLog;

    return {
      efficiency: {
        score: this.calculateEfficiencyScore(metrics),
        totalTurns: metrics.totalTurns,
        durationMinutes: parseFloat(metrics.durationMinutes),
        avgTurnDuration: metrics.totalTurns > 0 ? (metrics.durationMs / metrics.totalTurns / 1000).toFixed(2) : 0,
      },
      clarity: {
        score: this.calculateClarityScore(metrics),
        clarifications: metrics.clarifications,
        confirmations: metrics.confirmations,
        validationErrors: metrics.validationErrors,
      },
      overall: {
        score: this.calculateOverallScore(metrics),
      },
    };
  }

  /**
   * Calculate efficiency score (0-100)
   * Based on total turns and duration
   * @param {Object} metrics - Session metrics
   * @returns {number} Efficiency score
   */
  calculateEfficiencyScore(metrics) {
    const idealTurns = 16; // Ideal conversation has ~16 turns
    const maxAcceptableTurns = 25; // Max acceptable is 25 turns

    let turnsScore = 100;
    if (metrics.totalTurns > idealTurns) {
      turnsScore = Math.max(0, 100 - ((metrics.totalTurns - idealTurns) / (maxAcceptableTurns - idealTurns)) * 100);
    }

    const idealDurationMinutes = 3; // Ideal is 3 minutes
    const maxAcceptableDurationMinutes = 5; // Max acceptable is 5 minutes

    let durationScore = 100;
    const durationMinutes = parseFloat(metrics.durationMinutes);
    if (durationMinutes > idealDurationMinutes) {
      durationScore = Math.max(
        0,
        100 - ((durationMinutes - idealDurationMinutes) / (maxAcceptableDurationMinutes - idealDurationMinutes)) * 100
      );
    }

    return Math.round((turnsScore + durationScore) / 2);
  }

  /**
   * Calculate clarity score (0-100)
   * Based on clarifications, confirmations, errors
   * @param {Object} metrics - Session metrics
   * @returns {number} Clarity score
   */
  calculateClarityScore(metrics) {
    const maxAcceptableClarifications = 3;
    const maxAcceptableValidationErrors = 2;

    let clarityScore = 100;

    // Penalize for clarifications
    if (metrics.clarifications > 0) {
      clarityScore -= Math.min(metrics.clarifications / maxAcceptableClarifications, 1) * 30;
    }

    // Penalize for validation errors
    if (metrics.validationErrors > 0) {
      clarityScore -= Math.min(metrics.validationErrors / maxAcceptableValidationErrors, 1) * 20;
    }

    // Slight penalty for too many confirmations (suggests unclear responses)
    if (metrics.confirmations > 3) {
      clarityScore -= Math.min((metrics.confirmations - 3) / 3, 1) * 10;
    }

    return Math.max(0, Math.round(clarityScore));
  }

  /**
   * Calculate overall score (0-100)
   * Weighted average of efficiency and clarity
   * @param {Object} metrics - Session metrics
   * @returns {number} Overall score
   */
  calculateOverallScore(metrics) {
    const efficiency = this.calculateEfficiencyScore(metrics);
    const clarity = this.calculateClarityScore(metrics);

    // Weight: 60% clarity, 40% efficiency
    return Math.round(clarity * 0.6 + efficiency * 0.4);
  }

  /**
   * Save session log to file
   * @param {Object} sessionLog - Session log
   */
  async saveSessionLog(sessionLog) {
    try {
      const filename = `${sessionLog.sessionId}.json`;
      const filepath = path.join(this.logsDir, filename);

      await fs.writeFile(filepath, JSON.stringify(sessionLog, null, 2));

      this.logger.info(`Session log saved: ${filename}`);
    } catch (error) {
      this.logger.error('Failed to save session log:', error);
    }
  }

  /**
   * Load session log from file
   * @param {string} sessionId - Session identifier
   * @returns {Promise<Object|null>} Session log or null if not found
   */
  async loadSessionLog(sessionId) {
    try {
      const filename = `${sessionId}.json`;
      const filepath = path.join(this.logsDir, filename);

      const content = await fs.readFile(filepath, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        this.logger.error('Failed to load session log:', error);
      }
      return null;
    }
  }

  /**
   * Get all session logs
   * @returns {Promise<Array>} Array of session logs
   */
  async getAllSessionLogs() {
    try {
      const files = await fs.readdir(this.logsDir);
      const logs = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          const sessionId = file.replace('.json', '');
          const log = await this.loadSessionLog(sessionId);
          if (log) {
            logs.push(log);
          }
        }
      }

      return logs;
    } catch (error) {
      this.logger.error('Failed to get session logs:', error);
      return [];
    }
  }

  /**
   * Generate conversation quality report
   * @returns {Promise<Object>} Quality report with aggregated metrics
   */
  async generateQualityReport() {
    const logs = await this.getAllSessionLogs();

    if (logs.length === 0) {
      return {
        totalSessions: 0,
        message: 'No sessions logged yet',
      };
    }

    const successfulSessions = logs.filter(log => log.outcome === 'success');
    const failedSessions = logs.filter(log => log.outcome === 'failed');

    const avgTurns = logs.reduce((sum, log) => sum + log.metrics.totalTurns, 0) / logs.length;
    const avgDuration = logs.reduce((sum, log) => sum + parseFloat(log.metrics.durationMinutes), 0) / logs.length;
    const avgOverallScore = logs.reduce((sum, log) => sum + (log.quality?.overall.score || 0), 0) / logs.length;

    return {
      totalSessions: logs.length,
      outcomes: {
        successful: successfulSessions.length,
        failed: failedSessions.length,
        successRate: ((successfulSessions.length / logs.length) * 100).toFixed(2),
      },
      averages: {
        turns: avgTurns.toFixed(1),
        durationMinutes: avgDuration.toFixed(2),
        overallQualityScore: avgOverallScore.toFixed(1),
      },
      quality: {
        excellent: logs.filter(log => (log.quality?.overall.score || 0) >= 80).length,
        good: logs.filter(log => {
          const score = log.quality?.overall.score || 0;
          return score >= 60 && score < 80;
        }).length,
        needsImprovement: logs.filter(log => (log.quality?.overall.score || 0) < 60).length,
      },
    };
  }

  /**
   * Export logs to CSV
   * @param {string} outputPath - Output file path
   */
  async exportToCSV(outputPath) {
    const logs = await this.getAllSessionLogs();

    const headers = [
      'Session ID',
      'Started At',
      'Completed At',
      'Outcome',
      'Total Turns',
      'Duration (min)',
      'Clarifications',
      'Confirmations',
      'Validation Errors',
      'Efficiency Score',
      'Clarity Score',
      'Overall Score',
    ].join(',');

    const rows = logs.map(log => {
      return [
        log.sessionId,
        log.startedAt,
        log.completedAt,
        log.outcome,
        log.metrics.totalTurns,
        log.metrics.durationMinutes,
        log.metrics.clarifications,
        log.metrics.confirmations,
        log.metrics.validationErrors,
        log.quality?.efficiency.score || 0,
        log.quality?.clarity.score || 0,
        log.quality?.overall.score || 0,
      ].join(',');
    });

    const csv = [headers, ...rows].join('\n');

    await fs.writeFile(outputPath, csv);
    this.logger.info(`Logs exported to CSV: ${outputPath}`);
  }
}

module.exports = ConversationLogger;
