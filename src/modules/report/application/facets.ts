export const facetNames = [
  'field',
  'industry',
  'ward',
  'type',
  'officer',
] as const;

export const filterableSourceKeys = [
  'ward',
  'managementOfficer',
  'field',
  'industry',
] as const;

export const yesNoValues = ['true', 'false'] as const;
export type YesNo = (typeof yesNoValues)[number];

export type Facet = (typeof facetNames)[number];
export type FacetFilters = Partial<Record<Facet, string[]>> & {
  columns?: string[];
  source?: string[];
};
export type FacetRow = { id: string; name: string };
export type Facets<T> = Record<Facet, (FacetRow & T)[]>;

export type ColumnFacetRows<T> = {
  id: string;
  label: string;
  multiple: boolean;
  rows: (FacetRow & T)[];
};
