import { In, IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import { FacilityStatus, Role } from '../../../shared/domain/enums';
import { TableColumnError } from '../../table-column/domain/table-column';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import type { TableColumn } from '../../table-column/domain/table-column';
import type { ValueRules } from '../../table-column/infrastructure/apply-custom-values';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import { removeReport, saveReport, setPostponed } from './report-writes';
import { facilitySourceSnapshot } from './facility-source-snapshot';

jest.mock('./facility-report-snapshot', () => ({
  captureFacilitySnapshot: jest
    .fn()
    .mockResolvedValue({ name: 'Saved name', values: {} }),
}));
jest.mock('./facility-source-snapshot', () => ({
  facilitySourceSnapshot: jest.fn().mockResolvedValue({ ward: 'Saved ward' }),
}));

jest.mock('../../table-column/infrastructure/apply-custom-values', () => ({
  applyCustomValues: jest.fn(
    (
      _manager: unknown,
      _table: unknown,
      _rowId: unknown,
      current: unknown,
      changes: { rejected?: boolean } | undefined,
      _prepare?: unknown,
      rules?: ValueRules,
    ) =>
      changes?.rejected
        ? Promise.reject(new TableColumnError('invalid-value'))
        : Promise.resolve(
            rules ? rules.finalize([], current as never) : (changes ?? current),
          ),
  ),
}));
jest.mock('../../table-column/infrastructure/column-filters', () => ({
  visibleColumns: jest.fn(),
}));
jest.mock('../../table-column/infrastructure/table-column-lock', () => ({
  ...jest.requireActual<
    typeof import('../../table-column/infrastructure/table-column-lock')
  >('../../table-column/infrastructure/table-column-lock'),
  lockTableColumns: jest.fn(),
}));

const statusColumn: TableColumn = {
  id: 'status',
  label: 'Trạng thái cơ sở',
  type: 'SELECT',
  role: 'facilityStatus',
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  required: true,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: [
    { id: 'ACTIVE', label: 'Đang hoạt động', hidden: false },
    { id: 'INACTIVE', label: 'Ngưng hoạt động', hidden: true },
    { id: 'DISSOLVED', label: 'Giải thể', hidden: false },
  ],
};
beforeEach(() => {
  jest.mocked(visibleColumns).mockResolvedValue([statusColumn]);
});

const actor = { id: 'officer-1', role: Role.INSPECTION_OFFICER };
const clock = { today: '2026-12-26', isOpen: true };
const penalty = { customValues: { fine: 125_000 } };
const report = {
  facilityStatus: FacilityStatus.ACTIVE,
  insuranceRequired: false,
  updateFacility: true,
};

function persistence() {
  const facility: FacilityEntity = Object.assign(new FacilityEntity(), {
    id: 'facility-1',
    customValues: { status: 'ACTIVE', other: 'Kept' },
  });
  const inspection: InspectionEntity = Object.assign(new InspectionEntity(), {
    id: 'inspection-1',
    account: { id: actor.id },
    facility,
    inspectionRescheduleList: [],
    reportedAt: null,
    penalty: null,
    facilityStatus: null,
  });
  const transaction = {
    findOne: jest.fn((entity) =>
      Promise.resolve(
        entity === AccountEntity ? inspection.account : inspection,
      ),
    ),
    findOneOrFail: jest.fn().mockResolvedValue(facility),
    save: jest
      .fn<Promise<{ id: string }>, [unknown, unknown?]>()
      .mockResolvedValue({ id: 'penalty-1' }),
    update: jest.fn<void, [unknown, string, Record<string, unknown>]>(),
    existsBy: jest.fn().mockResolvedValue(false),
    delete: jest.fn(),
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
  expect(facilitySourceSnapshot).toHaveBeenCalledWith(
    transaction,
    inspection.facility.id,
    [statusColumn],
  );
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({ sourceSnapshot: { ward: 'Saved ward' } }),
  );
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
  inspection.reportedAt = new Date('2026-12-26T05:00:00Z');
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

it('writes the report status through facility custom values under the column lock', async () => {
  const { manager, transaction, inspection } = persistence();
  await saveReport(
    manager,
    actor,
    inspection.id,
    { ...report, facilityStatus: 'DISSOLVED' },
    clock,
  );
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({
      facilityStatus: 'DISSOLVED',
      inspectedOn: clock.today,
    }),
  );
  expect(transaction.save).toHaveBeenCalledWith(
    expect.objectContaining({
      customValues: { status: 'DISSOLVED', other: 'Kept' },
    }),
  );
  expect(transaction.save.mock.calls[0][0]).not.toHaveProperty(
    'facilityStatus',
  );
  expect(applyCustomValues).toHaveBeenLastCalledWith(
    transaction,
    'facility',
    inspection.facility.id,
    { status: 'ACTIVE', other: 'Kept' },
    {},
    undefined,
    expect.objectContaining({ finalize: expect.any(Function) as unknown }),
    true,
  );
});

it('keeps the facility list unchanged unless asked to update it', async () => {
  const { manager, transaction, inspection } = persistence();
  await saveReport(
    manager,
    actor,
    inspection.id,
    { ...report, facilityStatus: 'DISSOLVED', updateFacility: false },
    clock,
  );
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({
      facilityStatus: 'DISSOLVED',
      facilitySnapshot: expect.objectContaining({
        values: { status: 'DISSOLVED' },
      }) as unknown,
    }),
  );
  expect(transaction.save).not.toHaveBeenCalled();
});

it.each([undefined, '', 'unknown', 'INACTIVE'])(
  'rejects a required, invalid or newly hidden status %s',
  async (facilityStatus) => {
    const { manager, transaction, inspection } = persistence();
    await expect(
      saveReport(
        manager,
        actor,
        inspection.id,
        { ...report, facilityStatus },
        clock,
      ),
    ).rejects.toMatchObject({ reason: 'invalid' });
    expect(transaction.update).not.toHaveBeenCalled();
    expect(transaction.save).not.toHaveBeenCalled();
  },
);

it('accepts the recorded hidden option when editing even if the facility has a different status', async () => {
  const { manager, transaction, inspection } = persistence();
  inspection.reportedAt = new Date('2026-12-26T05:00:00Z');
  inspection.facilityStatus = 'INACTIVE';
  inspection.inspectedOn = '2026-12-25';
  await saveReport(
    manager,
    actor,
    inspection.id,
    { ...report, facilityStatus: 'INACTIVE' },
    clock,
  );
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({
      facilityStatus: 'INACTIVE',
      inspectedOn: '2026-12-25',
      reportedAt: inspection.reportedAt,
    }),
  );
  expect(inspection.facility.customValues.status).toBe('INACTIVE');
});

it('keeps the facility status when an optional status is left blank', async () => {
  const { manager, transaction, inspection } = persistence();
  jest
    .mocked(visibleColumns)
    .mockResolvedValue([{ ...statusColumn, required: false }]);
  await saveReport(
    manager,
    actor,
    inspection.id,
    { insuranceRequired: false },
    clock,
  );
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({ facilityStatus: null }),
  );
  expect(inspection.facility.customValues).toEqual({
    status: 'ACTIVE',
    other: 'Kept',
  });
});

it('does not update the facility when another reported visit has a strictly later inspected day', async () => {
  const { manager, transaction, inspection } = persistence();
  transaction.existsBy.mockResolvedValue(true);
  await saveReport(
    manager,
    actor,
    inspection.id,
    { ...report, facilityStatus: 'DISSOLVED' },
    clock,
  );
  expect(transaction.existsBy).toHaveBeenCalledWith(
    InspectionEntity,
    expect.objectContaining({
      inspectedOn: MoreThan(clock.today),
    }),
  );
  expect(transaction.save).not.toHaveBeenCalled();
  expect(inspection.facility.customValues.status).toBe('ACTIVE');
});

it.each([
  { columns: [], edited: false },
  { columns: [], edited: true },
  { columns: [{ ...statusColumn, hidden: true }], edited: false },
  { columns: [{ ...statusColumn, hidden: true }], edited: true },
  { columns: [{ ...statusColumn, type: 'TEXT' as const }], edited: true },
])(
  'ignores submitted status when unavailable: %j',
  async ({ columns, edited }) => {
    const { manager, transaction, inspection } = persistence();
    inspection.reportedAt = edited ? new Date('2026-12-26T05:00:00Z') : null;
    inspection.facilityStatus = edited ? 'INACTIVE' : null;
    jest.mocked(visibleColumns).mockResolvedValue(columns);
    await saveReport(
      manager,
      actor,
      inspection.id,
      { ...report, facilityStatus: 'unknown' },
      clock,
    );
    expect(transaction.update).toHaveBeenCalledWith(
      InspectionEntity,
      inspection.id,
      expect.objectContaining({ facilityStatus: edited ? 'INACTIVE' : null }),
    );
    expect(transaction.save).not.toHaveBeenCalled();
    expect(transaction.existsBy).not.toHaveBeenCalled();
  },
);

it('postpones without touching either status', async () => {
  const { manager, transaction, inspection } = persistence();
  await setPostponed(manager, actor, inspection.id, true, clock);
  expect(transaction.findOneOrFail).not.toHaveBeenCalled();
  expect(transaction.update.mock.calls[0][2]).not.toHaveProperty(
    'facilityStatus',
  );
  expect(transaction.save).not.toHaveBeenCalled();
});

it('restores the latest remaining non-null option, including a hidden option, when deleting the deciding report', async () => {
  const { manager, transaction, inspection } = persistence();
  inspection.reportedAt = new Date('2026-12-26T05:00:00Z');
  inspection.facilityStatus = 'ACTIVE';
  inspection.inspectedOn = clock.today;
  transaction.findOne
    .mockResolvedValueOnce(inspection)
    .mockResolvedValueOnce(inspection.account)
    .mockResolvedValueOnce(inspection)
    .mockResolvedValueOnce(
      Object.assign(new InspectionEntity(), { facilityStatus: 'INACTIVE' }),
    );
  await removeReport(manager, actor, inspection.id, false, clock);
  expect(transaction.update).toHaveBeenCalledWith(
    InspectionEntity,
    inspection.id,
    expect.objectContaining({
      reportedAt: null,
      inspectedOn: null,
      facilityStatus: null,
    }),
  );
  expect(transaction.findOne).toHaveBeenLastCalledWith(InspectionEntity, {
    where: {
      facility: { id: inspection.facility.id },
      reportedAt: Not(IsNull()),
      inspectedOn: Not(IsNull()),
      facilityStatus: In(['ACTIVE', 'INACTIVE', 'DISSOLVED']),
    },
    order: { inspectedOn: 'DESC', reportedAt: 'DESC' },
  });
  expect(inspection.facility.customValues).toEqual({
    status: 'INACTIVE',
    other: 'Kept',
  });
});

it.each([
  'hidden',
  'missing',
  'different',
  'newer',
  'no-remaining',
  'not-recorded',
])('keeps facility status on delete when %s', async (condition) => {
  const { manager, transaction, inspection } = persistence();
  inspection.reportedAt = new Date('2026-12-26T05:00:00Z');
  inspection.facilityStatus =
    condition === 'different' ? 'DISSOLVED' : 'ACTIVE';
  inspection.inspectedOn = clock.today;
  if (condition === 'hidden')
    jest
      .mocked(visibleColumns)
      .mockResolvedValue([{ ...statusColumn, hidden: true }]);
  if (condition === 'missing')
    jest.mocked(visibleColumns).mockResolvedValue([]);
  if (condition === 'not-recorded') {
    inspection.facilityStatus = null;
    inspection.facility.customValues = null;
  }
  if (condition === 'newer') transaction.existsBy.mockResolvedValue(true);
  transaction.findOne
    .mockResolvedValueOnce(inspection)
    .mockResolvedValueOnce(inspection.account)
    .mockResolvedValueOnce(inspection)
    .mockResolvedValueOnce(null);
  await removeReport(manager, actor, inspection.id, false, clock);
  expect(transaction.save).not.toHaveBeenCalled();
  expect(inspection.facility.customValues?.status).toBe(
    condition === 'not-recorded' ? undefined : 'ACTIVE',
  );
});

it.each([false, true])(
  'applies facility custom value uniqueness while accepting recorded hidden options, duplicate=%s',
  async (duplicate) => {
    const { manager, transaction, inspection } = persistence();
    inspection.reportedAt = new Date('2026-12-26T05:00:00Z');
    inspection.facilityStatus = 'INACTIVE';
    const columns = [
      { ...statusColumn, builtinKey: null, rules: { unique: true } },
      {
        ...statusColumn,
        id: 'unrelated',
        builtinKey: null,
        role: null,
        type: 'TEXT',
        options: [],
      },
    ];
    const builder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(columns),
    };
    const query = jest
      .fn()
      .mockResolvedValue(duplicate ? [{ id: 'other-facility' }] : []);
    Object.assign(transaction, {
      getRepository: () => ({ createQueryBuilder: () => builder }),
      query,
    });
    const real = jest.requireActual<
      typeof import('../../table-column/infrastructure/apply-custom-values')
    >('../../table-column/infrastructure/apply-custom-values');
    jest
      .mocked(applyCustomValues)
      .mockResolvedValueOnce(null)
      .mockImplementationOnce(real.applyCustomValues);
    const result = saveReport(
      manager,
      actor,
      inspection.id,
      { ...report, facilityStatus: 'INACTIVE' },
      clock,
    );
    if (duplicate) {
      await expect(result).rejects.toMatchObject({ reason: 'duplicate-value' });
      expect(transaction.save).not.toHaveBeenCalled();
    } else {
      await result;
      expect(inspection.facility.customValues).toEqual({
        status: 'INACTIVE',
        other: 'Kept',
      });
    }
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('JSON_EXTRACT(custom_values, ?)'),
      ['$."status"', 'INACTIVE', inspection.facility.id],
    );
  },
);
