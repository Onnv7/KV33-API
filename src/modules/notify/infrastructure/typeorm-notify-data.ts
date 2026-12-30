import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { DiskReportStorage } from '../../daily-word/infrastructure/disk-report-storage';
import { TypeOrmDailyWordData } from '../../daily-word/infrastructure/typeorm-daily-word-data';
import { queryOutreachSummary } from '../../outreach/infrastructure/outreach-queries';
import { queryPenaltySummary } from '../../penalty/infrastructure/penalty-queries';
import {
  countNotificationInspections,
  queryNotificationPendingOfficers,
  queryNotificationSchedule,
  queryPending,
  rawFlag,
} from '../../report/infrastructure/report-queries';
import type { NotifyData, Visit } from '../application/notify-ports';
import { accountOf } from './typeorm-notify-store';

@Injectable()
export class TypeOrmNotifyData implements NotifyData {
  constructor(
    private readonly database: DataSource,
    private readonly reports: DiskReportStorage,
    private readonly dailyWord: TypeOrmDailyWordData,
  ) {}

  sources() {
    return this.dailyWord.sources();
  }

  load(range: { from: string; to: string }) {
    return this.dailyWord.load(range);
  }

  async account(id: string) {
    const account = await this.database.manager.findOne(AccountEntity, {
      where: { id },
      relations: { profile: true, role: true },
    });
    return account ? accountOf(account) : null;
  }

  async schedule(officerId: string, from: string, to: string) {
    const rows = await queryNotificationSchedule(this.database.manager, {
      officerId: [officerId],
      from,
      to,
    });
    return rows
      .filter((row) => !rawFlag(row.postponed))
      .map(({ name, ward, type }) => ({ name, ward, type }));
  }

  pending(officerId: string, today: string) {
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      const visits: Visit[] = [];
      const pageSize = 250;
      for (let page = 1; ; page++) {
        const { items, totalItems } = await queryPending(
          manager,
          { page, pageSize, officerId: [officerId] },
          today,
        );
        for (const row of items) {
          visits.push({
            name: row.facility.name,
            ward: row.facility.ward,
            type: row.type.name,
          });
        }
        if (!items.length || page * pageSize >= totalItems) return visits;
      }
    });
  }

  pendingOfficers(today: string) {
    return queryNotificationPendingOfficers(this.database.manager, today);
  }

  dailyStats(today: string) {
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      const range = { from: today, to: today };
      const [inspections, penalty, outreach] = await Promise.all([
        countNotificationInspections(manager, today),
        queryPenaltySummary(manager, range),
        queryOutreachSummary(manager, range),
      ]);
      const fineColumns = penalty.sumColumns.filter(
        ({ type }) => type === 'MONEY',
      );
      const fine = fineColumns.reduce(
        (total, { id }) => total + (penalty.sums[id] ?? 0),
        0,
      );
      return {
        inspections,
        penalties: penalty.penalties,
        fine,
        outreach: outreach.totals.rows,
      };
    });
  }

  async todayWord(today: string) {
    const reports = await this.reports.list(today);
    return reports.find(({ reportDate }) => reportDate === today)?.id ?? null;
  }
}
