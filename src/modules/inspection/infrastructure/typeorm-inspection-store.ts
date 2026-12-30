import { recordedFacilityStatus } from '../../table-column/domain/facility-status';
import {
  visibleColumns,
  visibleValues,
} from '../../table-column/infrastructure/column-filters';
import {
  isSourceColumn,
  type CustomValues,
  type TableColumn,
} from '../../table-column/domain/table-column';
import {
  addFacilitySourceSelects,
  withFacilitySourceValues,
} from '../../report/infrastructure/facility-source-values';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import type { EntityManager } from 'typeorm';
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
  type InspectionStore,
} from '../application/inspection-port';
import { inspectionDay, scheduleDay } from './inspection-clock';

import { fullName, lastUpdateOf } from '../../../shared/domain/last-update';

import { scheduleWrites } from './inspection-schedule-writes';
import { importSchedules } from './inspection-import';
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
        role: officerRole,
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
    const columns = await visibleColumns(this.inspections.manager, 'facility');
    const scheduleColumns = await visibleColumns(
      this.inspections.manager,
      'schedule',
      true,
    );
    const sources = await facilitySources(
      this.inspections.manager,
      scheduleColumns,
      inspections.map((inspection) => inspection.facility.id),
    );
    const schedules = inspections.map((inspection) => {
      const { id, name, streetName, neighborhood, ward } = inspection.facility;
      const latest = latestDate(inspection);
      return {
        id: inspection.id,
        facilityValues: withSources(
          sources.get(id),
          visibleValues(inspection.facility.customValues, columns),
        ),
        scheduleValues: visibleValues(
          inspection.scheduleValues,
          scheduleColumns.filter((column) => !isSourceColumn(column)),
        ),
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
              facilityStatus: recordedFacilityStatus(
                columns,
                inspection.facilityStatus,
              ),
              note: inspection.note ?? null,
            }
          : null,
        type: { id: inspection.type.id, name: inspection.type.name },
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
}
async function facilitySources(
  manager: EntityManager,
  columns: TableColumn[],
  facilityIds: string[],
) {
  if (!facilityIds.length || !columns.some(isSourceColumn))
    return new Map<string, object>();
  const query = manager
    .createQueryBuilder(FacilityEntity, 'facility')
    .select('facility.id', 'facilityId')
    .where('facility.id IN (:...facilityIds)', { facilityIds });
  const rows = await addFacilitySourceSelects(query).getRawMany<{
    facilityId: string;
  }>();
  return new Map<string, object>(rows.map((row) => [row.facilityId, row]));
}

function withSources(source: object | undefined, values: CustomValues | null) {
  return source ? withFacilitySourceValues(source, values) : values;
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
