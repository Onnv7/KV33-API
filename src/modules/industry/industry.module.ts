import { TypeOrmIndustryStore } from './infrastructure/typeorm-industry-store';
import { Module } from '@nestjs/common';
import { IndustryController } from './presentation/industry.controller';
import { IndustryService } from './application/industry-service';

@Module({
  controllers: [IndustryController],
  providers: [
    TypeOrmIndustryStore,
    {
      provide: IndustryService,
      inject: [TypeOrmIndustryStore],
      useFactory: (store: TypeOrmIndustryStore) => new IndustryService(store),
    },
  ],
})
export class IndustryModule {}
