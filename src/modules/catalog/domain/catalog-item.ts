export const catalogNames = [
  'inspection-types',
  'coordinating-agencies',
] as const;
export type CatalogName = (typeof catalogNames)[number];

export type CatalogItem = { id: string; name: string };
export type ManagedCatalogItem = CatalogItem & {
  isActive: boolean;
  inUse: boolean;
};

const MAX_NAME_LENGTH = 150;

export function normalizeCatalogName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ');
  return name === '' || name.length > MAX_NAME_LENGTH ? null : name;
}
