import { Injectable } from '@nestjs/common';
import { Between, DataSource, type EntityManager } from 'typeorm';
import { CoordinatingAgencyEntity } from '../../../database/entities/coordinating-agency.entity';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { FacilityAppendix } from '../../../shared/domain/enums';
import { queryFiguresSummary } from '../../figures/infrastructure/figures-queries';
import { outreachOf } from '../../outreach/infrastructure/outreach-queries';
import { queryPenalties } from '../../penalty/infrastructure/penalty-queries';
import { queryReports } from '../../report/infrastructure/report-queries';
import { customColumn } from '../../table-column/infrastructure/apply-custom-values';
import { visibleValues } from '../../table-column/infrastructure/column-filters';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import { builtinColumns } from '../../table-column/domain/builtin-columns';
import type {
  ColumnTable,
  ColumnType,
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';
import type { DailyWordData } from '../application/daily-word-ports';
import {
  normalizeLabel,
  type Field,
  type Option,
  type Row,
  type Source,
  type SourceId,
} from '../domain/daily-word';

const tables = {
  inspection: 'report',
  penalty: 'penalty',
  outreach: 'outreach',
  figures: 'figures',
} as const;
const labels = {
  inspection: 'Kiểm tra',
  penalty: 'Xử phạt',
  outreach: 'Tuyên truyền',
  figures: 'Số liệu ngày',
};
const fieldTypes: Record<ColumnType, Field['type']> = {
  TEXT: 'text',
  LONG_TEXT: 'text',
  PHONE: 'text',
  EMAIL: 'text',
  URL: 'text',
  LOCATION: 'text',
  INTEGER: 'number',
  NUMBER: 'number',
  MONEY: 'money',
  PERCENT: 'number',
  DATE: 'date',
  TIME: 'text',
  DATETIME: 'date',
  BOOLEAN: 'boolean',
  ENUM: 'select',
  SELECT: 'select',
  MULTI_DROPLIST: 'multi',
  MULTI_SELECT: 'multi',
};
const appendixOptions = [
  { id: FacilityAppendix.APPENDIX_2_GROUP_1, label: 'Nhóm I' },
  { id: FacilityAppendix.APPENDIX_2_GROUP_2, label: 'Nhóm II' },
  { id: FacilityAppendix.APPENDIX_3, label: 'Nhóm III' },
  { id: FacilityAppendix.APPENDIX_7, label: 'Nhóm VII' },
];
const facilityFields: Field[] = [
  { id: 'facilityName', label: 'Tên cơ sở', type: 'text' },
  { id: 'ward', label: 'Phường', type: 'text' },
];
const agencyLabel = 'Cơ quan phối hợp';

function columnField(column: TableColumn): Field {
  const type = fieldTypes[column.type];
  const { id, label } = column;
  if (type === 'select' || type === 'multi') {
    return {
      id,
      label,
      type,
      options: column.options.map(({ id, label }) => ({ id, label })),
    };
  }
  return { id, label, type };
}

async function customColumns(manager: EntityManager, table: ColumnTable) {
  return (
    await columnRows(manager, table)
      .andWhere('column.builtinKey IS NULL')
      .orderBy('column.position', 'ASC')
      .addOrderBy('column.id', 'ASC')
      .getMany()
  ).map(customColumn);
}

function builtinFields(table: 'outreach' | 'figures'): Field[] {
  return builtinColumns[table].map(({ key, label }) => ({
    id: key,
    label,
    type: key === 'date' || key === 'updated' ? 'date' : 'text',
  }));
}

async function catalog(manager: EntityManager) {
  const [inspection, penalty, outreach, figures, types, agencies, facility] =
    await Promise.all([
      customColumns(manager, tables.inspection),
      customColumns(manager, tables.penalty),
      customColumns(manager, tables.outreach),
      customColumns(manager, tables.figures),
      manager.find(InspectionTypeEntity, { order: { name: 'ASC' } }),
      manager.find(CoordinatingAgencyEntity, { order: { name: 'ASC' } }),
      customColumns(manager, 'facility'),
    ]);
  const agency = inspection.find(
    ({ label }) => normalizeLabel(label) === normalizeLabel(agencyLabel),
  );
  const agencyField = agency && columnField(agency);
  const agencyOptions = new Map(
    agencies.map(({ id, name }) => [id, { id, label: name }]),
  );
  for (const option of agencyField?.options ?? [])
    agencyOptions.set(option.id, option);
  const options = [...agencyOptions.values()];
  const agencyId =
    agencyField?.type === 'multi' ? agencyField.id : 'coordinatingAgencies';
  const customInspectionFields = inspection
    .filter(({ id }) => id !== agencyId)
    .map((column) => {
      const field = columnField(column);
      return field.id === agency?.id
        ? { ...field, label: 'Cơ quan phối hợp (văn bản)' }
        : field;
    });
  const numericFigures = figures.filter(({ type }) =>
    ['number', 'money'].includes(fieldTypes[type]),
  );
  const fields: Record<SourceId, Field[]> = {
    inspection: [
      ...facilityFields,
      { id: 'address', label: 'Địa chỉ', type: 'text' },
      { id: 'officer', label: 'Cán bộ', type: 'text' },
      {
        id: 'type',
        label: 'Loại kiểm tra',
        type: 'select',
        options: types.map(({ id, name }) => ({ id, label: name })),
      },
      {
        id: 'appendix',
        label: 'Nhóm phụ lục',
        type: 'multi',
        options: appendixOptions,
      },
      { id: agencyId, label: agencyLabel, type: 'multi', options },
      { id: 'note', label: 'Ghi chú', type: 'text' },
      ...customInspectionFields,
    ],
    penalty: [...facilityFields, ...penalty.map(columnField)],
    outreach: [...builtinFields('outreach'), ...outreach.map(columnField)],
    figures: [...builtinFields('figures'), ...numericFigures.map(columnField)],
  };
  const sources: Source[] = (Object.keys(fields) as SourceId[]).map((id) => ({
    id,
    label: labels[id],
    fields: fields[id],
  }));
  return {
    sources,
    inspection,
    penalty,
    outreach,
    numericFigures,
    agency,
    agencyId,
    options,
    appendix: facility.find(({ role }) => role === 'appendix'),
    appendix2: facility.find(({ role }) => role === 'appendix2'),
  };
}

function columnValues(value: CustomValues | null, columns: TableColumn[]): Row {
  const values: Row = visibleValues(value, columns) ?? {};
  for (const { id, type } of columns) {
    if (type === 'MONEY' && typeof values[id] === 'number')
      values[id] = values[id] / 1_000_000;
  }
  return values;
}

function agencyValues(value: Row[string], options: Option[]) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  const normalized = normalizeLabel(value);
  return options
    .filter(
      ({ id, label }) =>
        normalized === normalizeLabel(id) ||
        normalized.includes(normalizeLabel(label)),
    )
    .map(({ id }) => id);
}

async function allPages<T>(
  load: (
    page: number,
    pageSize: number,
  ) => Promise<{ items: T[]; totalItems: number }>,
) {
  const pageSize = 500;
  const first = await load(1, pageSize);
  const items = first.items;
  for (let page = 2; (page - 1) * pageSize < first.totalItems; page++) {
    items.push(...(await load(page, pageSize)).items);
  }
  return items;
}

@Injectable()
export class TypeOrmDailyWordData implements DailyWordData {
  constructor(private readonly database: DataSource) {}

  async sources() {
    return (await catalog(this.database.manager)).sources;
  }

  load(range: { from: string; to: string }) {
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      const [definitions, inspections, penalties, outreach, figures] =
        await Promise.all([
          catalog(manager),
          allPages((page, pageSize) =>
            queryReports(manager, { ...range, page, pageSize }),
          ),
          allPages((page, pageSize) =>
            queryPenalties(manager, { ...range, page, pageSize }),
          ),
          manager.find(OutreachEntity, {
            where: { day: Between(range.from, range.to) },
            relations: {
              officer: { profile: true },
              editedBy: { profile: true },
            },
            order: { day: 'ASC', createdAt: 'ASC', id: 'ASC' },
          }),
          queryFiguresSummary(manager, range),
        ]);
      const { sources, appendix, appendix2, agency, agencyId, options } =
        definitions;
      return {
        sources,
        generatedCells: figures.generatedCells,
        rows: {
          inspection: inspections
            .filter(({ postponed }) => !postponed)
            .map((row) => {
              const values = columnValues(
                row.customValues,
                definitions.inspection,
              );
              return {
                ...values,
                facilityName: row.facility.name,
                ward: row.facility.ward,
                address: row.facility.address,
                officer: row.officerName,
                officerId: row.officerId,
                type: row.type.id,
                appendix: [
                  ...(appendix2 &&
                  typeof row.facilityValues?.[appendix2.id] === 'string'
                    ? [row.facilityValues[appendix2.id] as string]
                    : []),
                  ...(appendix &&
                  Array.isArray(row.facilityValues?.[appendix.id])
                    ? (row.facilityValues[appendix.id] as string[])
                    : []),
                ],
                [agencyId]: agency
                  ? agencyValues(values[agency.id], options)
                  : [],
                note: row.note,
              };
            }),
          penalty: penalties.map((row) => ({
            ...columnValues(row.customValues, definitions.penalty),
            facilityName: row.facility.name,
            ward: row.facility.ward,
            officerId: row.officerId,
          })),
          outreach: outreach.map((entity) => {
            const row = outreachOf(entity, definitions.outreach);
            return {
              ...columnValues(row.customValues, definitions.outreach),
              officer: row.officerName,
              officerId: entity.officerId,
              organisation: row.organisationName,
              ward: row.ward,
              date: row.day,
              updated: row.lastUpdate.at,
            };
          }),
          figures: figures.rows.map((row) => ({
            ...columnValues(row.customValues, definitions.numericFigures),
            officer: row.officerName,
            officerId: row.officerId,
          })),
        },
      };
    });
  }
}
