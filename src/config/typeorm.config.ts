import { DataSource } from 'typeorm';
import { convertInspectionTypes } from './convert-inspection-types';
import { convertPenalties } from './convert-penalties';
import { convertPenaltyColumns } from './convert-penalty-columns';
import { createOutreachColumns } from './create-outreach-columns';
import { createFiguresColumns } from './create-figures-columns';
import { convertReportColumns } from './convert-report-columns';
import { convertFacilityClassification } from './convert-facility-classification';
import { convertFacilityColumns } from './convert-facility-columns';
import { prepareInspectionFacilityStatus } from './prepare-inspection-facility-status';
import { convertFacilityStatus } from './convert-facility-status';
import { mergeDissolvedStatus } from './merge-dissolved-status';
import { recordReportAppendix2 } from './record-report-appendix2';
import { snapshotReportFacilities } from './snapshot-report-facilities';
import { createFacilityGroups } from './create-facility-groups';
import { createWards } from './create-wards';
import { splitFacilityAppendix } from './split-facility-appendix';
import { removeFirefightingRole } from './remove-firefighting-role';
import { splitFacilityBuiltins } from './split-facility-builtins';
import { createScheduleSourceColumns } from './create-schedule-source-columns';
import { seedAutomation } from './seed-automation';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  TypeOrmModuleAsyncOptions,
  TypeOrmModuleOptions,
} from '@nestjs/typeorm';
import {
  DB_DATABASE_ENV,
  DB_HOST_ENV,
  DB_PASSWORD_ENV,
  DB_PORT_ENV,
  DB_USERNAME_ENV,
} from './env.constant';

export default class TypeOrmConfig {
  static getOrmConfig(configService: ConfigService): TypeOrmModuleOptions {
    return {
      type: 'mysql',
      host: configService.get<string>(DB_HOST_ENV),
      port: configService.get<number>(DB_PORT_ENV),
      username: configService.get<string>(DB_USERNAME_ENV),
      password: configService.get<string>(DB_PASSWORD_ENV),
      database: configService.get<string>(DB_DATABASE_ENV),
      autoLoadEntities: true,
      synchronize: false,
    };
  }
}

export const typeOrmConfigAsync: TypeOrmModuleAsyncOptions = {
  imports: [ConfigModule],

  useFactory: (configService: ConfigService): TypeOrmModuleOptions =>
    TypeOrmConfig.getOrmConfig(configService),

  dataSourceFactory: async (options) => {
    if (!options) throw new Error('Missing database options');
    const dataSource = await new DataSource(options).initialize();
    await convertPenalties(dataSource);
    await convertInspectionTypes(dataSource);
    await prepareInspectionFacilityStatus(dataSource);
    await removeFirefightingRole(dataSource);
    await dataSource.synchronize();
    await convertPenaltyColumns(dataSource);
    await createOutreachColumns(dataSource);
    await createFiguresColumns(dataSource);
    await convertReportColumns(dataSource);
    await convertFacilityColumns(dataSource);
    await convertFacilityClassification(dataSource);
    await convertFacilityStatus(dataSource);
    await mergeDissolvedStatus(dataSource);
    await createFacilityGroups(dataSource);
    await splitFacilityBuiltins(dataSource);
    await splitFacilityAppendix(dataSource);
    await recordReportAppendix2(dataSource);
    await createWards(dataSource);
    await createScheduleSourceColumns(dataSource);
    await snapshotReportFacilities(dataSource);
    await seedAutomation(dataSource);
    return dataSource;
  },

  inject: [ConfigService],
};
