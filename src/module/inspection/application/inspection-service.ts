import {
  Role,
  type InspectionType,
} from '../../../common/constant/enum.constant';
import {
  scheduleStatistics,
  type Actor,
  type ScheduleChange,
  editFailure,
  deleteFailure,
  isLateReport,
  getInspectionStatus,
  parseInspectionDay,
} from '../domain/inspection-schedule';
import {
  InspectionError,
  type ImportCommand,
  type InspectionListQuery,
  type StatisticsQuery,
  type InspectionReport,
  type InspectionStore,
} from './inspection-port';

import { adminUpdate } from '../../../common/model/last-update';
export class InspectionService {
  constructor(
    private readonly store: InspectionStore,
    private readonly today: () => string,
  ) {}

  getRegistrationBatch() {
    return this.store.findRegistrationBatch();
  }

  listByAccount(actor: Actor, accountId: string, query: InspectionListQuery) {
    if (actor.id !== accountId) throw new InspectionError('forbidden');
    return this.list(actor, { ...query, accountId });
  }

  async list(actor: Actor, query: InspectionListQuery) {
    const today = this.today();
    const { schedules, totalItems } = await this.store.list(query, today);
    const facilityList = schedules.map((schedule) => ({
      id: schedule.id,
      accountId: schedule.accountId,
      officerName: schedule.officerName,
      postponed: schedule.postponed,
      late: isLateReport({ ...schedule, scheduledDay: schedule.inspectionDay }),
      canEdit: !editFailure(schedule, actor, {}),
      canDelete: !deleteFailure(schedule, actor),
      facility: schedule.facility,
      result: schedule.result,
      ...adminUpdate(actor.roles, schedule.lastUpdate),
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

  async statistics(actor: Actor, query: StatisticsQuery) {
    const { from, to } = query;
    if (!parseInspectionDay(from) || !parseInspectionDay(to) || from > to)
      throw new InspectionError('invalid-date');
    const all = [Role.ADMIN, Role.LEADER, Role.DEPUTY].some((role) =>
      actor.roles.includes(role),
    );
    const rows = await this.store.statistics({
      from,
      to,
      accountId: all ? query.accountId : actor.id,
    });
    return scheduleStatistics(rows, this.today());
  }

  officers() {
    return this.store.officers();
  }

  importSchedules(actor: Actor, command: ImportCommand) {
    return this.store.importSchedules(actor, command);
  }
  async register(
    actor: Actor,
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
    const admin = actor.roles.includes(Role.ADMIN);
    if (!admin && command.accountId != null && command.accountId !== actor.id)
      throw new InspectionError('schedule-forbidden');
    const accountId = admin ? command.accountId : actor.id;
    if (!accountId?.trim()) throw new InspectionError('invalid');
    const entries = command.inspectionRegisterList.map(
      ({ facilityId, date, note }) => {
        const day = parseInspectionDay(date.slice(0, 10));
        if (!day) throw new InspectionError('invalid-date');
        return { facilityId, day, note: note?.trim() || undefined };
      },
    );
    await this.store.register({
      actorId: actor.id,
      admin,
      accountId,
      type: command.type,
      entries,
    });
  }

  async updateSchedule(actor: Actor, id: string, change: ScheduleChange) {
    if (Object.values(change).every((value) => value === undefined))
      throw new InspectionError('invalid');
    if (change.day !== undefined && !parseInspectionDay(change.day))
      throw new InspectionError('invalid-date');
    await this.store.updateSchedule(actor, id, change);
  }

  deleteSchedule(actor: Actor, id: string) {
    return this.store.deleteSchedule(actor, id);
  }

  async createReport(currentAccountId: string, report: InspectionReport) {
    if (report.accountId !== currentAccountId)
      throw new InspectionError('forbidden');
    await this.store.saveReport(currentAccountId, report, this.today());
  }
}
