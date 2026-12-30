import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { DailyFiguresEntity } from '../../../database/entities/daily-figures.entity';
import { FiguresReminderSlotEntity } from '../../../database/entities/figures-reminder-slot.entity';
import { FiguresReminderEntity } from '../../../database/entities/figures-reminder.entity';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import type { FiguresReminderStore } from '../application/figures-reminder-service';
import {
  defaultFiguresReminder,
  hasFigures,
  type FiguresReminderRun,
  type FiguresReminderSettings,
} from '../domain/figures-reminder';
import { accountOf } from './typeorm-notify-store';

const id = 1;

@Injectable()
export class TypeOrmFiguresReminderStore implements FiguresReminderStore {
  constructor(private readonly database: DataSource) {}

  private row() {
    return this.database.manager.findOneBy(FiguresReminderEntity, { id });
  }

  async settings() {
    const row = await this.row();
    if (!row) return { ...defaultFiguresReminder };
    const { enabled, times, skipWeekends, adminSummary } = row;
    return {
      enabled,
      times: times ?? [...defaultFiguresReminder.times],
      skipWeekends,
      adminSummary,
    };
  }

  async save(actorId: string, settings: FiguresReminderSettings) {
    await this.database.manager.save(FiguresReminderEntity, {
      id,
      ...settings,
      editedBy: { id: actorId },
    });
  }

  async lastRun() {
    const row = await this.row();
    return row?.lastRunAt && row.lastResult
      ? { at: row.lastRunAt, result: row.lastResult }
      : null;
  }

  async record({ at, result }: FiguresReminderRun) {
    await this.database.manager.upsert(
      FiguresReminderEntity,
      { id, lastRunAt: at, lastResult: result },
      ['id'],
    );
  }

  async claim(day: string, time: string) {
    const inserted = await this.database.manager
      .createQueryBuilder()
      .insert()
      .into(FiguresReminderSlotEntity)
      .values({ day, time })
      .orIgnore()
      .updateEntity(false)
      .execute();
    return (inserted.raw as { affectedRows: number }).affectedRows === 1;
  }

  async missingOfficers(day: string) {
    const [officers, rows] = await Promise.all([
      this.database.manager.find(AccountEntity, {
        where: {
          status: AccountStatus.ACTIVE,
          role: { name: Role.INSPECTION_OFFICER },
        },
        relations: { profile: true, role: true },
        order: { username: 'ASC' },
      }),
      this.database.manager.findBy(DailyFiguresEntity, { day }),
    ]);
    const entered = new Set(
      rows
        .filter((row) => hasFigures(row.customValues))
        .map((row) => row.officerId),
    );
    return officers
      .filter((officer) => !entered.has(officer.id))
      .map(accountOf)
      .map(({ id, name }) => ({ id, name }));
  }
}
