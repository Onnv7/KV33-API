import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FRONTEND_URL_ENV,
  JWT_ACCESS_TOKEN_SECRET_ENV,
  NOTIFY_LINK_SECRET_ENV,
  PUBLIC_URL_ENV,
} from '../../config/env.constant';
import { DailyWordModule } from '../daily-word/daily-word.module';
import { ReportService } from '../report/application/report-service';
import { ReportModule } from '../report/report.module';
import { FiguresReminderService } from './application/figures-reminder-service';
import { NotifyDelivery } from './application/notify-delivery';
import { NotifyRenderer } from './application/notify-renderer';
import { NotifyRuntime } from './application/notify-runtime';
import { NotifyService } from './application/notify-service';
import { baseUrl } from './domain/notify-settings';
import { NotifyScheduler } from './infrastructure/notify-scheduler';
import { TypeOrmFiguresReminderStore } from './infrastructure/typeorm-figures-reminder-store';
import { TypeOrmNotifyData } from './infrastructure/typeorm-notify-data';
import { TypeOrmNotifyStore } from './infrastructure/typeorm-notify-store';
import { ZaloChannel } from './infrastructure/zalo-channel';
import { FiguresReminderController } from './presentation/figures-reminder.controller';
import { NotifyController } from './presentation/notify.controller';
import { NotifyMeController } from './presentation/notify-me.controller';
import { NotifyPublicController } from './presentation/notify-public.controller';

@Module({
  imports: [DailyWordModule, ReportModule],
  controllers: [
    NotifyController,
    NotifyMeController,
    NotifyPublicController,
    FiguresReminderController,
  ],
  exports: [TypeOrmNotifyStore, TypeOrmFiguresReminderStore],
  providers: [
    TypeOrmNotifyStore,
    TypeOrmNotifyData,
    NotifyScheduler,
    TypeOrmFiguresReminderStore,
    {
      provide: FiguresReminderService,
      inject: [
        TypeOrmFiguresReminderStore,
        TypeOrmNotifyStore,
        NotifyDelivery,
        ReportService,
        ConfigService,
      ],
      useFactory: (
        reminders: TypeOrmFiguresReminderStore,
        store: TypeOrmNotifyStore,
        delivery: NotifyDelivery,
        reports: ReportService,
        config: ConfigService,
      ) => {
        const logger = new Logger(FiguresReminderService.name);
        const siteUrl =
          config.get<string>(FRONTEND_URL_ENV)?.trim() ||
          'http://localhost:3000';
        return new FiguresReminderService(
          reminders,
          store,
          delivery,
          () => reports.window(),
          siteUrl.replace(/\/+$/, ''),
          (message) => logger.warn(message),
        );
      },
    },
    { provide: ZaloChannel, useFactory: () => new ZaloChannel() },
    {
      provide: NotifyRenderer,
      inject: [TypeOrmNotifyData, ConfigService],
      useFactory: (data: TypeOrmNotifyData, config: ConfigService) => {
        const value = config.get<string>(PUBLIC_URL_ENV)?.trim();
        const url = baseUrl(value, false);
        if (value && !url)
          throw new Error('PUBLIC_URL phải là URL HTTP hoặc HTTPS hợp lệ.');
        const secret =
          config.get<string>(NOTIFY_LINK_SECRET_ENV)?.trim() ||
          config.getOrThrow<string>(JWT_ACCESS_TOKEN_SECRET_ENV);
        return new NotifyRenderer(data, url, secret);
      },
    },
    {
      provide: NotifyDelivery,
      inject: [TypeOrmNotifyStore, ZaloChannel],
      useFactory: (store: TypeOrmNotifyStore, channel: ZaloChannel) =>
        new NotifyDelivery(store, channel),
    },
    {
      provide: NotifyService,
      inject: [
        TypeOrmNotifyStore,
        ZaloChannel,
        TypeOrmNotifyData,
        NotifyRenderer,
        NotifyDelivery,
      ],
      useFactory: (
        store: TypeOrmNotifyStore,
        channel: ZaloChannel,
        data: TypeOrmNotifyData,
        renderer: NotifyRenderer,
        delivery: NotifyDelivery,
      ) => new NotifyService(store, channel, data, renderer, delivery),
    },
    {
      provide: NotifyRuntime,
      inject: [
        TypeOrmNotifyStore,
        ZaloChannel,
        TypeOrmNotifyData,
        NotifyRenderer,
        NotifyDelivery,
      ],
      useFactory: (
        store: TypeOrmNotifyStore,
        channel: ZaloChannel,
        data: TypeOrmNotifyData,
        renderer: NotifyRenderer,
        delivery: NotifyDelivery,
      ) => {
        const logger = new Logger(NotifyRuntime.name);
        return new NotifyRuntime(
          store,
          channel,
          data,
          renderer,
          delivery,
          (message) => logger.warn(message),
        );
      },
    },
  ],
})
export class NotifyModule {}
