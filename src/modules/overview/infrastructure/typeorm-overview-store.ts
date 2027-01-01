import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { AutomationRunEntity } from '../../../database/entities/automation-run.entity';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { DailyFiguresEntity } from '../../../database/entities/daily-figures.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import {
  AccountStatus,
  BatchStatus,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { nodeTypes } from '../../automation/domain/automation';
import { latestSchedule } from '../../inspection/infrastructure/inspection-schedule-persistence';
import {
  vietnamDaySql,
  withReportedDay,
} from '../../report/infrastructure/inspection-visit-query';
import type {
  OverviewRange,
  OverviewScope,
  OverviewStore,
} from '../application/overview-port';
import type { OverviewSchedule } from '../domain/overview';

type ActivityCounts = {
  accountId: string;
  today: string | number;
  month: string | number;
};
const reportedDay = vietnamDaySql('inspection.reportedAt');
const penaltyDay = vietnamDaySql('penalty.reportedAt');
const formattedDay = (expression: string) =>
  `DATE_FORMAT(${expression}, '%Y-%m-%d')`;

@Injectable()
export class TypeOrmOverviewStore implements OverviewStore {
  constructor(private readonly dataSource: DataSource) {}

  async openBatch() {
    return (
      (await this.dataSource
        .createQueryBuilder(BatchEntity, 'batch')
        .select('batch.id', 'id')
        .addSelect('batch.name', 'name')
        .where('batch.status = :status', { status: BatchStatus.OPEN })
        .getRawOne<{ id: string; name: string }>()) ?? null
    );
  }

  officers(accountId?: string) {
    const query = this.dataSource
      .createQueryBuilder(AccountEntity, 'account')
      .innerJoin('account.role', 'role')
      .leftJoin('account.profile', 'profile')
      .select('account.id', 'id')
      .addSelect(
        "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', profile.lastName, profile.firstName)), ''), account.username)",
        'name',
      )
      .where('account.status = :status', { status: AccountStatus.ACTIVE })
      .andWhere('role.name = :role', { role: Role.INSPECTION_OFFICER })
      .orderBy('profile.lastName', 'ASC')
      .addOrderBy('profile.firstName', 'ASC')
      .addOrderBy('account.id', 'ASC');
    if (accountId !== undefined)
      query.andWhere('account.id = :accountId', { accountId });
    return query.getRawMany<{ id: string; name: string }>();
  }

  async managed(batchId: string, accountId?: string) {
    const query = this.dataSource
      .createQueryBuilder(ManagementHistoryEntity, 'history')
      .select('history.account', 'accountId')
      .addSelect('history.facilityRecordStatus', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('history.batch = :batchId', { batchId })
      .groupBy('history.account')
      .addGroupBy('history.facilityRecordStatus');
    if (accountId !== undefined)
      query.andWhere('history.account = :accountId', { accountId });
    const rows = await query.getRawMany<{
      accountId: string;
      status: FacilityRecordStatus;
      count: string | number;
    }>();
    return rows.map((row) => ({ ...row, count: Number(row.count) }));
  }

  async schedules(scope: OverviewScope): Promise<OverviewSchedule[]> {
    const query = withReportedDay(
      this.dataSource.createQueryBuilder(InspectionEntity, 'inspection'),
    )
      .innerJoin('inspection.account', 'account')
      .leftJoin('account.profile', 'profile')
      .innerJoin('inspection.facility', 'facility')
      .leftJoin(
        'inspection.inspectionRescheduleList',
        'schedule',
        latestSchedule,
      )
      .select('inspection.id', 'id')
      .addSelect('account.id', 'accountId')
      .addSelect(
        "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', profile.lastName, profile.firstName)), ''), account.username)",
        'officerName',
      )
      .addSelect('facility.name', 'facilityName')
      .addSelect(
        "NULLIF(CONCAT_WS(', ', NULLIF(facility.streetName, ''), NULLIF(facility.neighborhood, ''), NULLIF(facility.ward, '')), '')",
        'address',
      )
      .addSelect(formattedDay('schedule.date'), 'inspectionDay')
      .addSelect('inspection.reportedAt IS NOT NULL', 'reported')
      .addSelect(formattedDay(reportedDay), 'reportedDay')
      .addSelect('inspection.postponedAt IS NOT NULL', 'postponed')
      .where(
        `((inspection.reportedAt IS NULL AND DATE(schedule.date) <= :to) OR ${reportedDay} = :today)`,
        scope,
      )
      .orderBy('inspection.id', 'ASC');
    if (scope.accountId !== undefined)
      query.andWhere('account.id = :accountId', { accountId: scope.accountId });
    const rows = await query.getRawMany<
      Omit<OverviewSchedule, 'reported' | 'postponed' | 'inspectionDay'> & {
        inspectionDay: string | null;
        reported: number | string;
        postponed: number | string;
      }
    >();
    const unique = new Map<string, OverviewSchedule>();
    for (const row of rows)
      unique.set(row.id, {
        ...row,
        inspectionDay: row.inspectionDay ?? '',
        reported: Boolean(Number(row.reported)),
        postponed: Boolean(Number(row.postponed)),
      });
    return [...unique.values()];
  }

  async reportedDays(scope: OverviewScope) {
    const query = withReportedDay(
      this.dataSource.createQueryBuilder(InspectionEntity, 'inspection'),
    )
      .select('inspection.account', 'accountId')
      .addSelect(formattedDay(reportedDay), 'day')
      .addSelect('COUNT(*)', 'count')
      .where(`${reportedDay} BETWEEN :from AND :today`, scope)
      .groupBy('inspection.account')
      .addGroupBy(formattedDay(reportedDay));
    if (scope.accountId !== undefined)
      query.andWhere('inspection.account = :accountId', {
        accountId: scope.accountId,
      });
    return numericDays(await query.getRawMany<RawDayCount>());
  }

  async figuresAccounts(day: string, accountId?: string) {
    const query = this.dataSource
      .createQueryBuilder(DailyFiguresEntity, 'figures')
      .select('figures.officerId', 'accountId')
      .where('figures.day = :day', { day })
      .andWhere('figures.officerId IS NOT NULL');
    if (accountId !== undefined)
      query.andWhere('figures.officerId = :accountId', { accountId });
    return (await query.getRawMany<{ accountId: string }>()).map(
      (row) => row.accountId,
    );
  }

  async outreach(scope: OverviewScope) {
    const query = this.dataSource
      .createQueryBuilder(OutreachEntity, 'outreach')
      .select('outreach.officerId', 'accountId')
      .addSelect(
        'SUM(CASE WHEN outreach.day = :today THEN 1 ELSE 0 END)',
        'today',
      )
      .addSelect('COUNT(*)', 'month')
      .where('outreach.day BETWEEN :monthStart AND :today', {
        monthStart: `${scope.today.slice(0, 7)}-01`,
        today: scope.today,
      })
      .andWhere('outreach.officerId IS NOT NULL')
      .groupBy('outreach.officerId');
    if (scope.accountId !== undefined)
      query.andWhere('outreach.officerId = :accountId', {
        accountId: scope.accountId,
      });
    return (await query.getRawMany<ActivityCounts>()).map(numericActivity);
  }

  async registeredDays({ accountId, from, to }: OverviewRange) {
    const day = formattedDay('schedule.date');
    const query = this.dataSource
      .createQueryBuilder(InspectionEntity, 'inspection')
      .innerJoin(
        'inspection.inspectionRescheduleList',
        'schedule',
        latestSchedule,
      )
      .select('inspection.account', 'accountId')
      .addSelect(day, 'day')
      .addSelect('COUNT(DISTINCT inspection.id)', 'count')
      .where('DATE(schedule.date) BETWEEN :from AND :to', { from, to })
      .groupBy('inspection.account')
      .addGroupBy(day);
    if (accountId !== undefined)
      query.andWhere('inspection.account = :accountId', { accountId });
    return numericDays(await query.getRawMany<RawDayCount>());
  }

  async penaltyDays({ accountId, from, to }: OverviewRange) {
    const query = withReportedDay(
      this.dataSource.createQueryBuilder(InspectionEntity, 'inspection'),
    )
      .innerJoin(PenaltyEntity, 'penalty', 'penalty.id = inspection.penalty')
      .select('inspection.account', 'accountId')
      .addSelect(formattedDay(penaltyDay), 'day')
      .addSelect('COUNT(*)', 'count')
      .where(`${penaltyDay} BETWEEN :from AND :to`, { from, to })
      .groupBy('inspection.account')
      .addGroupBy(formattedDay(penaltyDay));
    if (accountId !== undefined)
      query.andWhere('inspection.account = :accountId', { accountId });
    return numericDays(await query.getRawMany<RawDayCount>());
  }

  async automation(day: string) {
    const rows = await this.dataSource
      .createQueryBuilder(AutomationRunEntity, 'run')
      .where('run.day = :day', { day })
      .getMany();
    return nodeTypes.map((type) => {
      const row = rows.find((run) => run.type === type);
      return {
        type,
        status: row?.status ?? 'not_run',
        at: (row?.finishedAt ?? row?.startedAt)?.toISOString() ?? null,
      };
    });
  }
}

type RawDayCount = { accountId: string; day: string; count: string | number };

function numericDays(rows: RawDayCount[]) {
  return rows.map((row) => ({ ...row, count: Number(row.count) }));
}

function numericActivity(row: ActivityCounts) {
  return {
    accountId: row.accountId,
    today: Number(row.today),
    month: Number(row.month),
  };
}
