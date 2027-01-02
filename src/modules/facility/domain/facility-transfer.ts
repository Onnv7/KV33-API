import { Role } from '../../../shared/domain/enums';

export type TransferStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
export type TransferAction = 'accept' | 'reject' | 'cancel';
export type TransferActor = { id: string; role: Role | null };

export const maxTransferFacilities = 500;

export class FacilityTransferError extends Error {
  constructor(
    readonly reason: 'invalid' | 'not-found' | 'forbidden' | 'conflict',
  ) {
    super(reason);
  }
}

export function canRequestTransfer(actor: TransferActor) {
  return actor.role === Role.ADMIN || actor.role === Role.INSPECTION_OFFICER;
}

export function appliesImmediately(actor: TransferActor) {
  return actor.role === Role.ADMIN;
}

export function assertTransferOwners(
  actor: TransferActor,
  owners: ReadonlyMap<string, string>,
  facilityIds: readonly string[],
  toAccountId: string,
) {
  for (const id of facilityIds) {
    const owner = owners.get(id);
    if (!owner) throw new FacilityTransferError('invalid');
    if (owner === toAccountId) throw new FacilityTransferError('invalid');
    if (!appliesImmediately(actor) && owner !== actor.id)
      throw new FacilityTransferError('forbidden');
  }
}

export function groupByOwner(
  owners: ReadonlyMap<string, string>,
  facilityIds: readonly string[],
) {
  const groups = new Map<string, string[]>();
  for (const id of facilityIds) {
    const owner = owners.get(id);
    groups.set(owner, [...(groups.get(owner) ?? []), id]);
  }
  return groups;
}

export function assertTransferAction(
  actor: TransferActor,
  transfer: {
    status: TransferStatus;
    fromAccountId: string;
    toAccountId: string;
  },
  action: TransferAction,
) {
  if (transfer.status !== 'PENDING')
    throw new FacilityTransferError('conflict');
  if (actor.role === Role.ADMIN) return;
  const allowed =
    action === 'cancel'
      ? actor.id === transfer.fromAccountId
      : actor.id === transfer.toAccountId;
  if (!allowed) throw new FacilityTransferError('forbidden');
}

export function decidedStatus(action: TransferAction): TransferStatus {
  if (action === 'accept') return 'ACCEPTED';
  if (action === 'reject') return 'REJECTED';
  return 'CANCELLED';
}
