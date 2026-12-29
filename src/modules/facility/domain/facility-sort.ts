export const facilitySortFields = [
  'name',
  'pc07RecordCode',
  'commandCenterCode',
  'ward',
  'streetName',
  'neighborhood',
  'managementOfficer',
  'status',
  'field',
  'industry',
  'createdAt',
] as const;

export type FacilitySortField = (typeof facilitySortFields)[number];

export type FacilitySort = {
  sortBy?: FacilitySortField | `column:${string}`;
  sortDir?: 'asc' | 'desc';
};
