import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import { ScheduleSortRequest } from '../presentation/schedule-sort.request';
import { applyScheduleFilters, applyScheduleSort } from './schedule-list-query';

function fakeQuery() {
  const query = {
    addSelect: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    setParameter: jest.fn(),
  };
  for (const method of Object.values(query)) method.mockReturnValue(query);
  return query;
}

function sort(sortBy?: string, sortDir?: 'asc' | 'desc') {
  const query = fakeQuery();
  return applyScheduleSort(
    query as unknown as SelectQueryBuilder<InspectionEntity>,
    {} as EntityManager,
    { page: 1, pageSize: 10, sortBy, sortDir },
    'latest',
    '2026-12-30',
  ).then(() => query);
}

it('sorts a built-in column with a stable tiebreak', async () => {
  const query = await sort('note', 'desc');
  expect(query.addSelect).toHaveBeenCalledWith(
    '(inspection.registrationNote)',
    'schedule_sort',
  );
  expect(query.orderBy).toHaveBeenCalledWith('schedule_sort', 'DESC');
  expect(query.addOrderBy).toHaveBeenCalledWith('inspection.id', 'ASC');
});

it('keeps the date order when no sort is requested', async () => {
  const query = await sort();
  expect(query.orderBy).toHaveBeenCalledWith('latestDate', 'ASC');
});

it('matches any of the selected list values', async () => {
  const query = fakeQuery();
  await applyScheduleFilters(
    query as unknown as SelectQueryBuilder<InspectionEntity>,
    {} as EntityManager,
    { page: 1, pageSize: 10, officer: ['u1', 'u2'] },
  );
  expect(query.andWhere).toHaveBeenCalledWith(
    'account.id IN (:...filter_officer)',
    {
      filter_officer: ['u1', 'u2'],
    },
  );
});

it.each([
  ['status', 0],
  ['column:4f0c2a2e-6b1c-4d2a-9a57-0f2f6f1c9d11', 0],
  ['inspection.id; DROP TABLE x', 1],
])('validates the sort field %s', async (sortBy, errors) => {
  const request = plainToInstance(ScheduleSortRequest, { sortBy });
  expect(await validate(request)).toHaveLength(errors);
});
