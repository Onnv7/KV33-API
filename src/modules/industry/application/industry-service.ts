import {
  IndustryError,
  type IndustryStore,
  type IndustryUpdate,
  type Category,
  type FieldChange,
  type IndustryChange,
} from './industry-port';
import {
  FIELD_CODE_LENGTH,
  INDUSTRY_CODE_LENGTH,
  normalizeListCode,
  normalizeListName,
} from '../domain/industry-list';

function category({ id, name, code }: Category) {
  return { id, name, code };
}

function validName(value: string) {
  const name = normalizeListName(value);
  if (name === null) throw new IndustryError('invalid');
  return name;
}

function validCode(value: string, maxLength: number) {
  const code = normalizeListCode(value, maxLength);
  if (code === null) throw new IndustryError('invalid');
  return code;
}

function validChange<T extends FieldChange>(change: T): T {
  if (Object.values(change).every((value) => value === undefined))
    throw new IndustryError('invalid');
  return change.name === undefined
    ? change
    : { ...change, name: validName(change.name) };
}

export class IndustryService {
  constructor(private readonly store: IndustryStore) {}

  async getIndustries() {
    return (await this.store.fields()).map((field) => ({
      field: category(field),
      industries: field.industryList.map(category),
    }));
  }

  async getIndustryByFieldCode(code: string) {
    const field = await this.store.field({ code });
    return { industryList: (field?.industryList || []).map(category) };
  }
  getFieldStatistic(
    batch: { batchId: string },
    account?: { accountId: string },
  ) {
    return this.store.statistics(batch.batchId, account?.accountId);
  }

  async updateIndustryList(id: string, body: IndustryUpdate) {
    const field = await this.store.field({ id });
    if (!field) throw new IndustryError('missing');
    await this.store.save(field, {
      name: body.name,
      industryList: body.industryList.map(({ name, code }) => ({ name, code })),
    });
  }

  listFields() {
    return this.store.managedFields();
  }

  listManagedIndustries() {
    return this.store.managedIndustries();
  }

  async addField(draft: { code: string; name: string }) {
    await this.store.addField({
      code: validCode(draft.code, FIELD_CODE_LENGTH),
      name: validName(draft.name),
    });
  }

  async updateField(id: string, change: FieldChange) {
    await this.store.updateField(id, validChange(change));
  }

  removeField(id: string) {
    return this.store.removeField(id);
  }

  async addIndustry(draft: { code: string; name: string; fieldId: string }) {
    await this.store.addIndustry({
      code: validCode(draft.code, INDUSTRY_CODE_LENGTH),
      name: validName(draft.name),
      fieldId: draft.fieldId,
    });
  }

  async updateIndustry(id: string, change: IndustryChange) {
    await this.store.updateIndustry(id, validChange(change));
  }

  removeIndustry(id: string) {
    return this.store.removeIndustry(id);
  }
}
