import { officerRole } from './inspection-schedule-persistence';
import { Injectable } from '@nestjs/common';

import { AccountStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';

import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { InspectionRepository } from './inspection.repository';
import { type Actor } from '../domain/inspection-schedule';
import {
  type ImportCommand,
  type InspectionListQuery,
  type StatisticsQuery,
  type InspectionReport,
  type InspectionStore,
} from '../application/inspection-port';
import { inspectionDay, scheduleDay } from './inspection-clock';

import { fullName, lastUpdateOf } from '../../../shared/domain/last-update';

import { scheduleWrites } from './inspection-schedule-writes';
import { importSchedules } from './inspection-import';
import { saveReport } from './inspection-report';
@Injectable()
export class TypeOrmInspectionStore implements InspectionStore {
  constructor(
    private readonly inspections: InspectionRepository,
    private readonly batches: BatchRepository,
  ) {
    const writes = scheduleWrites(inspections);
    this.register = writes.register;
    this.updateSchedule = writes.updateSchedule;
    this.deleteSchedule = writes.deleteSchedule;
  }

  async findRegistrationBatch() {
    const batch = await this.batches.findOpenBatch();
    return batch ? { id: batch.id, name: batch.name } : null;
  }

  async statistics(query: StatisticsQuery) {
    const inspections = await this.inspections.getScheduleStatistics(query);
    return inspections.map((inspection) =>
      statisticsRow(inspection, latestDate(inspection)),
    );
  }

  async officers() {
    const accounts = await this.inspections.manager.find(AccountEntity, {
      where: {
        status: AccountStatus.ACTIVE,
        roles: officerRole,
      },
      relations: { profile: true },
      select: { id: true, profile: { firstName: true, lastName: true } },
      order: { profile: { lastName: 'ASC', firstName: 'ASC' } },
    });
    return accounts.map((account) => ({
      id: account.id,
      fullName: fullName(account) ?? '',
    }));
  }

  async list(query: InspectionListQuery, today: string) {
    const [inspections, totalItems] =
      await this.inspections.getInspectionScheduleList(query, today);
    const schedules = inspections.map((inspection) => {
      const { id, name, streetName, neighborhood, ward } = inspection.facility;
      const latest = latestDate(inspection);
      return {
        id: inspection.id,
        facility: {
          id,
          name,
          streetName,
          neighborhood,
          ward,
          pc07RecordCode: inspection.facility.pc07RecordCode ?? null,
        },
        lastUpdate: lastUpdateOf(inspection),
        result: inspection.reportedAt
          ? {
              inspectedOn: inspection.inspectedOn ?? null,
              facilityStatus: inspection.facilityStatus,
              hasInsurance: inspection.hasInsurance ?? false,
              guidelineCount: inspection.guidelineCount ?? 0,
              note: inspection.note ?? null,
            }
          : null,
        type: inspection.type,
        registrationNote: inspection.registrationNote ?? null,
        inspectionDate: latest,
        ...statisticsRow(inspection, latest),
        hasPenalty: Boolean(inspection.penalty),
      };
    });
    return { schedules, totalItems };
  }

  readonly register: InspectionStore['register'];
  readonly updateSchedule: InspectionStore['updateSchedule'];
  readonly deleteSchedule: InspectionStore['deleteSchedule'];
  importSchedules(actor: Actor, command: ImportCommand) {
    return importSchedules(this.inspections, actor, command);
  }
  saveReport(actorId: string, report: InspectionReport, today: string) {
    return saveReport(this.inspections, actorId, report, today);
  }
}
function latestDate(inspection: InspectionEntity) {
  const dates = inspection.inspectionRescheduleList.map((entry) => entry.date);
  const latest = dates.reduce<Date | undefined>(
    (latest, date) => (!latest || date > latest ? date : latest),
    undefined,
  );
  return latest;
}

function statisticsRow(inspection: InspectionEntity, latest: Date | undefined) {
  return {
    inspectionDay: latest ? scheduleDay(latest) : null,
    accountId: inspection.account.id,
    officerName: fullName(inspection.account) ?? '',
    postponed: Boolean(inspection.postponedAt),
    reportedDay: inspection.reportedAt
      ? inspectionDay(inspection.reportedAt)
      : null,
    reported: Boolean(inspection.reportedAt),
  };
}
