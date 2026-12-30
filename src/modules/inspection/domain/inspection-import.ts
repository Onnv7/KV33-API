import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { Role } from '../../../shared/domain/enums';
import { parseInspectionDay, type Actor } from './inspection-schedule';

export type ImportEntry = {
  facilityId: string;
  date: string;
  typeId: string;
  note?: string;
  accountId?: string;
  scheduleValues?: CustomValueChanges;
};
export type ImportError = {
  index: number;
  reason:
    | 'unmanaged'
    | 'facility-unavailable'
    | 'invalid-date'
    | 'officer-unavailable'
    | 'type-unavailable'
    | 'duplicate'
    | 'invalid-values';
  column?: string;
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
  visibleTypes: Set<string>,
  existing: ScheduleKey[],
) {
  const seen = new Set(existing.map(key));
  const errors: ImportError[] = [];
  const schedules: (ScheduleKey & Pick<ImportEntry, 'typeId' | 'note'>)[] = [];
  const admin = actor.role === Role.ADMIN;
  entries.forEach((entry, index) => {
    const { facilityId, date, typeId, note } = entry;
    const day = parseInspectionDay(date);
    const owners = managers.get(facilityId);
    if (!day) return errors.push({ index, reason: 'invalid-date' });
    if (!owners) return errors.push({ index, reason: 'facility-unavailable' });
    if (
      !admin &&
      (!owners.includes(actor.id) || (entry.accountId ?? actor.id) !== actor.id)
    )
      return errors.push({ index, reason: 'unmanaged' });
    const accountId = admin ? (entry.accountId ?? owners[0]) : actor.id;
    if (!activeOfficers.has(accountId))
      return errors.push({ index, reason: 'officer-unavailable' });
    if (!visibleTypes.has(typeId))
      return errors.push({ index, reason: 'type-unavailable' });
    const schedule = {
      accountId,
      facilityId,
      day,
      typeId,
      note: note?.trim() || undefined,
    };
    const id = key(schedule);
    if (seen.has(id)) return errors.push({ index, reason: 'duplicate' });
    seen.add(id);
    schedules.push(schedule);
  });
  return { errors, schedules };
}
