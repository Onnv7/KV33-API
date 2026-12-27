import type { EntityManager } from 'typeorm';
import {
  builtinFields,
  builtinColumns,
  normalizeBuiltinValues,
} from '../../table-column/domain/builtin-columns';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import type { NewFacility } from '../application/facility-port';

export async function facilityFields(manager: EntityManager) {
  const rows = await columnRows(manager, 'facility')
    .andWhere('column.builtinKey IS NOT NULL')
    .setLock('pessimistic_read')
    .getMany();
  return builtinColumns.facility.flatMap(({ key }) =>
    builtinFields(
      'facility',
      key,
      rows.find((row) => row.builtinKey === key)?.rules ?? {},
    ),
  );
}

export function applyBuiltinFields(
  facility: NewFacility,
  fields: Awaited<ReturnType<typeof facilityFields>>,
  context?: string,
) {
  const values = normalizeBuiltinValues(
    fields,
    {
      ...facility,
      commandCenterCode: facility.commandCenter?.code,
      industryId: facility.industry?.id,
    },
    context,
  );
  facility.name = values.name;
  facility.pc07RecordCode = values.pc07RecordCode;
  facility.commandCenter = {
    ...facility.commandCenter,
    code: values.commandCenterCode,
  };
  facility.streetName = values.streetName;
  facility.neighborhood = values.neighborhood;
  facility.ward = values.ward;
  if (!values.industryId) facility.industry = null;
}
