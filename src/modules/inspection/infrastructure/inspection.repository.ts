import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, Repository, DataSource } from 'typeorm';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionStatus } from '../../../shared/domain/enums';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import type {
  StatisticsQuery,
  InspectionListQuery,
} from '../application/inspection-port';
import { applyScheduleFilters, applyScheduleSort } from './schedule-list-query';

@Injectable()
export class InspectionRepository extends Repository<InspectionEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(InspectionEntity, dataSource.createEntityManager());
  }

  private scheduleQuery({ accountId, from, to }: Partial<StatisticsQuery>) {
    const qb = this.createQueryBuilder('inspection')
      .leftJoinAndSelect('inspection.account', 'account')
      .leftJoinAndSelect('account.profile', 'profile')
      .leftJoinAndSelect('inspection.inspectionRescheduleList', 'reschedule');

    const latestDateSubquery = qb
      .subQuery()
      .select('MAX(r.date)')
      .from(InspectionRescheduleEntity, 'r')
      .where('r.inspection = inspection.id')
      .getQuery();

    qb.addSelect(latestDateSubquery, 'latestDate');

    if (accountId?.trim()) {
      qb.andWhere('account.id = :accountId', {
        accountId: accountId.trim(),
      });
    }

    if (from) {
      qb.andWhere(`DATE(${latestDateSubquery}) >= DATE(:from)`, { from });
    }

    if (to) {
      qb.andWhere(`DATE(${latestDateSubquery}) <= DATE(:to)`, { to });
    }

    return { qb, latestDateSubquery };
  }
  getScheduleStatistics(query: StatisticsQuery) {
    return this.scheduleQuery(query)
      .qb.select([
        'inspection.id',
        'inspection.reportedAt',
        'inspection.postponedAt',
        'account.id',
        'profile.firstName',
        'profile.lastName',
        'reschedule.id',
        'reschedule.date',
      ])
      .getMany();
  }

  async getInspectionScheduleList(query: InspectionListQuery, today: string) {
    const {
      page,
      pageSize,
      accountId,
      key,
      from,
      to,
      statuses: statusList,
      newestFirst,
      ids,
    } = query;
    const { qb, latestDateSubquery } = this.scheduleQuery({
      accountId,
      from,
      to,
    });
    if (ids)
      qb.andWhere('inspection.id IN (:...ids)', {
        ids: ids.length ? ids : [''],
      });
    qb.leftJoinAndSelect('inspection.editedBy', 'editor')
      .leftJoinAndSelect('editor.profile', 'editorProfile')
      .leftJoinAndSelect('inspection.facility', 'facility')
      .leftJoinAndSelect('inspection.penalty', 'penalty')
      .innerJoinAndSelect('inspection.type', 'type');
    if (key?.trim()) {
      qb.andWhere(
        new Brackets((search) => {
          search
            .where('facility.name LIKE :key')
            .orWhere('facility.pc07RecordCode LIKE :key');
          if (!newestFirst) search.orWhere('account.username LIKE :key');
        }),
        { key: `%${key.trim()}%` },
      );
    }

    const pending =
      'inspection.reportedAt IS NULL AND inspection.postponedAt IS NULL';

    if (statusList?.length) {
      const statusConditions: string[] = [];
      const statusParameters: Record<string, unknown> = {};

      if (statusList.includes(InspectionStatus.REPORTED)) {
        statusConditions.push('inspection.reportedAt IS NOT NULL');
      }

      if (statusList.includes(InspectionStatus.UPCOMING)) {
        statusConditions.push(
          `(${pending} AND DATE(${latestDateSubquery}) > :today)`,
        );
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionStatus.DUE_TODAY)) {
        statusConditions.push(
          `(${pending} AND DATE(${latestDateSubquery}) = :today)`,
        );
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionStatus.OVERDUE)) {
        statusConditions.push(
          `(${pending} AND DATE(${latestDateSubquery}) < :today)`,
        );
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionStatus.RESCHEDULED)) {
        statusConditions.push(
          `(inspection.reportedAt IS NULL AND inspection.postponedAt IS NOT NULL)`,
        );
      }

      if (statusConditions.length) {
        qb.andWhere(`(${statusConditions.join(' OR ')})`, statusParameters);
      }
    }

    await applyScheduleFilters(qb, this.manager, query);
    await applyScheduleSort(qb, this.manager, query, latestDateSubquery, today);
    return qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
  }
}
