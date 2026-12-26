import { Role } from '../../../shared/domain/enums';
import {
  parseInspectionDay,
  type Actor,
} from '../../inspection/domain/inspection-schedule';
import type { PendingQuery, ReportPage } from './report-port';

export function validRange(from?: string, to?: string) {
  return !(
    (from !== undefined &&
      (typeof from !== 'string' || !parseInspectionDay(from))) ||
    (to !== undefined && (typeof to !== 'string' || !parseInspectionDay(to))) ||
    (from !== undefined && to !== undefined && from > to)
  );
}

export function validPage({ page, pageSize, keyword }: PendingQuery) {
  return !(
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    (keyword !== undefined &&
      (typeof keyword !== 'string' || Array.from(keyword).length > 200))
  );
}

export function scope<T extends { officerId?: string }>(
  actor: Actor,
  query: T,
): T {
  return {
    ...query,
    officerId:
      actor.role === Role.INSPECTION_OFFICER ? actor.id : query.officerId,
  };
}

export function pageOf<T, R>(
  { page, pageSize }: PendingQuery,
  { items, totalItems }: ReportPage<T>,
  map: (item: T) => R,
) {
  return {
    items: items.map(map),
    totalItems,
    page,
    pageSize,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}
