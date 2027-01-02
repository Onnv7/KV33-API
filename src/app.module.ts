import {
  Global,
  Module,
  RequestMethod,
  MiddlewareConsumer,
} from '@nestjs/common';
import { JwtGuard } from './shared/http/guards/jwt.guard';
import { RoleGuard } from './shared/http/guards/role.guard';
import { AppLoggerProvider } from './shared/logger/logger.provider';
import { AppController } from './shared/http/app.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './modules/auth/auth.module';
import { AccountRepository } from './modules/account/infrastructure/account.repository';
import { IndustryRepository } from './modules/industry/infrastructure/industry.repository';
import { typeOrmConfigAsync } from './config/typeorm.config';
import { ConfigModule } from '@nestjs/config';
import { ProfileRepository } from './modules/profile/infrastructure/profile.repository';
import { AccountEntity } from './database/entities/account.entity';
import { ProfileEntity } from './database/entities/profile.entity';
import { LoggerModule } from './shared/logger/logger.module';
import { AuthContextMiddleware } from './shared/auth-context/auth-context.middleware';
import { HttpLoggerMiddleware } from './shared/logger/http-logger.middleware';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { jwtConfigAsync } from './config/jwt.config';
import { TokenAuthProvider } from './modules/auth/infrastructure/jwt-token.provider';
import { JwtStrategy } from './modules/auth/infrastructure/jwt.strategy';
import { AuthContextProvider } from './shared/auth-context/auth-context.provider';
import { RoleEntity } from './database/entities/role.entity';
import { DataSeederProvider } from './database/seeds/base-data.seeder';
import { AccountModule } from './modules/account/account.module';
import { ProfileModule } from './modules/profile/profile.module';
import { RoleRepository } from './modules/account/infrastructure/role.repository';
import { FacilityEntity } from './database/entities/facility.entity';
import { FacilityPlanImageEntity } from './database/entities/facility-plan-image.entity';
import { FacilityModule } from './modules/facility/facility.module';
import { FacilityShareModule } from './modules/facility/facility-share.module';
import { FacilityTransferModule } from './modules/facility/facility-transfer.module';
import { AppendixEntity } from './database/entities/appendix.entity';
import { FacilityScaleEntity } from './database/entities/facility-scale.entity';
import { IndustryEntity } from './database/entities/industry.entity';
import { FieldEntity } from './database/entities/field.entity';
import { FacilityRepository } from './modules/facility/infrastructure/facility.repository';
import { FieldRepository } from './modules/industry/infrastructure/field.repository';
import { ManagementHistoryEntity } from './database/entities/management-history.entity';
import { BatchEntity } from './database/entities/batch.entity';
import { BatchRepository } from './modules/batch/infrastructure/batch.repository';
import { BatchModule } from './modules/batch/batch.module';
import { FacilityAppendixRepository } from './modules/facility/infrastructure/facility-appendix.repository';
import { FacilitySubscriber } from './database/subscribers/facility.subscriber';
import { TypeOrmSubscriberRegister } from './database/subscribers/subscriber-registrar';
import { FakeDataProvider } from './database/seeds/fake-data.seeder';
import { IndustryModule } from './modules/industry/industry.module';
import { FacilityExcelReader } from './modules/facility/infrastructure/facility-excel.reader';
import { ManagementHistoryRepository } from './modules/facility/infrastructure/management-history.repository';
import { CommandCenterEntity } from './database/entities/command-center.entity';
import { CommandCenterRepository } from './modules/facility/infrastructure/command-center.repository';
import { InspectionRescheduleEntity } from './database/entities/inspection-reschedule.entity';
import { InspectionEntity } from './database/entities/inspection.entity';
import { PenaltyEntity } from './database/entities/penalty.entity';
import { OutreachEntity } from './database/entities/outreach.entity';
import { DailyFiguresEntity } from './database/entities/daily-figures.entity';
import { FiguresRandomColumnEntity } from './database/entities/figures-random-column.entity';
import { FiguresRandomSettingsEntity } from './database/entities/figures-random-settings.entity';
import { FiguresRandomModule } from './modules/figures-random/figures-random.module';
import { InspectionTypeEntity } from './database/entities/inspection-type.entity';
import { WardEntity } from './database/entities/ward.entity';
import { CatalogModule } from './modules/catalog/catalog.module';
import { TableColumnModule } from './modules/table-column/table-column.module';
import { LocationModule } from './modules/location/location.module';
import { PenaltyModule } from './modules/penalty/penalty.module';
import { OutreachModule } from './modules/outreach/outreach.module';
import { FiguresModule } from './modules/figures/figures.module';
import { DailyWordModule } from './modules/daily-word/daily-word.module';
import { NotifyModule } from './modules/notify/notify.module';
import { SettingsModule } from './modules/settings/settings.module';
import { NotifyChannelEntity } from './database/entities/notify-channel.entity';
import { NotifyCommandEntity } from './database/entities/notify-command.entity';
import { NotifyLinkCodeEntity } from './database/entities/notify-link-code.entity';
import { NotifyLinkEntity } from './database/entities/notify-link.entity';
import { NotifyLogEntity } from './database/entities/notify-log.entity';
import { NotifyReminderEntity } from './database/entities/notify-reminder.entity';
import { NotifyTemplateEntity } from './database/entities/notify-template.entity';
import { ReportModule } from './modules/report/report.module';
import { OverviewModule } from './modules/overview/overview.module';
import { CoordinatingAgencyEntity } from './database/entities/coordinating-agency.entity';
import { ReportWindowEntity } from './database/entities/report-window.entity';
import { AutomationChainEntity } from './database/entities/automation-chain.entity';
import { AutomationNodeEntity } from './database/entities/automation-node.entity';
import { AutomationRunEntity } from './database/entities/automation-run.entity';
import { AutomationInfoCardEntity } from './database/entities/automation-info-card.entity';
import { AutomationModule } from './modules/automation/automation.module';
import { InspectionModule } from './modules/inspection/inspection.module';
import { InspectionDocsModule } from './modules/inspection-docs/inspection-docs.module';
import { InspectionRepository } from './modules/inspection/infrastructure/inspection.repository';
import { InspectionRescheduleRepository } from './modules/inspection/infrastructure/inspection-reschedule.repository';

const childModuleList = [
  AuthModule,
  LoggerModule,
  AccountModule,
  ProfileModule,
  FacilityTransferModule,
  FacilityModule,
  FacilityShareModule,
  BatchModule,
  IndustryModule,
  InspectionModule,
  InspectionDocsModule,
  ReportModule,
  OverviewModule,
  PenaltyModule,
  OutreachModule,
  FiguresModule,
  FiguresRandomModule,
  DailyWordModule,
  NotifyModule,
  AutomationModule,
  SettingsModule,
  CatalogModule,
  TableColumnModule,
  LocationModule,
];
const repositories = [
  AccountRepository,
  ProfileRepository,
  IndustryRepository,
  FieldRepository,
  RoleRepository,
  FacilityRepository,
  BatchRepository,
  FacilityAppendixRepository,
  ManagementHistoryRepository,
  CommandCenterRepository,
  InspectionRepository,
  InspectionRescheduleRepository,
];
const entityList = [
  AccountEntity,
  ProfileEntity,
  RoleEntity,
  FacilityEntity,
  FacilityPlanImageEntity,
  AppendixEntity,
  FacilityScaleEntity,
  IndustryEntity,
  FieldEntity,
  ManagementHistoryEntity,
  BatchEntity,
  ReportWindowEntity,
  AutomationChainEntity,
  AutomationNodeEntity,
  AutomationRunEntity,
  AutomationInfoCardEntity,
  CoordinatingAgencyEntity,
  InspectionTypeEntity,
  WardEntity,
  CommandCenterEntity,
  InspectionRescheduleEntity,
  InspectionEntity,
  PenaltyEntity,
  OutreachEntity,
  DailyFiguresEntity,
  FiguresRandomSettingsEntity,
  FiguresRandomColumnEntity,
  NotifyChannelEntity,
  NotifyCommandEntity,
  NotifyLinkCodeEntity,
  NotifyLinkEntity,
  NotifyLogEntity,
  NotifyReminderEntity,
  NotifyTemplateEntity,
];

const guardList = [JwtGuard, RoleGuard];
const providerList = [
  AppLoggerProvider,
  TokenAuthProvider,
  AuthContextProvider,
  DataSeederProvider,
  FakeDataProvider, // Fake data provider for seeding initial data
  FacilityExcelReader,
];
const eventSubscriberList = [FacilitySubscriber];
const strategyList = [JwtStrategy];

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [`.env.${process.env.NODE_ENV}`, '.env'],
    }),

    TypeOrmModule.forRootAsync(typeOrmConfigAsync),
    TypeOrmModule.forFeature(entityList),
    ScheduleModule.forRoot(),

    JwtModule.registerAsync(jwtConfigAsync),

    ...childModuleList,

    ProfileModule,

    FacilityModule,
  ],
  controllers: [AppController],
  providers: [
    JwtService,
    ...guardList,
    ...repositories,
    ...providerList,
    ...strategyList,
    TypeOrmSubscriberRegister,
    ...eventSubscriberList,
  ],
  exports: [...repositories, ...providerList],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuthContextMiddleware, HttpLoggerMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
