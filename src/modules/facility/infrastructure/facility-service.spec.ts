import {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { TypeOrmFacilityStore } from './typeorm-facility-store';
import { FacilityService } from '../application/facility-service';

const transactional = (save: jest.Mock) => ({
  transaction: (run: (manager: object) => unknown) =>
    run({
      save,
      findOneOrFail: () => Promise.resolve({ customValues: null }),
    }),
});
const officer = { id: 'u1', role: Role.INSPECTION_OFFICER };
const admin = { id: 'admin', role: Role.ADMIN };

describe('FacilityService.updateFacility', () => {
  it('updates the stored command center and scale instead of replacing them', async () => {
    const stored = {
      id: 'f1',
      commandCenter: { id: 'cc1', code: '7925006271043', isDbDeclared: false },
      facilityScale: { id: 's1', numberOfFloors: 1, totalArea: 10, volume: 30 },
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
        { find: () => Promise.resolve([{ id: 'a1' }]) } as never,
        {} as never,
      ),
    );
    await service.updateFacility(officer, 'f1', 'batch-1', {
      commandCenter: { code: '7925006271043', isDbDeclared: true },
      facilityAppendixList: [FacilityAppendix.APPENDIX_3],
      numberOfFloors: 2,
      totalArea: 20,
      volume: 60,
    } as never);

    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'f1', isDeleted: false } }),
    );
    expect(save).toHaveBeenCalledWith(
      FacilityEntity,
      expect.objectContaining({
        updatedAt: expect.any(Date) as unknown,
        commandCenter: { id: 'cc1', code: '7925006271043', isDbDeclared: true },
        facilityScale: {
          id: 's1',
          numberOfFloors: 2,
          totalArea: 20,
          volume: 60,
        },
      }),
    );
  });
});

describe('FacilityService.updateFacility in a closed batch', () => {
  const setup = (laterBatch: boolean) => {
    const batch = {
      id: 'b1',
      status: BatchStatus.CLOSED,
      createdAt: new Date('2026-01-01'),
    };
    const history = {
      batch,
      account: { id: officer.id },
      facilityRecordStatus: FacilityRecordStatus.ACTIVE,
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
        { find: () => Promise.resolve([{ id: 'a1' }]) } as never,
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
    expect(store.saveCreated).toHaveBeenCalledWith(assigned, undefined);
    expect(store.saveList).toHaveBeenCalledWith([assigned], [undefined]);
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
