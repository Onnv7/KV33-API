import type { DataSource } from 'typeorm';
import { removeFirefightingRole } from './remove-firefighting-role';

function database(failAt = -1, tables = 3) {
  const query = jest.fn((_sql: string, _params?: unknown[]) => {
    void _sql;
    void _params;
    if (query.mock.calls.length - 1 === failAt) throw new Error('query failed');
  });
  const runner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: { query },
  };
  const createQueryRunner = jest.fn(() => runner);
  const dataSource = {
    query: jest.fn(() => Promise.resolve(Array.from({ length: tables }))),
    createQueryRunner,
  } as unknown as DataSource;
  return { dataSource, runner, query, createQueryRunner };
}

it('moves account roles, removes duplicate links, deletes the old role, and commits atomically', async () => {
  const { dataSource, runner, query } = database();

  await removeFirefightingRole(dataSource);

  expect(query).toHaveBeenCalledTimes(4);
  expect(query.mock.calls[0][0]).toContain('UPDATE account target');
  expect(query.mock.calls[1][0]).toContain('DELETE old_account_role');
  expect(query.mock.calls[2][0]).toContain(
    'UPDATE account_role old_account_role',
  );
  expect(query.mock.calls[3][0]).toContain('DELETE old_role FROM role');
  expect(runner.startTransaction).toHaveBeenCalledTimes(1);
  expect(runner.commitTransaction).toHaveBeenCalledTimes(1);
  expect(runner.rollbackTransaction).not.toHaveBeenCalled();
  expect(runner.release).toHaveBeenCalledTimes(1);
});

it('rolls back and releases the runner after a failed query', async () => {
  const { dataSource, runner } = database(1);

  await expect(removeFirefightingRole(dataSource)).rejects.toThrow(
    'query failed',
  );

  expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
  expect(runner.commitTransaction).not.toHaveBeenCalled();
  expect(runner.release).toHaveBeenCalledTimes(1);
});

it('skips an empty database whose role tables do not exist yet', async () => {
  const { dataSource, query, createQueryRunner } = database(-1, 0);

  await removeFirefightingRole(dataSource);

  expect(createQueryRunner).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});
