import type {
  CatalogItem,
  CatalogName,
  ManagedCatalogItem,
} from '../domain/catalog-item';

export type CatalogChange = { name?: string; isActive?: boolean };
export type CatalogFailure = 'invalid' | 'not-found' | 'duplicate' | 'in-use';

export interface CatalogStore {
  findVisible(catalog: CatalogName): Promise<CatalogItem[]>;
  findAll(catalog: CatalogName): Promise<ManagedCatalogItem[]>;
  add(catalog: CatalogName, name: string): Promise<void>;
  update(
    catalog: CatalogName,
    id: string,
    change: CatalogChange,
  ): Promise<void>;
  remove(catalog: CatalogName, id: string): Promise<void>;
}

export class CatalogError extends Error {
  constructor(readonly reason: CatalogFailure) {
    super(reason);
  }
}
