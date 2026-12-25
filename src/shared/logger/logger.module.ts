import { Global, Module } from '@nestjs/common';
import { AppLoggerProvider } from './logger.provider';

@Global()
@Module({
  providers: [AppLoggerProvider],
  exports: [AppLoggerProvider],
  imports: [],
})
export class LoggerModule {}
