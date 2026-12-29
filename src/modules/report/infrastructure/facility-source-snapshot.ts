import type { EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import {
  isSourceColumn,
  type CustomValue,
  type TableColumn,
} from '../../table-column/domain/table-column';
import {
  addFacilitySourceSelects,
  withFacilitySourceValues,
} from './facility-source-values';

export async function facilitySourceSnapshot(
  manager: EntityManager,
  facilityId: string,
  columns: TableColumn[],
): Promise<Record<string, CustomValue | null> | null> {
  const keys = columns.filter(isSourceColumn).map((column) => column.sourceKey);
  if (!keys.length) return null;
  const query = manager
    .createQueryBuilder(FacilityEntity, 'facility')
    .select('facility.customValues', 'facilityValues')
    .where('facility.id = :facilityId', { facilityId });
  const row = await addFacilitySourceSelects(query).getRawOne<{
    facilityValues: Record<string, CustomValue> | string | null;
  }>();
  const stored = row?.facilityValues;
  const facilityValues =
    typeof stored === 'string'
      ? (JSON.parse(stored) as Record<string, CustomValue>)
      : (stored ?? null);
  const values = withFacilitySourceValues(row ?? {}, facilityValues);
  return Object.fromEntries(keys.map((key) => [key, values[key] ?? null]));
}
