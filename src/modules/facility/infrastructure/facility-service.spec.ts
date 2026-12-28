jest.mock('./apply-builtin-fields', () => ({
  facilityFields: jest.fn(),
  applyBuiltinFields: jest.fn(),
}));
jest.mock('../../table-column/infrastructure/apply-custom-values', () => ({
  applyCustomValues: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('../../table-column/infrastructure/table-column-lock', () => ({
  lockTableColumns: jest.fn(),
}));

import {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { TableColumnError } from '../../table-column/domain/table-column';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { TypeOrmFacilityStore } from './typeorm-facility-store';
import { FacilityService } from '../application/facility-service';
import type {
  Facility,
  FacilityQuery,
  FacilityStore,
} from '../application/facility-port';

const transactional = (save: jest.Mock) => ({
  transaction: (run: (manager: object) => unknown) =>
    run({
      save,
      findOneOrFail: () => Promise.resolve({ customValues: null }),
    }),
});
const officer = { id: 'u1', role: Role.INSPECTION_OFFICER };
const admin = { id: 'admin', role: Role.ADMIN };

function storedFacility(id: string, status = BatchStatus.OPEN): Facility {
  return {
    id,
    name: 'Saved name',
    pc07RecordCode: 'PC07-1',
    commandCenter: { id: 'cc1', code: '7925006271043' },
    streetName: 'Saved street',
    neighborhood: 'Saved neighborhood',
    ward: 'Saved ward',
    industry: { id: 'i1', name: 'Saved industry' },
    updatedAt: new Date('2026-01-01'),
    managementHistoryList: [
      {
        batch: { id: 'b1', status, createdAt: new Date('2026-01-01') },
        account: { id: officer.id },
        facilityRecordStatus: FacilityRecordStatus.ENDED,
      },
    ],
  };
}

describe('FacilityService lists without pagination', () => {
  const query: FacilityQuery = {
    batchId: 'b1',
    page: 7,
    pageSize: 0,
    key: 'Saved',
    filters: { status: [FacilityRecordStatus.ENDED], industry: ['i1'] },
  };

  it.each([undefined, officer.id])(
    'returns all rows in order for account %s',
    async (accountId) => {
      const rows = [storedFacility('f2'), storedFacility('f1')];
      const list = jest.fn().mockResolvedValue([rows, 2]);
      const findUsage = jest.fn().mockResolvedValue([
        { id: 'f2', histories: 1, inspections: 0 },
        { id: 'f1', histories: 2, inspections: 0 },
      ]);
      const service = new FacilityService({
        list,
        findUsage,
      } as unknown as FacilityStore);
      const result = accountId
        ? await service.getFacilityList(officer, accountId, query)
        : await service.getAllFacilityList(query);

      expect(list).toHaveBeenCalledWith(query, accountId);
      expect(result).toEqual({
        facilityList: [
          { ...rows[0], canDelete: true },
          { ...rows[1], canDelete: false },
        ],
        totalItems: 2,
        totalPages: 1,
      });
    },
  );

  it('returns zero pages for an empty result', async () => {
    const list = jest.fn().mockResolvedValue([[], 0]);
    const findUsage = jest.fn().mockResolvedValue([]);
    const service = new FacilityService({
      list,
      findUsage,
    } as unknown as FacilityStore);
    await expect(service.getAllFacilityList(query)).resolves.toEqual({
      facilityList: [],
      totalItems: 0,
      totalPages: 0,
    });
  });
});

describe('FacilityService.batchUpdateFacilities', () => {
  function setup(...facilities: Facility[]) {
    const findOne = jest.fn(
      ({
        where,
        relations,
      }: {
        where: { id: string };
        relations: { industry?: boolean };
      }) => {
        const facility = structuredClone(
          facilities.find(({ id }) => id === where.id),
        );
        if (facility && !relations.industry) delete facility.industry;
        return Promise.resolve(facility ?? null);
      },
    );
    const save = jest.fn().mockResolvedValue({});
    const manager = transactional(save);
    const transaction = jest.spyOn(manager, 'transaction');
    const findIndustry = jest.fn().mockResolvedValue(null);
    const service = new FacilityService(
      new TypeOrmFacilityStore(
        { findOne, manager } as never,
        {} as never,
        { findOne: findIndustry } as never,
        {} as never,
        {} as never,
      ),
    );
    return { service, findOne, save, findIndustry, transaction };
  }

  it('keeps omitted fields and sends only submitted custom values to the store', async () => {
    const facility = storedFacility('f1');
    const { service, save, findIndustry } = setup(facility);
    const customValues = { year: 2026 };

    await expect(
      service.batchUpdateFacilities(officer, 'b1', [
        {
          facilityId: 'f1',
          changes: {
            name: 'New name',
            streetName: null,
            commandCenter: {},
            customValues,
          },
        },
      ]),
    ).resolves.toEqual({ saved: ['f1'], failed: [] });

    expect(save).toHaveBeenCalledWith(FacilityEntity, {
      ...facility,
      name: 'New name',
      streetName: null,
      updatedAt: expect.any(Date) as unknown,
      customValues: null,
    });
    expect(findIndustry).not.toHaveBeenCalled();
    expect(jest.mocked(applyCustomValues).mock.lastCall?.[4]).toEqual(
      customValues,
    );
  });

  it('validates a supplied industry and allows clearing it', async () => {
    const { service, save, findIndustry } = setup(
      storedFacility('f1'),
      storedFacility('f2'),
    );

    await expect(
      service.batchUpdateFacilities(officer, 'b1', [
        { facilityId: 'f1', changes: { industryId: ' missing ' } },
        { facilityId: 'f2', changes: { industryId: null } },
      ]),
    ).resolves.toEqual({
      saved: ['f2'],
      failed: [
        {
          facilityId: 'f1',
          message: ErrorResponseData.INDUSTRY_NOT_FOUND.subErrorMessage,
        },
      ],
    });
    expect(findIndustry).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'missing' } }),
    );
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(
      FacilityEntity,
      expect.objectContaining({ id: 'f2', industry: null }),
    );
  });

  it('saves permitted items in order and reports a forbidden item independently', async () => {
    const forbidden = storedFacility('f2');
    forbidden.managementHistoryList[0].account = { id: 'other' };
    const { service, save, transaction } = setup(
      storedFacility('f1'),
      forbidden,
      storedFacility('f3'),
    );

    await expect(
      service.batchUpdateFacilities(officer, 'b1', [
        { facilityId: 'f1', changes: { name: 'First' } },
        { facilityId: 'f2', changes: { name: 'Second' } },
        { facilityId: 'f3', changes: { name: 'Third' } },
      ]),
    ).resolves.toEqual({
      saved: ['f1', 'f3'],
      failed: [
        { facilityId: 'f2', message: ErrorResponseData.FORBIDDEN.errorMessage },
      ],
    });
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenNthCalledWith(
      1,
      FacilityEntity,
      expect.objectContaining({ id: 'f1', name: 'First' }),
    );
    expect(save).toHaveBeenNthCalledWith(
      2,
      FacilityEntity,
      expect.objectContaining({ id: 'f3', name: 'Third' }),
    );
  });

  it('blocks an officer from editing a closed batch and lets an admin edit it', async () => {
    const { service, save } = setup(storedFacility('f1', BatchStatus.CLOSED));
    const items = [{ facilityId: 'f1', changes: { name: 'Updated' } }];

    await expect(
      service.batchUpdateFacilities(officer, 'b1', items),
    ).resolves.toEqual({
      saved: [],
      failed: [
        {
          facilityId: 'f1',
          message: ErrorResponseData.BATCH_CLOSED_CANNOT_UPDATE.subErrorMessage,
        },
      ],
    });
    expect(save).not.toHaveBeenCalled();
    await expect(
      service.batchUpdateFacilities(admin, 'b1', items),
    ).resolves.toEqual({ saved: ['f1'], failed: [] });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['invalid-value', ErrorResponseData.TABLE_COLUMN_INVALID_VALUE],
    ['required-value', ErrorResponseData.TABLE_COLUMN_REQUIRED_VALUE],
    ['duplicate-value', ErrorResponseData.TABLE_COLUMN_DUPLICATE_VALUE],
  ] as const)(
    'reports %s validation errors from the write path',
    async (reason, errorData) => {
      const { service, save, transaction } = setup(
        storedFacility('f1'),
        storedFacility('f2'),
      );
      jest
        .mocked(applyCustomValues)
        .mockRejectedValueOnce(new TableColumnError(reason, 'Test field'));

      await expect(
        service.batchUpdateFacilities(officer, 'b1', [
          { facilityId: 'f1', changes: { name: 'First' } },
          { facilityId: 'f2', changes: { name: 'Second' } },
        ]),
      ).resolves.toEqual({
        saved: ['f2'],
        failed: [
          {
            facilityId: 'f1',
            message: expect.stringContaining(
              errorData.subErrorMessage,
            ) as unknown,
          },
        ],
      });
      expect(transaction).toHaveBeenCalledTimes(2);
      expect(save).toHaveBeenCalledTimes(1);
    },
  );

  it('propagates an unknown error without processing later items', async () => {
    const { service, findOne, save } = setup(
      storedFacility('f1'),
      storedFacility('f2'),
      storedFacility('f3'),
    );
    const error = new Error('Database unavailable');
    save.mockResolvedValueOnce({}).mockRejectedValueOnce(error);
    await expect(
      service.batchUpdateFacilities(officer, 'b1', [
        { facilityId: 'f1', changes: {} },
        { facilityId: 'f2', changes: {} },
        { facilityId: 'f3', changes: {} },
      ]),
    ).rejects.toBe(error);
    expect(findOne).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe('FacilityService.updateFacility', () => {
  it('updates the stored command center code without loading the legacy scale', async () => {
    const stored = {
      id: 'f1',
      commandCenter: { id: 'cc1', code: '7925006271043' },
      managementHistoryList: [
        { batch: { id: 'batch-0' }, account: { id: 'other' } },
        {
          batch: { id: 'batch-1', status: BatchStatus.OPEN },
          account: { id: officer.id },
        },
      ],
    };

    const findOne = jest.fn(
      ({ relations }: { relations: Record<string, unknown> }) =>
        Promise.resolve({
          id: stored.id,
          ...Object.fromEntries(
            Object.entries(stored).filter(([key]) => relations[key]),
          ),
        }),
    );
    const save = jest.fn().mockResolvedValue({});
    const service = new FacilityService(
      new TypeOrmFacilityStore(
        { findOne, manager: transactional(save) } as never,
        {} as never,
        { findOne: () => Promise.resolve({ id: 'i1' }) } as never,
        {} as never,
        {} as never,
      ),
    );
    await service.updateFacility(officer, 'f1', 'batch-1', {
      commandCenter: { code: '7925006271043' },
      facilityAppendixList: [FacilityAppendix.APPENDIX_3],
    } as never);

    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'f1', isDeleted: false } }),
    );
    expect(save).toHaveBeenCalledWith(
      FacilityEntity,
      expect.objectContaining({
        updatedAt: expect.any(Date) as unknown,
        commandCenter: { id: 'cc1', code: '7925006271043' },
      }),
    );
  });
});

describe('FacilityService.updateFacility batch and status rules', () => {
  const setup = (
    laterBatch: boolean,
    facilityRecordStatus = FacilityRecordStatus.ACTIVE,
    status = BatchStatus.CLOSED,
  ) => {
    const batch = {
      id: 'b1',
      status,
      createdAt: new Date('2026-01-01'),
    };
    const history = {
      batch,
      account: { id: officer.id },
      facilityRecordStatus,
    };
    const later = {
      ...history,
      batch: { ...batch, id: 'b2', createdAt: new Date('2026-06-01') },
    };
    const save = jest.fn().mockResolvedValue({});
    const service = new FacilityService(
      new TypeOrmFacilityStore(
        {
          findOne: () =>
            Promise.resolve({
              id: 'f1',
              managementHistoryList: laterBatch ? [history, later] : [history],
            }),
          manager: transactional(save),
        } as never,
        {} as never,
        { findOne: () => Promise.resolve({ id: 'i1' }) } as never,
        {} as never,
        {} as never,
      ),
    );
    const update = (
      user: typeof officer,
      facilityRecordStatus: FacilityRecordStatus,
    ) =>
      service.updateFacility(user, 'f1', 'b1', {
        commandCenter: {},
        facilityAppendixList: [FacilityAppendix.APPENDIX_3],
        facilityRecordStatus,
      } as never);
    return { update, save };
  };

  it('is view-only for the officer who manages the facility', async () => {
    const { update, save } = setup(false);
    await expect(
      update(officer, FacilityRecordStatus.ACTIVE),
    ).rejects.toMatchObject({ reason: 'batch-closed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('lets an admin edit and end a record that was not carried over', async () => {
    const { update, save } = setup(false);
    await update(admin, FacilityRecordStatus.ENDED);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('lets an admin edit but not end a record continued in a later batch', async () => {
    const { update, save } = setup(true);
    await update(admin, FacilityRecordStatus.ACTIVE);
    expect(save).toHaveBeenCalledTimes(1);
    await expect(
      update(admin, FacilityRecordStatus.ENDED),
    ).rejects.toMatchObject({ reason: 'record-carried-over' });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each([
    { user: officer, status: BatchStatus.OPEN },
    { user: admin, status: BatchStatus.CLOSED },
  ])(
    'lets $user.role reopen an ended record in a $status batch',
    async ({ user, status }) => {
      const { update, save } = setup(false, FacilityRecordStatus.ENDED, status);
      await update(user, FacilityRecordStatus.ACTIVE);
      expect(save).toHaveBeenCalledWith(
        FacilityEntity,
        expect.objectContaining({
          managementHistoryList: [
            expect.objectContaining({
              facilityRecordStatus: FacilityRecordStatus.ACTIVE,
            }) as unknown,
          ],
        }),
      );
    },
  );

  it('rejects reopening a record that continued in a later batch', async () => {
    const { update, save } = setup(true, FacilityRecordStatus.ENDED);
    await expect(
      update(admin, FacilityRecordStatus.ACTIVE),
    ).rejects.toMatchObject({
      reason: 'record-carried-over',
    });
    expect(save).not.toHaveBeenCalled();
  });
});

describe('FacilityService.deleteFacilityList', () => {
  const facility = (id: string, accountId: string, histories = 1) => ({
    id,
    histories,
    managementHistoryList: [{ account: { id: accountId } }],
  });
  const setup = (...found: ReturnType<typeof facility>[]) => {
    const findForDeletion = jest.fn();
    found.forEach((item) => findForDeletion.mockResolvedValueOnce(item));
    const softDelete = jest.fn();
    const findUsage = jest.fn().mockResolvedValue(
      found.map(({ id, histories }) => ({
        id,
        histories,
        inspections: 0,
      })),
    );
    const service = new FacilityService({
      findForDeletion,
      findForDeletionInOpenBatch: findForDeletion,
      findUsage,
      softDelete,
    } as never);
    return { service, softDelete };
  };

  it('deletes nothing when one facility cannot be deleted', async () => {
    const { service, softDelete } = setup(
      facility('a', officer.id),
      facility('b', officer.id, 2),
    );
    await expect(
      service.deleteFacilityList(officer, ['a', 'b']),
    ).rejects.toMatchObject({ reason: 'cannot-delete' });
    expect(softDelete).not.toHaveBeenCalled();
  });

  it('deletes nothing when an officer includes a facility managed by someone else', async () => {
    const { service, softDelete } = setup(
      facility('a', officer.id),
      facility('b', 'other'),
    );
    await expect(
      service.deleteFacilityList(officer, ['a', 'b']),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    expect(softDelete).not.toHaveBeenCalled();
  });

  it('lets an admin delete facilities managed by others in one call', async () => {
    const list = [facility('a', officer.id), facility('b', 'other')];
    const { service, softDelete } = setup(...list);
    await service.deleteFacilityList(admin, ['a', 'b', 'a']);
    expect(softDelete.mock.calls).toEqual([[list]]);
  });
});

describe('FacilityService creating for an officer', () => {
  const owner = { id: 'u1' };
  const setup = () => {
    const store = {
      findAccount: jest.fn().mockResolvedValue(owner),
      findActiveOfficer: jest.fn((id: string) =>
        Promise.resolve(id === owner.id ? owner : null),
      ),
      findOpenBatch: jest.fn().mockResolvedValue({ id: 'batch-1' }),
      findIndustry: jest.fn().mockResolvedValue({ id: 'i1' }),
      findByNames: jest.fn().mockResolvedValue([{ id: 'a3' }]),
      create: jest.fn((data: unknown) => data),
      saveCreated: jest.fn((data: unknown) => Promise.resolve(data)),
      saveList: jest.fn(),
    };
    return { store, service: new FacilityService(store as never) };
  };
  const facility = {
    industryId: 'i1',
    commandCenter: {},
    facilityAppendixList: [FacilityAppendix.APPENDIX_3],
  };
  const single = (accountId?: string) =>
    ({ ...facility, batchId: 'batch-1', accountId }) as never;
  const list = (accountId?: string) =>
    ({ facilityList: [facility], batchId: 'batch-1', accountId }) as never;

  it('assigns facilities created by an admin to the chosen officer', async () => {
    const { store, service } = setup();
    await service.createFacility(admin, single('u1'));
    await service.createFacilityList(admin, list('u1'));
    const assigned = expect.objectContaining({
      managementHistoryList: [expect.objectContaining({ account: owner })],
    }) as unknown;
    expect(store.saveCreated).toHaveBeenCalledWith(assigned, {});
    expect(store.saveList).toHaveBeenCalledWith([assigned], [{}]);
    expect(store.findAccount).not.toHaveBeenCalled();
  });

  it.each([undefined, 'admin', 'inactive'])(
    'rejects an admin who chooses %s instead of an active officer',
    async (accountId) => {
      const { store, service } = setup();
      for (const attempt of [
        () => service.createFacility(admin, single(accountId)),
        () => service.createFacilityList(admin, list(accountId)),
      ])
        await expect(attempt()).rejects.toMatchObject({
          reason: 'officer-not-found',
        });
      expect(store.saveCreated).not.toHaveBeenCalled();
      expect(store.saveList).not.toHaveBeenCalled();
    },
  );

  it('lets an officer create only for themselves', async () => {
    const { store, service } = setup();
    await service.createFacility(officer, single());
    expect(store.saveCreated).toHaveBeenCalledTimes(1);
    await expect(
      service.createFacility(officer, single('someone-else')),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    expect(store.saveCreated).toHaveBeenCalledTimes(1);
  });
});
