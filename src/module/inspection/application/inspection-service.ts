import type { InspectionType } from '../../../common/constant/enum.constant';
import {
  getInspectionStatus,
  parseInspectionDay,
} from '../domain/inspection-schedule';
import {
  InspectionError,
  type InspectionListQuery,
  type InspectionReport,
  type InspectionStore,
} from './inspection-port';

export class InspectionService {
  constructor(
    private readonly store: InspectionStore,
    private readonly today: () => string,
  ) {}

  getRegistrationBatch() {
    return this.store.findRegistrationBatch();
  }

  listByAccount(
    currentAccountId: string,
    accountId: string,
    query: InspectionListQuery,
  ) {
    if (currentAccountId !== accountId) throw new InspectionError('forbidden');
    return this.list({ ...query, accountId });
  }

  async list(query: InspectionListQuery) {
    const today = this.today();
    const { schedules, totalItems } = await this.store.list(query, today);
    const facilityList = schedules.map((schedule) => ({
      id: schedule.id,
      facility: schedule.facility,
      type: schedule.type,
      registrationNote: schedule.registrationNote,
      inspectionDay: schedule.inspectionDay,
      inspectionDate: schedule.inspectionDate,
      inspectionStatus: getInspectionStatus(schedule, today),
    }));
    return {
      facilityList,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    };
  }

  async register(
    currentAccountId: string,
    command: {
      accountId?: string;
      type: InspectionType;
      inspectionRegisterList: {
        facilityId: string;
        date: string;
        note?: string;
      }[];
    },
  ) {
    if (command.accountId != null && command.accountId !== currentAccountId) {
      throw new InspectionError('forbidden');
    }
    const today = this.today();
    const entries = command.inspectionRegisterList.map(
      ({ facilityId, date, note }) => {
        const day = parseInspectionDay(date);
        if (!day || day < today) throw new InspectionError('invalid-date');
        return { facilityId, day, note: note?.trim() || undefined };
      },
    );
    await this.store.register({
      accountId: currentAccountId,
      type: command.type,
      entries,
    });
  }

  async createReport(currentAccountId: string, report: InspectionReport) {
    if (report.accountId !== currentAccountId)
      throw new InspectionError('forbidden');
    await this.store.saveReport(report, this.today());
  }
}
