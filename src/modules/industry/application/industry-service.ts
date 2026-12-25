import {
  IndustryError,
  type IndustryStore,
  type IndustryUpdate,
  type Category,
} from './industry-port';

function category({ id, name, code }: Category) {
  return { id, name, code };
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
}
