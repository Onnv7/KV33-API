import { Module } from '@nestjs/common';
import { IndustryController } from './presentation/industry.controller';
import { IndustryService } from './application/industry-service';

@Module({
  controllers: [IndustryController],
  providers: [IndustryService]
})
export class IndustryModule {}
