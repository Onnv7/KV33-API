import {
  BatchStatus,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { defaultColumns } from '../../table-column/domain/builtin-columns';
import type { Facility } from './facility-port';
import {
  FacilityShareService,
  type FacilityShareRecord,
  type FacilityShareStore,
} from './facility-share-service';

const owner = { id: 'owner', role: Role.INSPECTION_OFFICER };
const creator = { id: 'creator', role: Role.FIREFIGHTING_OFFICER };
const other = { id: 'other', role: Role.INSPECTION_OFFICER };
const admin = { id: 'admin', role: Role.ADMIN };
const now = new Date('2026-12-29T00:00:00.000Z');
const token = 'a'.repeat(43);

function setup(status = BatchStatus.OPEN) {
  const facility: Facility = {
    id: 'facility',
    name: 'Cơ sở',
    industry: null,
    commandCenter: { code: null },
    updatedAt: now,
    managementHistoryList: [
      {
        batch: { id: 'batch', status, createdAt: now },
        account: owner,
        facilityRecordStatus: FacilityRecordStatus.NEW,
      },
    ],
  };
  const record: FacilityShareRecord = {
    id: 'link',
    token,
    facilityId: 'facility',
    batchId: 'batch',
    batchName: 'Đợt 1',
    createdById: creator.id,
    createdByName: 'Người tạo',
    createdAt: now,
    expiresAt: null,
    revokedAt: null,
    viewCount: 0,
    lastViewedAt: null,
  };
  const store = {
    get: jest.fn().mockResolvedValue(facility),
    findForUpdate: jest.fn().mockResolvedValue(facility),
    add: jest.fn().mockResolvedValue(record),
    listActive: jest.fn().mockResolvedValue([record]),
    findById: jest.fn().mockResolvedValue(record),
    findByToken: jest.fn().mockResolvedValue(record),
    revoke: jest.fn(),
    recordView: jest.fn().mockResolvedValue(true),
    columns: jest.fn().mockResolvedValue(defaultColumns('facility')),
  } satisfies FacilityShareStore;
  const plans = {
    list: jest
      .fn()
      .mockResolvedValue([
        { id: 'image', caption: 'Tầng 1', uploadedByName: 'Bí mật' },
      ]),
    open: jest.fn().mockResolvedValue('file'),
  };
  return {
    service: new FacilityShareService(store, plans, () => now),
    store,
    plans,
    record,
  };
}

const reason = (value: string) => ({ reason: value });

it('lets any viewer create a link with a random token', async () => {
  const { service, store } = setup(BatchStatus.CLOSED);
  const link = await service.create(other, 'facility', 'batch', 60);
  await service.create(other, 'facility', 'batch', null);
  const [[first], [second]] = store.add.mock.calls as [
    [{ token: string }],
    [{ token: string }],
  ];
  expect(first).toEqual({
    token: first.token,
    facilityId: 'facility',
    batchId: 'batch',
    createdById: other.id,
    createdAt: now,
    expiresAt: new Date('2026-12-29T01:00:00.000Z'),
  });
  expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(second).toMatchObject({ expiresAt: null });
  expect(second.token).not.toBe(first.token);
  expect(link).toEqual({
    id: 'link',
    token,
    createdAt: now,
    expiresAt: null,
    createdByName: 'Người tạo',
    viewCount: 0,
    lastViewedAt: null,
  });
});

it('does not create or list links for a facility outside the batch', async () => {
  const { service, store } = setup();
  store.get.mockResolvedValue(null);
  await expect(
    service.create(owner, 'facility', 'batch', 60),
  ).rejects.toMatchObject(reason('facility-not-found'));
  await expect(service.list('facility', 'batch')).rejects.toMatchObject(
    reason('facility-not-found'),
  );
  expect(store.add).not.toHaveBeenCalled();
  expect(store.listActive).not.toHaveBeenCalled();
});

it('rejects an invalid duration before saving', async () => {
  const { service, store } = setup();
  await expect(
    service.create(owner, 'facility', 'batch', 0),
  ).rejects.toMatchObject(reason('invalid'));
  expect(store.add).not.toHaveBeenCalled();
});

it('lists links active at the current time', async () => {
  const { service, store } = setup();
  await expect(service.list('facility', 'batch')).resolves.toHaveLength(1);
  expect(store.listActive).toHaveBeenCalledWith('facility', 'batch', now);
});

it.each([creator, admin, owner])('lets $id revoke the link', async (user) => {
  const { service, store } = setup();
  await service.revoke(user, 'link');
  expect(store.revoke).toHaveBeenCalledWith('link', now);
});

it.each([
  [other, BatchStatus.OPEN, 'forbidden'],
  [owner, BatchStatus.CLOSED, 'batch-closed'],
])('stops $id from revoking (%s batch)', async (user, status, failure) => {
  const { service, store } = setup(status);
  await expect(service.revoke(user, 'link')).rejects.toMatchObject(
    reason(failure),
  );
  expect(store.revoke).not.toHaveBeenCalled();
});

it('reports a missing link and keeps the first revocation time', async () => {
  const { service, store, record } = setup();
  store.findById.mockResolvedValueOnce(null);
  await expect(service.revoke(admin, 'link')).rejects.toMatchObject(
    reason('not-found'),
  );
  store.findById.mockResolvedValue({ ...record, revokedAt: now });
  await service.revoke(admin, 'link');
  expect(store.revoke).not.toHaveBeenCalled();
});

it('returns only public data and counts the view', async () => {
  const { service, store } = setup();
  const view = await service.view(token);
  const {
    facility: { fields, ...facility },
    ...share
  } = view;
  expect({ facility, ...share }).toEqual({
    facility: { name: 'Cơ sở', batchName: 'Đợt 1' },
    plans: [{ id: 'image', caption: 'Tầng 1' }],
    expiresAt: null,
  });
  expect(fields).toContainEqual({
    label: 'Tên cơ sở',
    value: 'Cơ sở',
  });
  expect(store.recordView).toHaveBeenCalledWith('link', now);
});

it.each([
  ['a missing link', null, true, 'not-found'],
  ['a revoked link', { revokedAt: now }, true, 'not-found'],
  ['an expired link', { expiresAt: now }, true, 'expired'],
  ['a removed facility', {}, false, 'not-found'],
])('hides data for %s', async (_case, change, exists, failure) => {
  const { service, store, plans, record } = setup();
  store.findByToken.mockResolvedValue(change && { ...record, ...change });
  if (!exists) store.get.mockResolvedValue(null);
  await expect(service.view(token)).rejects.toMatchObject(reason(failure));
  await expect(service.open(token, 'image', 'thumb')).rejects.toMatchObject(
    reason(failure),
  );
  expect(store.recordView).not.toHaveBeenCalled();
  expect(plans.list).not.toHaveBeenCalled();
  expect(plans.open).not.toHaveBeenCalled();
});

it('hides a deleted facility even when its link has expired', async () => {
  const { service, store, record } = setup();
  store.findByToken.mockResolvedValue({ ...record, expiresAt: now });
  store.get.mockResolvedValue(null);
  await expect(service.view(token)).rejects.toMatchObject(reason('not-found'));
});

it('hides data if the link is revoked while loading the facility', async () => {
  const { service, store, record } = setup();
  store.findByToken
    .mockResolvedValueOnce(record)
    .mockResolvedValueOnce({ ...record, revokedAt: now });
  store.recordView.mockResolvedValue(false);
  await expect(service.view(token)).rejects.toMatchObject(reason('not-found'));
});

it('does not query for a malformed token', async () => {
  const { service, store } = setup();
  await expect(service.view('short')).rejects.toMatchObject(
    reason('not-found'),
  );
  expect(store.findByToken).not.toHaveBeenCalled();
});

it('opens images through the facility of the link without counting', async () => {
  const { service, store, plans } = setup();
  await expect(service.open(token, 'image', 'image')).resolves.toBe('file');
  expect(plans.open).toHaveBeenCalledWith(
    'facility',
    'batch',
    'image',
    'image',
  );
  expect(store.recordView).not.toHaveBeenCalled();
});
