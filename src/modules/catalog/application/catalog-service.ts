import { normalizeCatalogName, type CatalogName } from '../domain/catalog-item';
import {
  CatalogError,
  type CatalogChange,
  type CatalogStore,
} from './catalog-port';

function validName(value: string) {
  const name = normalizeCatalogName(value);
  if (name === null) throw new CatalogError('invalid');
  return name;
}

export class CatalogService {
  constructor(private readonly store: CatalogStore) {}

  visible(catalog: CatalogName) {
    return this.store.findVisible(catalog);
  }

  async withHidden(catalog: CatalogName) {
    return (await this.store.findAll(catalog)).map(
      ({ id, name, isActive }) => ({ id, name, isActive }),
    );
  }

  all(catalog: CatalogName) {
    return this.store.findAll(catalog);
  }

  async add(catalog: CatalogName, name: string) {
    await this.store.add(catalog, validName(name));
  }

  async update(
    catalog: CatalogName,
    id: string,
    { name, isActive }: CatalogChange,
  ) {
    if (name === undefined && isActive === undefined)
      throw new CatalogError('invalid');
    await this.store.update(catalog, id, {
      ...(name !== undefined && { name: validName(name) }),
      ...(isActive !== undefined && { isActive }),
    });
  }

  async remove(catalog: CatalogName, id: string) {
    await this.store.remove(catalog, id);
  }
}
