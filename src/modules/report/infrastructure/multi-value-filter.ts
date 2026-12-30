import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { YesNo } from '../application/facets';

export const noneValue = 'none';

export function anyOf(
  expression: string,
  values: readonly string[],
  param: string,
): [string, Record<string, string[]>?] {
  const unique = [...new Set(values)];
  const ids = unique.filter((value) => value !== noneValue);
  const missing = unique.includes(noneValue);
  const matches = `${expression} IN (:...${param})`;
  if (!ids.length) return [`${expression} IS NULL`];
  if (!missing) return [matches, { [param]: ids }];
  return [`(${expression} IS NULL OR ${matches})`, { [param]: ids }];
}

export function filterAnyOf<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
  expression: string,
  values: readonly string[] | undefined,
  param: string,
) {
  if (values?.length) query.andWhere(...anyOf(expression, values, param));
  return query;
}

export function filterYesNo<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
  condition: string,
  values: readonly YesNo[] | undefined,
) {
  const yes = values?.includes('true') ?? false;
  const no = values?.includes('false') ?? false;
  if (yes && !no) query.andWhere(`(${condition})`);
  if (no && !yes) query.andWhere(`NOT (${condition})`);
  return query;
}
