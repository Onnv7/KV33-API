import { Injectable } from '@nestjs/common';
import { In, IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import {
  AccountStatus,
  BatchStatus,
} from '../../../common/constant/enum.constant';
import { AccountEntity } from '../../../entity/account.entity';
import { BatchEntity } from '../../../entity/batch.entity';
import { FacilityEntity } from '../../../entity/facility.entity';
import { InspectionEntity } from '../../../entity/inspection.entity';
import { BatchRepository } from '../../../repository/batch.repository';
import { InspectionRepository } from '../../../repository/inspection.repository';
import { resolveInspectedOn } from '../domain/inspection-schedule';
import {
  InspectionError,
  type InspectionListQuery,
  type InspectionReport,
  type InspectionStore,
  type RegistrationCommand,
} from '../application/inspection-port';
import { inspectionDay } from './inspection-clock';

@Injectable()
export class TypeOrmInspectionStore implements InspectionStore {
  constructor(
    private readonly inspections: InspectionRepository,
    private readonly batches: BatchRepository,
  ) {}

  async findRegistrationBatch() {
    const batch = await this.batches.findOpenBatch();
    return batch ? { id: batch.id, name: batch.name } : null;
  }

  async list(query: InspectionListQuery, today: string) {
    const [inspections, totalItems] =
      await this.inspections.getInspectionScheduleList(query, today);
    const schedules = inspections.map((inspection) => {
      const { id, name, streetName, neighborhood, ward } = inspection.facility;
      const dates = inspection.inspectionRescheduleList.map(
        (entry) => entry.date,
      );
      const latest = dates.reduce<Date | undefined>(
        (latest, date) => (!latest || date > latest ? date : latest),
        undefined,
      );
      return {
        id: inspection.id,
        facility: { id, name, streetName, neighborhood, ward },
        type: inspection.type,
        registrationNote: inspection.registrationNote ?? null,
        inspectionDate: latest,
        inspectionDay: latest ? inspectionDay(latest) : null,
        rescheduleCount: dates.length,
        reported: Boolean(inspection.reportedAt),
      };
    });
    return { schedules, totalItems };
  }

  async register({ accountId, type, entries }: RegistrationCommand) {
    await this.inspections.manager.transaction(async (manager) => {
      // Serialize registrations for the same account.
      const account = await this.lockActiveAccount(manager, accountId);
      const batch = await manager.findOne(BatchEntity, {
        where: { status: BatchStatus.OPEN },
        lock: { mode: 'pessimistic_read' },
      });
      if (!batch) throw new InspectionError('batch-closed');

      const facilityIds = [
        ...new Set(entries.map(({ facilityId }) => facilityId)),
      ];
      const facilities = await manager.find(FacilityEntity, {
        where: {
          id: In(facilityIds),
          isDeleted: false,
          managementHistoryList: { batch: { id: batch.id } },
        },
      });
      const eligibleIds = new Set(facilities.map(({ id }) => id));
      if (facilityIds.some((id) => !eligibleIds.has(id))) {
        throw new InspectionError('facility-unavailable');
      }

      const repository = manager.getRepository(InspectionEntity);
      for (const { facilityId, day, note } of entries) {
        const duplicate = await repository
          .createQueryBuilder('inspection')
          .innerJoin('inspection.inspectionRescheduleList', 'schedule')
          .where('inspection.account = :accountId', { accountId })
          .andWhere('inspection.facility = :facilityId', { facilityId })
          .andWhere('DATE(schedule.date) = :day', { day })
          .getExists();
        if (duplicate) throw new InspectionError('duplicate');
        await repository.save(
          repository.create({
            account,
            facility: { id: facilityId },
            type,
            registrationNote: note,
            inspectionRescheduleList: [{ date: new Date(`${day}T00:00:00`) }],
          }),
        );
      }
    });
  }

  async saveReport(
    {
      accountId,
      inspectionId,
      inspectedOn: requestedDay,
      hasInsurance,
      facilityStatus,
      guidelineCount,
      note,
    }: InspectionReport,
    today: string,
  ) {
    await this.inspections.manager.transaction(async (manager) => {
      await this.lockActiveAccount(manager, accountId);
      const inspection = await manager.findOne(InspectionEntity, {
        where: { id: inspectionId, account: { id: accountId } },
        relations: { facility: true, inspectionRescheduleList: true },
      });
      if (!inspection) throw new InspectionError('inspection-not-found');

      const scheduled = inspection.inspectionRescheduleList
        .map(({ date }) => inspectionDay(date))
        .sort()
        .at(-1);
      const inspectedOn = resolveInspectedOn(
        requestedDay ?? inspection.inspectedOn,
        scheduled ?? null,
        today,
      );
      if (!inspectedOn) throw new InspectionError('invalid-date');

      // Serialize reports for one facility so the newest visit decides its status.
      const facility = await manager.findOne(FacilityEntity, {
        where: { id: inspection.facility.id },
        lock: { mode: 'pessimistic_write' },
      });
      await manager.update(
        InspectionEntity,
        { id: inspectionId },
        {
          hasInsurance,
          facilityStatus,
          guidelineCount,
          note,
          inspectedOn,
          reportedAt: inspection.reportedAt ?? new Date(),
        },
      );
      const newerVisit = await manager.existsBy(InspectionEntity, {
        id: Not(inspectionId),
        facility: { id: facility.id },
        reportedAt: Not(IsNull()),
        inspectedOn: MoreThan(inspectedOn),
      });
      if (!newerVisit && facility.facilityStatus !== facilityStatus) {
        facility.facilityStatus = facilityStatus;
        await manager.save(facility);
      }
    });
  }

  private async lockActiveAccount(manager: EntityManager, accountId: string) {
    const account = await manager.findOne(AccountEntity, {
      where: { id: accountId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!account) throw new InspectionError('account-not-found');
    if (account.status !== AccountStatus.ACTIVE) {
      throw new InspectionError('account-inactive');
    }
    return account;
  }
}
