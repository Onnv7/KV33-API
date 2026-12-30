import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import {
  facilitySourceKeys,
  type CustomValues,
} from '../../table-column/domain/table-column';
import { filterableSourceKeys } from '../application/facets';
import { anyOf } from './multi-value-filter';

export type SourceKey = (typeof facilitySourceKeys)[number];

function sourceExpressions<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  facilityAlias: string,
) {
  function join(relation: string, alias: string) {
    const existing = query.expressionMap.joinAttributes.find(
      (item) => item.entityOrProperty === relation,
    );
    if (existing) return existing.alias.name;
    query.leftJoin(relation, alias);
    return alias;
  }
  const industry = join(`${facilityAlias}.industry`, 'sourceIndustry');
  const field = join(`${industry}.field`, 'sourceField');
  const center = join(`${facilityAlias}.commandCenter`, 'sourceCommandCenter');
  const selects: Record<SourceKey, string> = {
    pc07Code: `${facilityAlias}.pc07RecordCode`,
    commandCenterCode: `${center}.code`,
    streetName: `${facilityAlias}.streetName`,
    neighborhood: `${facilityAlias}.neighborhood`,
    ward: `${facilityAlias}.ward`,
    field: `${field}.name`,
    industry: `${industry}.name`,
    managementOfficer: `(SELECT COALESCE(NULLIF(TRIM(CONCAT_WS(' ', source_profile.first_name, source_profile.last_name)), ''), source_officer.username) FROM management_history source_history JOIN batch source_batch ON source_batch.id = source_history.batch_id JOIN account source_officer ON source_officer.id = source_history.account_id LEFT JOIN profile source_profile ON source_profile.id = source_officer.profile_id WHERE source_history.facility_id = ${facilityAlias}.id ORDER BY source_batch.number DESC, source_history.id DESC LIMIT 1)`,
  };
  return selects;
}

export function facilitySourceExpression<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  key: SourceKey,
  facilityAlias = 'facility',
) {
  return sourceExpressions(query, facilityAlias)[key];
}

export function addFacilitySourceSelects<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  facilityAlias = 'facility',
) {
  const selects = sourceExpressions(query, facilityAlias);
  for (const key of facilitySourceKeys)
    query.addSelect(selects[key], `src_${key}`);
  return query;
}

export function facilitySourceExpression<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  sourceKey: string,
  facilityAlias = 'facility',
) {
  const key = facilitySourceKeys.find((item) => item === sourceKey);
  return key && sourceExpressions(query, facilityAlias)[key];
}

export function applyFacilitySourceFilters<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  filters: readonly string[] | undefined,
  facilityAlias = 'facility',
) {
  if (!filters?.length) return query;
  const valuesByKey = new Map<string, string[]>();
  for (const filter of filters) {
    const separator = filter.indexOf(':');
    const key = filter.slice(0, separator);
    const value = filter.slice(separator + 1).trim();
    valuesByKey.set(key, [...(valuesByKey.get(key) ?? []), value]);
  }
  const selects = sourceExpressions(query, facilityAlias);
  for (const [key, values] of valuesByKey) {
    const sourceKey = filterableSourceKeys.find((item) => item === key);
    if (!sourceKey) {
      query.andWhere('1 = 0');
      continue;
    }
    query.andWhere(
      ...anyOf(
        `NULLIF(TRIM(${selects[sourceKey]}), '')`,
        values,
        `source_${sourceKey}`,
      ),
    );
  }
  return query;
}

export function withFacilitySourceValues(
  raw: object,
  values: CustomValues | null,
) {
  const row = raw as Record<string, string | null | undefined>;
  return {
    ...values,
    ...Object.fromEntries(
      facilitySourceKeys.map((key) => [key, row[`src_${key}`] ?? null]),
    ),
  };
}
