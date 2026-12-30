import { builtinColumns } from '../../table-column/domain/builtin-columns';

export const scheduleSortFields: readonly string[] =
  builtinColumns.schedule.map(({ key }) => key);

export type ScheduleSort = {
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};
