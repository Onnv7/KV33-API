import type { EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import { FacilityStatus, Role } from '../../../shared/domain/enums';
import { TableColumnError } from '../../table-column/domain/table-column';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import { removeReport, saveReport } from './report-writes';

jest.mock('../../table-column/infrastructure/apply-custom-values', () => ({
  applyCustomValues: jest.fn(
    (
      _manager: unknown,
      _table: unknown,
      _rowId: unknown,
      current: unknown,
      changes: { rejected?: boolean } | undefined,
    ) =>
      changes?.rejected
        ? Promise.reject(new TableColumnError('invalid-value'))
        : Promise.resolve(changes ?? current),
  ),
}));
jest.mock('../../table-column/infrastructure/table-column-lock', () => ({
  lockTableColumns: jest.fn(),
}));

const actor = { id: 'officer-1', role: Role.INSPECTION_OFFICER };
const clock = { today: '2026-12-26', isOpen: true };
const penalty = { customValues: { fine: 125_000 } };
const report = {
  facilityStatus: FacilityStatus.ACTIVE,
  insuranceRequired: false,
};

function persistence() {
  const facility = { id: 'facility-1', facilityStatus: FacilityStatus.ACTIVE };
  const inspection = {
    id: 'inspection-1',
    account: { id: actor.id },
    facility,
    inspectionRescheduleList: [],
    reportedAt: null,
    penalty: null,
  };
  const transaction = {
    findOne: jest.fn((entity) =>
      Promise.resolve(
        entity === AccountEntity ? inspection.account : inspection,
      ),
    ),
    findOneOrFail: jest.fn().mockResolvedValue(facility),
    save: jest.fn().mockResolvedValue({ id: 'penalty-1' }),
    update: jest.fn(),
    existsBy: jest.fn().mockResolvedValue(false),
    createQueryBuilder: jest.fn(() => ({
      relation: () => ({ of: () => ({ loadMany: () => Promise.resolve([]) }) }),
    })),
  };
  const database = {
    transaction: jest.fn(
      (
        _isolation: string,
        run: (transaction: EntityManager) => Promise<void>,
      ) => run(transaction as unknown as EntityManager),
    ),
  };
  return {
    database,
    manager: database as unknown as EntityManager,
    transaction,
    inspection,
  };
}

it('creates a penalty in the same transaction as a new report', async () => {
  const { database, manager, transaction, inspection } = persistence();
  await saveReport(
    manager,
    actor,
    inspection.id,
    { ...report, penalty },
    clock,
  );
  expect(database.transaction).toHaveBeenCalledTimes(1);
  expect(transaction.findOne).toHaveBeenNthCalledWith(2, AccountEntity, {
    where: { id: actor.id },
    lock: { mode: 'pessimistic_write' },
  });
  expect(transaction.findOneOrFail).toHaveBeenCalledWith(FacilityEntity, {
    where: { id: inspection.facility.id },
    lock: { mode: 'pessimistic_write' },
  });
  expect(transaction.update).toHaveBeenNthCalledWith(
    1,
    InspectionEntity,
    inspection.id,
    expect.objectContaining({ reportedAt: expect.any(Date) as unknown }),
  );
  expect(transaction.save).toHaveBeenCalledWith(
    PenaltyEntity,
    expect.objectContaining({ ...penalty, reportedBy: { id: actor.id } }),
  );
  expect(transaction.update).toHaveBeenNthCalledWith(
    2,
    InspectionEntity,
    inspection.id,
    {
      penalty: { id: 'penalty-1' },
    },
  );
});

it('propagates a nested penalty failure from the report transaction', async () => {
  const { manager, transaction, inspection } = persistence();
  await expect(
    saveReport(
      manager,
      actor,
      inspection.id,
      {
        ...report,
        penalty: { customValues: { rejected: true } },
      },
      clock,
    ),
  ).rejects.toMatchObject({ reason: 'invalid-value' });
  expect(transaction.save).not.toHaveBeenCalled();
});

it('applies the report rule before checking the nested penalty', async () => {
  const { manager, transaction, inspection } = persistence();
  await expect(
    saveReport(
      manager,
      actor,
      inspection.id,
      {
        ...report,
        penalty: { customValues: { rejected: true } },
      },
      { ...clock, isOpen: false },
    ),
  ).rejects.toMatchObject({ name: 'Error', reason: 'locked' });
  expect(transaction.update).not.toHaveBeenCalled();
});

it('clears custom values when removing a report', async () => {
  const { manager, transaction, inspection } = persistence();
  inspection.reportedAt = new Date('2026-12-26T05:00:00Z') as never;
  await removeReport(manager, actor, inspection.id, false, clock);
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({ customValues: null }),
  );
  expect(transaction.createQueryBuilder).not.toHaveBeenCalled();
});

it('locks columns and checks required values even when customValues is omitted', async () => {
  const { manager, transaction, inspection } = persistence();
  jest.mocked(lockTableColumns).mockClear();
  jest
    .mocked(applyCustomValues)
    .mockRejectedValueOnce(new TableColumnError('required-value'));
  await expect(
    saveReport(manager, actor, inspection.id, report, clock),
  ).rejects.toMatchObject({ reason: 'required-value' });
  expect(lockTableColumns).toHaveBeenCalledWith(
    transaction,
    'pessimistic_write',
  );
  expect(
    jest.mocked(lockTableColumns).mock.invocationCallOrder[0],
  ).toBeLessThan(transaction.findOne.mock.invocationCallOrder[0]);
  expect(applyCustomValues).toHaveBeenLastCalledWith(
    transaction,
    'report',
    inspection.id,
    undefined,
    {},
    expect.any(Function),
  );
  expect(transaction.update).not.toHaveBeenCalled();
});
