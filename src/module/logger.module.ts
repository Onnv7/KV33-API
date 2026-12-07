import { Global, Module } from '@nestjs/common';
import { AppLoggerProvider } from '../provider/logger.provider';

@Global()
@Module({
  providers: [AppLoggerProvider],
  exports: [AppLoggerProvider],
  imports: [],
})
export class LoggerModule {}
