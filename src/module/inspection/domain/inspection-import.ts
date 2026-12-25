import {
  Role,
  type InspectionType,
} from '../../../common/constant/enum.constant';
import { parseInspectionDay, type Actor } from './inspection-schedule';

export type ImportEntry = {
  facilityId: string;
  date: string;
  type: InspectionType;
  note?: string;
};
export type ImportError = {
  index: number;
  reason:
    | 'unmanaged'
    | 'facility-unavailable'
    | 'invalid-date'
    | 'officer-unavailable'
    | 'duplicate';
};
export type ScheduleKey = {
  accountId: string;
  facilityId: string;
  day: string;
};

function key({ accountId, facilityId, day }: ScheduleKey) {
  return JSON.stringify([accountId, facilityId, day]);
}

export function planImport(
  actor: Actor,
  entries: ImportEntry[],
  managers: Map<string, string[]>,
  activeOfficers: Set<string>,
  existing: ScheduleKey[],
) {
  const seen = new Set(existing.map(key));
  const errors: ImportError[] = [];
  const schedules: (ScheduleKey & Pick<ImportEntry, 'type' | 'note'>)[] = [];
  const admin = actor.roles.includes(Role.ADMIN);
  entries.forEach(({ facilityId, date, type, note }, index) => {
    const day = parseInspectionDay(date);
    const owners = managers.get(facilityId);
    if (!day) return errors.push({ index, reason: 'invalid-date' });
    if (!owners) return errors.push({ index, reason: 'facility-unavailable' });
    if (!admin && !owners.includes(actor.id))
      return errors.push({ index, reason: 'unmanaged' });
    const accountId = admin ? owners[0] : actor.id;
    if (!activeOfficers.has(accountId))
      return errors.push({ index, reason: 'officer-unavailable' });
    const schedule = {
      accountId,
      facilityId,
      day,
      type,
      note: note?.trim() || undefined,
    };
    const id = key(schedule);
    if (seen.has(id)) return errors.push({ index, reason: 'duplicate' });
    seen.add(id);
    schedules.push(schedule);
  });
  return { errors, schedules };
}
