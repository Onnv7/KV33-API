import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  TypeOrmModuleAsyncOptions,
  TypeOrmModuleOptions,
} from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  DB_DATABASE_ENV,
  DB_HOST_ENV,
  DB_PASSWORD_ENV,
  DB_PORT_ENV,
  DB_USERNAME_ENV,
} from '../constant/config.constant';
import { FacilitySubscriber } from '../../entity/event/facility.event';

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
      synchronize: true,
      // subscribers: [FacilitySubscriber],
      // dropSchema: process.env.NODE_ENV === 'development',
    };
  }
}

export const typeOrmConfigAsync: TypeOrmModuleAsyncOptions = {
  imports: [ConfigModule],

  useFactory: async (
    configService: ConfigService,
  ): Promise<TypeOrmModuleOptions> => TypeOrmConfig.getOrmConfig(configService),

  inject: [ConfigService],
};
