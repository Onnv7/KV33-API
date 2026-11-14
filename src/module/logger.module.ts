import { Global, Module } from '@nestjs/common';
import { AppLoggerProvider } from '../provider/logger.provider';
import { BatchModule } from './batch/batch.module';
import { IndustryModule } from './industry/industry.module';

@Global()
@Module({
  providers: [AppLoggerProvider],
  exports: [AppLoggerProvider],
  imports: [BatchModule, IndustryModule],
})
export class LoggerModule {}
