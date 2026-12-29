import {
  BatchStatus,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import type { Facility } from './facility-port';
import {
  FacilityPlanService,
  type FacilityPlanSession,
  type FacilityPlanStorage,
} from './facility-plan-service';

const owner = { id: 'owner', role: Role.INSPECTION_OFFICER };
const other = { id: 'other', role: Role.INSPECTION_OFFICER };
const admin = { id: 'admin', role: Role.ADMIN };
const facilityId = 'facility';
const batchId = 'batch';
const jpeg = Buffer.from([0xff, 0xd8, 0xff]);

function setup(status = BatchStatus.OPEN) {
  const facility: Facility = {
    id: facilityId,
    name: 'Cơ sở',
    industry: null,
    commandCenter: { code: null },
    updatedAt: new Date(),
    managementHistoryList: [
      {
        batch: { id: batchId, status, createdAt: new Date() },
        account: owner,
        facilityRecordStatus: FacilityRecordStatus.NEW,
      },
      {
        batch: { id: 'older', status, createdAt: new Date() },
        account: other,
        facilityRecordStatus: FacilityRecordStatus.NEW,
      },
    ],
  };
  const session = {
    get: jest
      .fn<Promise<Facility | null>, [string, string]>()
      .mockResolvedValue(facility),
    findForUpdate: jest
      .fn<Promise<Facility | null>, [string, string]>()
      .mockResolvedValue(facility),
    list: jest
      .fn<ReturnType<FacilityPlanSession['list']>, [string]>()
      .mockResolvedValue([]),
    add: jest.fn<
      ReturnType<FacilityPlanSession['add']>,
      Parameters<FacilityPlanSession['add']>
    >(),
    setCaption: jest.fn(),
    setOrder: jest.fn(),
    remove: jest.fn(),
  } satisfies FacilityPlanSession;
  const storage = {
    save: jest
      .fn<
        ReturnType<FacilityPlanStorage['save']>,
        Parameters<FacilityPlanStorage['save']>
      >()
      .mockResolvedValue(undefined),
    remove: jest.fn(),
    open: jest.fn(),
    removeFacility: jest.fn(),
  } satisfies FacilityPlanStorage;
  session.add.mockImplementation(async (image) => {
    await Promise.resolve();
    return { ...image, createdAt: new Date(), uploadedByName: null };
  });
  const plans = new FacilityPlanService(
    { withFacility: (_id, _write, run) => run(session), usage: jest.fn() },
    storage,
  );
  const upload = (user = owner) =>
    plans.upload(user, facilityId, batchId, { image: jpeg, thumb: jpeg });
  return { plans, upload, session, storage };
}

describe('facility plan permissions', () => {
  it('uses the facility view lookup without requiring ownership', async () => {
    const { plans, session } = setup(BatchStatus.CLOSED);
    await expect(plans.list(facilityId, batchId)).resolves.toEqual([]);
    expect(session.get).toHaveBeenCalledWith(facilityId, batchId);
    expect(session.findForUpdate).not.toHaveBeenCalled();
    session.get.mockResolvedValueOnce(null);
    await expect(plans.list(facilityId, batchId)).rejects.toMatchObject({
      reason: 'facility-not-found',
    });
  });

  it('denies mutations to an officer assigned only in a different batch', async () => {
    const { plans, upload, session, storage } = setup();
    await expect(upload(other)).rejects.toMatchObject({ reason: 'forbidden' });
    await expect(
      plans.caption(other, facilityId, batchId, 'image', null),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    await expect(
      plans.reorder(other, facilityId, batchId, []),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    await expect(
      plans.remove(other, facilityId, batchId, 'image'),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    expect(session.findForUpdate).toHaveBeenCalledWith(facilityId, batchId);
    expect(session.list).not.toHaveBeenCalled();
    expect(storage.save).not.toHaveBeenCalled();
    await expect(upload()).resolves.toMatchObject({ position: 0 });
  });

  it('allows admins in closed batches and blocks the assigned officer', async () => {
    const { upload, session } = setup(BatchStatus.CLOSED);
    await expect(upload()).rejects.toMatchObject({ reason: 'batch-closed' });
    await expect(upload(admin)).resolves.toMatchObject({ position: 0 });
    session.findForUpdate.mockResolvedValueOnce(null);
    await expect(upload(admin)).rejects.toMatchObject({
      reason: 'facility-not-found',
    });
  });

  it('rejects the eleventh image before writing files', async () => {
    const { upload, session, storage } = setup();
    session.list.mockResolvedValueOnce(Array(10).fill({}));
    await expect(upload()).rejects.toMatchObject({ reason: 'limit' });
    expect(storage.save).not.toHaveBeenCalled();
  });
});
