import { Module } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { json } from 'express';
import { InspectionDocsOfficerValuesEntity } from '../../database/entities/inspection-docs-officer-values.entity';
import { InspectionDocsPreviousTemplateEntity } from '../../database/entities/inspection-docs-previous-template.entity';
import { InspectionDocsSettingsEntity } from '../../database/entities/inspection-docs-settings.entity';
import { InspectionService } from '../inspection/application/inspection-service';
import { InspectionModule } from '../inspection/inspection.module';
import { InspectionDocsService } from './application/inspection-docs-service';
import { InspectionScheduleScope } from './infrastructure/inspection-schedule-scope';
import { JszipRegistrationDocuments } from './infrastructure/jszip-registration-documents';
import { TypeOrmOfficerDirectory } from './infrastructure/typeorm-officer-directory';
import { TypeOrmSettingsStore } from './infrastructure/typeorm-settings-store';
import { InspectionDocsController } from './presentation/inspection-docs.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InspectionDocsSettingsEntity,
      InspectionDocsOfficerValuesEntity,
      InspectionDocsPreviousTemplateEntity,
    ]),
    InspectionModule,
  ],
  controllers: [InspectionDocsController],
  providers: [
    TypeOrmSettingsStore,
    TypeOrmOfficerDirectory,
    {
      provide: InspectionDocsService,
      inject: [
        TypeOrmSettingsStore,
        InspectionService,
        TypeOrmOfficerDirectory,
      ],
      useFactory: (
        store: TypeOrmSettingsStore,
        inspections: InspectionService,
        officers: TypeOrmOfficerDirectory,
      ) =>
        new InspectionDocsService(
          store,
          new InspectionScheduleScope(inspections),
          officers,
          new JszipRegistrationDocuments(),
        ),
    },
  ],
})
export class InspectionDocsModule {
  constructor({ httpAdapter }: HttpAdapterHost) {
    if (httpAdapter?.getType() === 'express') {
      httpAdapter.post('/api/inspection-docs/generate', json({ limit: '8mb' }));
    }
  }
}
