import {
  Global,
  Module,
  RequestMethod,
  MiddlewareConsumer,
} from '@nestjs/common';
import { JwtGuard } from './common/guard/jwt.guard';
import { RoleGuard } from './common/guard/role.guard';
import { AppLoggerProvider } from './provider/logger.provider';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './module/auth/auth.module';
import { AuthController } from './module/auth/auth.controller';
import { AuthService } from './module/auth/auth.service';
import { AccountRepository } from './repository/auth.repository';
import { IndustryRepository } from './repository/industry.repository';
import { typeOrmConfigAsync } from './common/config/typeorm.config';
import { ConfigModule } from '@nestjs/config';
import { ProfileRepository } from './repository/profile.repository';
import { AccountEntity } from './entity/account.entity';
import { ProfileEntity } from './entity/profile.entity';
import { LoggerModule } from './module/logger.module';
import { HttpLoggerMiddleware } from './common/middleware/http-logger.middleware';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { jwtConfigAsync } from './common/config/jwt.config';
import { TokenAuthProvider } from './provider/token-auth.provider';
import { JwtStrategy } from './common/strategy/jwt.strategy';
import { AuthContextProvider } from './provider/auth-context.provider';
import { RoleEntity } from './entity/role.entity';
import { DataSeederProvider } from './init/data.init';
import { AccountService } from './module/account/account.service';
import { AccountModule } from './module/account/account.module';
import { ProfileModule } from './module/profile/profile.module';
import { RoleRepository } from './repository/role.repository';
import { FacilityEntity } from './entity/facility.entity';
import { FacilityModule } from './module/facility/facility.module';
import { AppendixEntity } from './entity/appendix.entity';
import { FacilityScaleEntity } from './entity/facility-scale.entity';
import { IndustryEntity } from './entity/industry.entity';
import { FieldEntity } from './entity/field.entity';
import { FacilityRepository } from './repository/facility.repository';
import { FieldRepository } from './repository/field.repository';
import { ManagementHistoryEntity } from './entity/management-history.entity';
import { BatchEntity } from './entity/batch.entity';
import { BatchRepository } from './repository/batch.repository';
import { BatchModule } from './module/batch/batch.module';
import { FacilityAppendixRepository } from './repository/facility-appendix.repository';
import { DataSource } from 'typeorm/browser/data-source/index.js';
import { FacilitySubscriber } from './entity/event/facility.event';
import { TypeOrmSubscriberRegister } from './entity/event/subscriber.event';
import { FakeDataProvider } from './init/fake.init';
import { IndustryModule } from './module/industry/industry.module';
import { ExcelProvider } from './provider/excel.provider';
import { ManagementHistoryRepository } from './repository/management-history.repository';
import { CommandCenterEntity } from './entity/command-center.entity';
import { CommandCenterRepository } from './repository/command-center.repository';
import { InspectionRescheduleEntity } from './entity/inspection-reschedule.entity';
import { InspectionEntity } from './entity/inspection.entity';
import { PenaltyViolationEntity } from './entity/penalty-violen.entity';
import { PenaltyEntity } from './entity/penalty.entity';
import { InspectionModule } from './module/inspection/inspection.module';
import { InspectionRepository } from './repository/inspection.repository';
import { InspectionRescheduleRepository } from './repository/inspection-reschedule.repository';
import { InspectionReportEntity } from './entity/inspection-report.entity';
import { InspectionReportRepository } from './repository/inspection-report.repository';

const childModuleList = [
  AuthModule,
  LoggerModule,
  AccountModule,
  ProfileModule,
  FacilityModule,
  BatchModule,
  IndustryModule,
  InspectionModule,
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
  InspectionReportRepository,
];
const entityList = [
  AccountEntity,
  ProfileEntity,
  RoleEntity,
  FacilityEntity,
  AppendixEntity,
  FacilityScaleEntity,
  IndustryEntity,
  FieldEntity,
  ManagementHistoryEntity,
  BatchEntity,
  CommandCenterEntity,
  InspectionRescheduleEntity,
  InspectionEntity,
  InspectionReportEntity,
  PenaltyEntity,
  PenaltyViolationEntity,
];

const guardList = [JwtGuard, RoleGuard];
const providerList = [
  AppLoggerProvider,
  TokenAuthProvider,
  AuthContextProvider,
  DataSeederProvider,
  FakeDataProvider, // Fake data provider for seeding initial data
  ExcelProvider,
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
    // type orm
    TypeOrmModule.forRootAsync(typeOrmConfigAsync),
    TypeOrmModule.forFeature(entityList),
    // jwt module
    JwtModule.registerAsync(jwtConfigAsync),

    ...childModuleList,

    ProfileModule,

    FacilityModule,
  ],
  controllers: [AppController],
  providers: [
    JwtService,
    ...guardList,
    // ...serviceList,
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
      .apply(HttpLoggerMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
