import type { SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  facetNames,
  type Facet,
  type FacetFilters,
  type FacetRow,
  type Facets,
} from '../application/facets';
import { applyColumnFilters, type ResolvedFilters } from './column-facets';
import { applyFacilitySourceFilters } from './facility-source-values';
import { officerName } from './inspection-visit-query';
import { anyOf } from './multi-value-filter';

type Query = SelectQueryBuilder<InspectionEntity>;
type Join = readonly [relation: string, alias: string];

const industryJoin = ['facility.industry', 'facetIndustry'] as const;
const definitions: Record<
  Facet,
  { id: string; name?: string; joins?: readonly Join[] }
> = {
  field: {
    id: 'facetField.id',
    name: 'facetField.name',
    joins: [industryJoin, ['facetIndustry.field', 'facetField']],
  },
  industry: {
    id: 'facetIndustry.id',
    name: 'facetIndustry.name',
    joins: [industryJoin],
  },
  ward: { id: "NULLIF(TRIM(facility.ward), '')" },
  type: {
    id: 'facetType.id',
    name: 'facetType.name',
    joins: [['i.type', 'facetType']],
  },
  officer: { id: 'officer.id', name: officerName },
};

function joinFacet(query: Query, facet: Facet) {
  for (const [relation, alias] of definitions[facet].joins ?? []) {
    if (
      !query.expressionMap.joinAttributes.some(
        (join) => join.alias.name === alias,
      )
    )
      query.leftJoin(relation, alias);
  }
  return definitions[facet];
}

export function applyFacetFilters(
  query: Query,
  filters: ResolvedFilters<FacetFilters>,
) {
  for (const facet of facetNames) {
    const values = filters[facet];
    if (!values?.length) continue;
    const { id } = joinFacet(query, facet);
    query.andWhere(...anyOf(id, values, `filter_${facet}`));
  }
  applyFacilitySourceFilters(query, filters.source);
  return applyColumnFilters(query, filters);
}

export function selectFacetNames(query: Query, facets: readonly Facet[]) {
  for (const facet of facets) {
    const { id, name } = joinFacet(query, facet);
    query.addSelect(name ?? id, facet);
  }
  return query;
}

export async function selectFacets<Raw, Totals>(
  totals: Query,
  mainFigure: keyof Totals & string,
  mapTotals: (row: Raw) => Totals,
): Promise<Facets<Totals>> {
  const entries = await Promise.all(
    facetNames.map(async (facet) => {
      const query = totals.clone();
      const { id, name = id } = joinFacet(query, facet);
      const rows = await query
        .addSelect(`COALESCE(${id}, 'none')`, 'facetId')
        .addSelect(
          `CASE WHEN ${id} IS NULL THEN '' ELSE ${name} END`,
          'facetName',
        )
        .groupBy('facetId')
        .addGroupBy('facetName')
        .orderBy(mainFigure, 'DESC')
        .addOrderBy('facetName', 'ASC')
        .addOrderBy('facetId', 'ASC')
        .getRawMany<Raw & { facetId: string; facetName: string }>();
      return [
        facet,
        rows.map(({ facetId, facetName, ...raw }): FacetRow & Totals => ({
          id: facetId,
          name:
            facetId === 'none' && ['ward', 'industry'].includes(facet)
              ? 'Chưa có'
              : facetName,
          ...mapTotals(raw as Raw),
        })),
      ] as const;
    }),
  );
  return Object.fromEntries(entries) as Facets<Totals>;
}
