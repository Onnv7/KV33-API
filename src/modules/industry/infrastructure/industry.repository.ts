import {
  Repository,
  DataSource,
  type ObjectLiteral,
  type SelectQueryBuilder,
} from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { IndustryEntity } from '../../../database/entities/industry.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  FieldStatistic,
  IndustryStatistics,
} from '../application/industry-port';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import { columnPath } from '../../table-column/infrastructure/column-rows';

@Injectable()
export class IndustryRepository extends Repository<IndustryEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(IndustryEntity, dataSource.createEntityManager());
  }

  async getFieldStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<IndustryStatistics> {
    const columns = (await visibleColumns(this.manager, 'facility')).filter(
      (column) => column.role === 'appendix2' || column.role === 'appendix',
    );
    const column =
      columns.find((item) => item.role === 'appendix') ?? columns[0];
    const entries = columns.flatMap((item) =>
      item.options.map((option) => ({ option, column: item })),
    );
    const options = entries.map(({ option }) => option);
    const historyScope = `managementHistory.batch = :batchId ${accountId ? 'AND managementHistory.account = :accountId' : ''}`;
    const scopeParameters = { batchId, ...(accountId ? { accountId } : {}) };
    const query = this.createQueryBuilder('industry')
      .leftJoin('industry.field', 'field')
      .leftJoin(
        'industry.facilityList',
        'facility',
        'facility.isDeleted = :isDeleted',
        { isDeleted: false },
      )
      .leftJoin(
        'facility.managementHistoryList',
        'managementHistory',
        historyScope,
        scopeParameters,
      )
      .select('field.id', 'fieldId')
      .addSelect('field.name', 'fieldName')
      .addSelect('industry.id', 'industryId')
      .addSelect('industry.name', 'industryName')

      .addSelect(
        'COUNT(DISTINCT CASE WHEN managementHistory.id IS NOT NULL THEN facility.id END)',
        'quantity',
      )
      .where('industry.isDeleted = :industryDeleted', {
        industryDeleted: false,
      })
      .groupBy('field.id')
      .addGroupBy('field.name')
      .addGroupBy('industry.id')
      .addGroupBy('industry.name')
      .orderBy('field.name', 'ASC')
      .addOrderBy('industry.name', 'ASC');

    const addOptionCounts = <Entity extends ObjectLiteral>(
      query: SelectQueryBuilder<Entity>,
    ) => {
      entries.forEach(({ option: { id }, column }, index) =>
        query
          .addSelect(
            `COUNT(DISTINCT CASE WHEN managementHistory.id IS NOT NULL AND ${column.type === 'SELECT' ? `JSON_UNQUOTE(JSON_EXTRACT(facility.customValues, '${columnPath(column)}')) = :option${index}` : `JSON_CONTAINS(JSON_EXTRACT(facility.customValues, '${columnPath(column)}'), JSON_QUOTE(:option${index})) = 1`} THEN facility.id END)`,
            `count${index}`,
          )
          .setParameter(`option${index}`, id),
      );
      return query;
    };
    addOptionCounts(query);
    const missingQuery = addOptionCounts(
      this.manager
        .createQueryBuilder(FacilityEntity, 'facility')
        .innerJoin(
          'facility.managementHistoryList',
          'managementHistory',
          historyScope,
          scopeParameters,
        )
        .where('facility.isDeleted = :isDeleted', { isDeleted: false })
        .andWhere('facility.industry IS NULL')
        .select('COUNT(DISTINCT facility.id)', 'quantity'),
    );
    const result = await query.getRawMany<
      {
        fieldId: string;
        fieldName: string;
        industryId: string;
        industryName: string;
        quantity: string;
      } & Record<string, string>
    >();
    const missing = await missingQuery.getRawOne<Record<string, string>>();
    if (Number(missing?.quantity) > 0) {
      result.push({
        ...missing,
        fieldId: 'none',
        fieldName: 'Chưa có',
        industryId: 'none',
        industryName: 'Chưa có',
        quantity: missing.quantity,
      });
    }

    const fieldMap = new Map<string, FieldStatistic>();

    for (const item of result) {
      if (!fieldMap.has(item.fieldId)) {
        fieldMap.set(item.fieldId, {
          id: item.fieldId,
          name: item.fieldName,
          quantity: 0,
          counts: Object.fromEntries(options.map(({ id }) => [id, 0])),
          industryList: [],
        });
      }

      const field = fieldMap.get(item.fieldId);

      const quantity = Number(item.quantity);
      const counts = Object.fromEntries(
        options.map(({ id }, index) => [
          id,
          Number(item[`count${index}`] ?? 0),
        ]),
      );
      for (const { id } of options) field.counts[id] += counts[id];

      field.quantity += quantity;

      field.industryList.push({
        id: item.industryId,
        name: item.industryName,
        quantity,
        counts,
      });
    }

    const usedOptions = options.filter(
      (option) =>
        !option.hidden ||
        [...fieldMap.values()].some((field) => field.counts[option.id] > 0),
    );
    for (const field of fieldMap.values()) {
      field.counts = Object.fromEntries(
        usedOptions.map(({ id }) => [id, field.counts[id]]),
      );
      for (const industry of field.industryList)
        industry.counts = Object.fromEntries(
          usedOptions.map(({ id }) => [id, industry.counts[id]]),
        );
    }
    return {
      fields: Array.from(fieldMap.values()),
      appendixColumn: column
        ? { id: column.id, label: column.label, options: usedOptions }
        : null,
    };
  }
}
