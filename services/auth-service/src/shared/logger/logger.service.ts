import { Injectable, LoggerService } from '@nestjs/common';
import pino from 'pino';

@Injectable()
export class Logger implements LoggerService {
  private readonly logger: pino.Logger;

  constructor() {
    const options: pino.LoggerOptions = {
      level: process.env['LOG_LEVEL'] ?? 'info',
      base: {
        service: 'auth-service',
        version: process.env['npm_package_version'] ?? '1.0.0',
        environment: process.env['NODE_ENV'] ?? 'development',
      },
      redact: {
        paths: ['password', 'passwordHash', 'token', 'accessToken', 'refreshToken'],
        censor: '[REDACTED]',
      },
    };

    if (process.env['NODE_ENV'] !== 'production') {
      options.transport = {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      };
    }

    this.logger = pino(options);
  }

  log(message: string, context?: string, ...args: unknown[]): void {
    this.logger.info({ context, ...this.parseArgs(args) }, message);
  }

  error(message: string, trace?: string, context?: string, ...args: unknown[]): void {
    this.logger.error({ context, trace, ...this.parseArgs(args) }, message);
  }

  warn(message: string, context?: string, ...args: unknown[]): void {
    this.logger.warn({ context, ...this.parseArgs(args) }, message);
  }

  debug(message: string, context?: string, ...args: unknown[]): void {
    this.logger.debug({ context, ...this.parseArgs(args) }, message);
  }

  verbose(message: string, context?: string, ...args: unknown[]): void {
    this.logger.trace({ context, ...this.parseArgs(args) }, message);
  }

  /**
   * Create a child logger with bound context fields.
   * Useful for adding correlationId, userId to all log entries.
   */
  child(bindings: Record<string, unknown>): pino.Logger {
    return this.logger.child(bindings);
  }

  private parseArgs(args: unknown[]): Record<string, unknown> {
    if (args.length === 0) return {};
    if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
      return args[0] as Record<string, unknown>;
    }
    return { meta: args };
  }
}
