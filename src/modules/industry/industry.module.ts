import { TypeOrmIndustryStore } from './infrastructure/typeorm-industry-store';
import { Module } from '@nestjs/common';
import { IndustryController } from './presentation/industry.controller';
import { IndustryService } from './application/industry-service';
import { IndustryAdminController } from './presentation/industry-admin.controller';

@Module({
  controllers: [IndustryController, IndustryAdminController],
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
