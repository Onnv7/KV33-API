import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AppLoggerProvider {
  private logger = new Logger();

  http(message: string) {
    this.logger = new Logger('HTTP');
    this.logger.log(`${message}`);
  }

  auth(message: string) {
    this.logger.log(`[AUTH] ${message}`);
  }

  business(message: string) {
    this.logger.log(`[BUSINESS] ${message}`);
  }

  error(message: string, trace?: string) {
    this.logger.error(`[ERROR] ${message}`, trace);
  }

  warn(message: string) {
    this.logger.warn(`[WARN] ${message}`);
  }

  debug(message: string) {
    this.logger.debug(`[DEBUG] ${message}`);
  }

  system(message: string) {
    this.logger.log(`[SYSTEM] ${message}`);
  }

  database(message: string) {
    this.logger.log(`[DATABASE] ${message}`);
  }

  security(message: string) {
    this.logger.warn(`[SECURITY] ${message}`);
  }
}
