import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InspectionEntity } from '../entity/inspection.entity';
import { InspectionScheduleStatus } from '../common/constant/enum.constant';
import { InspectionRescheduleEntity } from '../entity/inspection-reschedule.entity';
import { AppError } from '../common/model/response-api.model';
import { ErrorResponseData } from '../common/constant/response.constant';

@Injectable()
export class InspectionRepository extends Repository<InspectionEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(InspectionEntity, dataSource.createEntityManager());
  }

  getInspectionScheduleList(
    page: number,
    size: number,
    account?: string,
    key?: string,
    from?: string,
    to?: string,
    statusList?: InspectionScheduleStatus[],
  ) {
    const qb = this.createQueryBuilder('inspection')
      .leftJoinAndSelect('inspection.facility', 'facility')
      .leftJoinAndSelect('inspection.account', 'account')
      .leftJoinAndSelect('account.profile', 'profile')
      .leftJoinAndSelect('inspection.penalty', 'penalty')
      .leftJoinAndSelect('inspection.inspectionRescheduleList', 'reschedule');

    const latestDateSubquery = qb
      .subQuery()
      .select('MAX(r.date)')
      .from(InspectionRescheduleEntity, 'r')
      .where('r.inspection = inspection.id')
      .getQuery();

    qb.addSelect(latestDateSubquery, 'latestDate');

    if (account?.trim()) {
      qb.andWhere('account.id = :accountId', {
        accountId: account.trim(),
      });
    }

    if (key?.trim()) {
      qb.andWhere('account.username LIKE :key', {
        key: `%${key.trim()}%`,
      });
    }

    if (from) {
      qb.andWhere(`DATE(${latestDateSubquery}) >= DATE(:from)`, { from });
    }

    if (to) {
      qb.andWhere(`DATE(${latestDateSubquery}) <= DATE(:to)`, { to });
    }

    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');

    if (statusList?.length) {
      const statusConditions: string[] = [];
      const statusParameters: Record<string, unknown> = {};

      if (statusList.includes(InspectionScheduleStatus.REPORTED)) {
        statusConditions.push('inspection.reportedAt IS NOT NULL');
      }

      if (statusList.includes(InspectionScheduleStatus.UPCOMING)) {
        statusConditions.push(`DATE(${latestDateSubquery}) > :today`);
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionScheduleStatus.DUE_TODAY)) {
        statusConditions.push(`DATE(${latestDateSubquery}) = :today`);
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionScheduleStatus.OVERDUE)) {
        statusConditions.push(`DATE(${latestDateSubquery}) < :today`);
        statusParameters.today = today;
      }

      if (statusList.includes(InspectionScheduleStatus.RESCHEDULED)) {
        statusConditions.push(`(
      SELECT COUNT(*)
      FROM inspection_reschedule r
      WHERE r.inspection_id = inspection.id
    ) >= 2`);
      }

      if (statusConditions.length) {
        qb.andWhere(`(${statusConditions.join(' OR ')})`, statusParameters);
      }
    }

    return qb
      .orderBy('latestDate', 'ASC')
      .skip((page - 1) * size)
      .take(size)
      .getManyAndCount();
  }

  async findInspectionOrFail(inspectionId: string) {
    const inspection = await this.createQueryBuilder('inspection')
      .leftJoinAndSelect('inspection.account', 'account')
      .where('inspection.id = :inspectionId', { inspectionId })
      .getOne();

    if (!inspection) {
      throw new AppError(ErrorResponseData.INSPECTION_NOT_FOUND);
    }

    return inspection;
  }
}
