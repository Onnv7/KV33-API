import { Injectable } from '@nestjs/common';
import { FieldRepository } from './field.repository';
import { IndustryRepository } from './industry.repository';
import type {
  IndustryStore,
  IndustryUpdate,
  Field,
} from '../application/industry-port';

@Injectable()
export class TypeOrmIndustryStore implements IndustryStore {
  constructor(
    private readonly records: FieldRepository,
    private readonly industries: IndustryRepository,
  ) {}
  fields() {
    return this.records.find({
      where: { isDeleted: false },
      relations: { industryList: true },
    });
  }
  field(filter: { id: string } | { code: string }) {
    return this.records.findOne({
      where: { ...filter, isDeleted: false },
      relations: { industryList: true },
    });
  }
  statistics(batchId: string, accountId?: string) {
    return this.industries.getFieldStatistics(batchId, accountId);
  }

  async save(field: Field, update: IndustryUpdate) {
    await this.records.save(Object.assign(field, update));
  }
}
