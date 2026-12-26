import {
  FacilityAppendix,
  FacilityStatus,
  OwnerType,
} from '../../../shared/domain/enums';

export const facetNames = [
  'appendix',
  'ownerType',
  'field',
  'industry',
  'ward',
  'facilityStatus',
  'type',
  'officer',
] as const;

export type Facet = (typeof facetNames)[number];
export type FacetFilters = Partial<Record<Facet, string>> & {
  columns?: string[];
};
export type FacetRow = { id: string; name: string };
export type Facets<T> = Record<Facet, (FacetRow & T)[]>;

export type ColumnFacetRows<T> = {
  id: string;
  label: string;
  multiple: boolean;
  rows: (FacetRow & T)[];
};

export const facetEnumValues = {
  appendix: [...Object.values(FacilityAppendix), 'none'],
  ownerType: [...Object.values(OwnerType), 'none'],
  facilityStatus: [...Object.values(FacilityStatus), 'none'],
};
