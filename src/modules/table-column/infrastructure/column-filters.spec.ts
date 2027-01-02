import { ValidationPipe } from '@nestjs/common';
import { Brackets, type EntityManager, type SelectQueryBuilder } from 'typeorm';
import { FacilityFilterQuery } from '../../../shared/http/dto/query.dto';
import { FacetFilterRequest } from '../../report/presentation/facet.request';
import { applyColumnFilters as reportFilters } from '../../report/infrastructure/column-facets';
import type { TableColumn } from '../domain/table-column';
import {
  applyColumnFilters,
  columnValue,
  withColumnFacets,
  withRecordedFacility,
  visibleValues,
} from './column-filters';

const column: TableColumn = {
  id: '00000000-0000-4000-8000-000000000001',
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  role: 'appendix',
  linkedRole: null,
  label: 'Choice',
  type: 'MULTI_DROPLIST',
  required: false,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: [{ id: 'APPENDIX_3', label: 'Third', hidden: false }],
};

function conditions(andWhere: jest.Mock) {
  return (andWhere.mock.calls as [Brackets | string][]).map(([where]) => {
    if (typeof where === 'string') return [[where]];
    const orWhere = jest.fn();
    where.whereFactory({ orWhere } as never);
    return orWhere.mock.calls as [string, object?][];
  });
}

it('uses the same implementation for facility and report filters', () => {
  expect(reportFilters).toBe(applyColumnFilters);
});

it.each([
  'MULTI_DROPLIST',
  'MULTI_SELECT',
  'SELECT',
  'ENUM',
  'BOOLEAN',
] as const)('filters the JSON value for %s with bound option codes', (type) => {
  const andWhere = jest.fn();
  const query = { andWhere } as unknown as SelectQueryBuilder<object>;
  const value = type === 'BOOLEAN' ? 'true' : 'APPENDIX_3';
  applyColumnFilters(query, {
    columns: [`${column.id}:${value}`],
    columnFacets: [{ table: 'facility', column: { ...column, type } }],
  });
  const [[[sql, parameters]]] = conditions(andWhere);
  expect(parameters).toEqual({ columnFilter0: value });
  expect(sql).toContain('facility.customValues');
  expect(sql).toContain(column.id);
  expect(sql).not.toContain(value);
  if (type.startsWith('MULTI'))
    expect(sql).toContain('JSON_QUOTE(:columnFilter0)');
  else expect(sql).toContain('= :columnFilter0');
});

it('combines filters with AND, supports none and rejects missing or hidden columns', () => {
  const andWhere = jest.fn();
  const query = { andWhere } as unknown as SelectQueryBuilder<object>;
  applyColumnFilters(query, {
    columns: [`${column.id}:none`, 'unavailable:true'],
    columnFacets: [{ table: 'facility', column }],
  });
  expect(conditions(andWhere)).toEqual([
    [[expect.stringContaining('IS NULL')]],
    [['1 = 0']],
  ]);
});

it('accepts any of several values chosen for one column', () => {
  const andWhere = jest.fn();
  const query = { andWhere } as unknown as SelectQueryBuilder<object>;
  applyColumnFilters(query, {
    columns: [`${column.id}:APPENDIX_3`, `${column.id}:none`],
    columnFacets: [{ table: 'facility', column }],
  });
  expect(conditions(andWhere)).toEqual([
    [
      [
        expect.stringContaining('JSON_CONTAINS'),
        { columnFilter0: 'APPENDIX_3' },
      ],
      [expect.stringContaining('IS NULL')],
    ],
  ]);
});

it('matches BOOLEAN none against both false and missing values', () => {
  const andWhere = jest.fn();
  const query = { andWhere } as unknown as SelectQueryBuilder<object>;
  applyColumnFilters(query, {
    columns: [`${column.id}:none`],
    columnFacets: [
      { table: 'facility', column: { ...column, type: 'BOOLEAN' } },
    ],
  });
  const [[[sql]]] = conditions(andWhere);
  expect(sql).toMatch(
    /^COALESCE\(JSON_UNQUOTE\(JSON_EXTRACT\(facility\.customValues/,
  );
  expect(sql).toContain("'false') IN ('false', 'null')");
});

it('filters facility columns on the joined facility alias', () => {
  const andWhere = jest.fn();
  const query = { andWhere } as unknown as SelectQueryBuilder<object>;
  applyColumnFilters(query, {
    columns: [`${column.id}:APPENDIX_3`],
    columnFacets: [
      { table: 'outreach', column: { ...column, id: 'other' } },
      { table: 'facility', column },
    ],
  });
  const [[[sql]]] = conditions(andWhere);
  expect(sql).toContain('JSON_CONTAINS(facility.customValues');
});

it('resolves only visible choice and boolean columns in admin order', async () => {
  const builder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([
      { ...column, builtinKey: null },
      { ...column, id: 'text', type: 'TEXT' },
    ]),
  };
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => builder }),
  } as unknown as EntityManager;
  const result = await withColumnFacets(manager, ['facility'], {});
  expect(result.columnFacets.map(({ column }) => column.id)).toEqual([
    column.id,
  ]);
  expect(builder.andWhere).toHaveBeenCalledWith('column.hidden = 0');
  expect(builder.andWhere).toHaveBeenCalledWith('column.builtinKey IS NULL');
  expect(builder.orderBy).toHaveBeenCalledWith('column.position', 'ASC');
});

it.each([FacilityFilterQuery, FacetFilterRequest])(
  'accepts stable codes and repeated filters in %p',
  async (metatype) => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    const columns = [
      `${column.id}:APPENDIX_3`,
      `${column.id}:ORGANIZATION`,
      `${column.id}:NOT_APPROVED_NOT_ACCEPTED`,
      `${column.id}:none`,
      `${column.id}:true`,
    ];
    expect(
      await pipe.transform({ columns }, { type: 'query', metatype }),
    ).toMatchObject({ columns });
    expect(
      await pipe.transform(
        { columns: columns[0] },
        { type: 'query', metatype },
      ),
    ).toMatchObject({ columns: [columns[0]] });
    await expect(
      pipe.transform(
        { columns: `${column.id}:bad:sql` },
        { type: 'query', metatype },
      ),
    ).rejects.toThrow();
  },
);

it('limits facility values to visible columns of every type and parses raw JSON', () => {
  const columns = [column, { ...column, id: 'text', type: 'TEXT' as const }];
  expect(
    visibleValues(
      JSON.stringify({
        [column.id]: ['APPENDIX_3'],
        text: 'Visible',
        hidden: 1,
        removed: 'old',
      }),
      columns,
    ),
  ).toEqual({ [column.id]: ['APPENDIX_3'], text: 'Visible' });
  expect(visibleValues({ hidden: 1 }, columns)).toBeNull();
  expect(visibleValues(null, columns)).toBeNull();
});

describe('withRecordedFacility', () => {
  it('reads the facility values saved with the report and its recorded group', () => {
    const appendix2 = {
      id: 'g',
      role: 'appendix2',
      type: 'SELECT',
    } as unknown as TableColumn;
    const other = {
      id: 'o',
      role: null,
      type: 'SELECT',
    } as unknown as TableColumn;
    const { columnFacets } = withRecordedFacility({
      columnFacets: [
        { table: 'facility' as const, column: appendix2 },
        { table: 'facility' as const, column: other },
      ],
    });
    const values =
      "CASE WHEN i.facilitySnapshot IS NULL THEN facility.customValues ELSE JSON_EXTRACT(i.facilitySnapshot, '$.values') END";
    expect(columnValue(columnFacets[0])).toBe(
      `COALESCE(i.appendix2, JSON_UNQUOTE(JSON_EXTRACT(${values}, '$."g"')))`,
    );
    expect(columnValue(columnFacets[1])).toBe(
      `JSON_UNQUOTE(JSON_EXTRACT(${values}, '$."o"'))`,
    );
  });
});
