import type { SelectQueryBuilder } from 'typeorm';
import { AppendixEntity } from '../../../database/entities/appendix.entity';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  facetNames,
  type Facet,
  type FacetFilters,
  type FacetRow,
  type Facets,
} from '../application/facets';
import { applyColumnFilters, type ResolvedFilters } from './column-facets';
import { officerName } from './inspection-visit-query';

type Query = SelectQueryBuilder<InspectionEntity>;
type Join = readonly [relation: string, alias: string];

const industryJoin = ['facility.industry', 'facetIndustry'] as const;
const definitions: Record<
  Facet,
  { id: string; name?: string; joins?: readonly Join[] }
> = {
  appendix: {
    id: 'facetAppendix.name',
    joins: [['facility.facilityAppendixList', 'facetAppendix']],
  },
  ownerType: { id: 'facility.ownerType' },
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
  ward: { id: "NULLIF(facility.ward, '')" },
  facilityStatus: { id: 'facility.facilityStatus' },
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

export function appendixMemberships(query: Query) {
  return query
    .subQuery()
    .from(AppendixEntity, 'membershipAppendix')
    .innerJoin(
      'facility_appendix',
      'membership',
      'membership.appendix_id = membershipAppendix.id',
    )
    .where('membership.facility_id = facility.id');
}

export function applyFacetFilters(
  query: Query,
  filters: ResolvedFilters<FacetFilters>,
) {
  for (const facet of facetNames) {
    const value = filters[facet];
    if (value === undefined) continue;
    const param = `filter_${facet}`;
    if (facet === 'appendix') {
      const memberships = appendixMemberships(query).select('1');
      if (value !== 'none')
        memberships.andWhere(`membershipAppendix.name = :${param}`);
      query.andWhere(
        `${value === 'none' ? 'NOT EXISTS' : 'EXISTS'} ${memberships.getQuery()}`,
        value === 'none' ? {} : { [param]: value },
      );
    } else {
      const { id } = joinFacet(query, facet);
      if (value === 'none') query.andWhere(`${id} IS NULL`);
      else query.andWhere(`${id} = :${param}`, { [param]: value });
    }
  }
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
          name: facetName,
          ...mapTotals(raw as Raw),
        })),
      ] as const;
    }),
  );
  return Object.fromEntries(entries) as Facets<Totals>;
}
