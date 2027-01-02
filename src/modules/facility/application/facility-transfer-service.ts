import { isUUID } from 'class-validator';
import {
  canRequestTransfer,
  FacilityTransferError,
  maxTransferFacilities,
  type TransferAction,
  type TransferActor,
  type TransferStatus,
} from '../domain/facility-transfer';

export type TransferRecord = {
  id: string;
  batchName: string;
  status: TransferStatus;
  fromAccountId: string;
  fromName: string;
  toAccountId: string;
  toName: string;
  createdByName: string;
  note: string | null;
  createdAt: Date;
  decidedAt: Date | null;
  decidedByName: string | null;
  facilities: { id: string; name: string }[];
};

export type NewTransfer = {
  facilityIds: string[];
  toAccountId: string;
  note: string | null;
};

export interface FacilityTransferStore {
  create(actor: TransferActor, input: NewTransfer): Promise<TransferRecord[]>;
  decide(
    actor: TransferActor,
    id: string,
    action: TransferAction,
  ): Promise<TransferRecord>;
  list(actor: TransferActor): Promise<TransferRecord[]>;
  officers(): Promise<{ id: string; fullName: string }[]>;
}

export class FacilityTransferService {
  constructor(private readonly store: FacilityTransferStore) {}

  create(actor: TransferActor, body: unknown) {
    if (!canRequestTransfer(actor))
      throw new FacilityTransferError('forbidden');
    return this.store.create(actor, parseTransfer(body));
  }

  decide(actor: TransferActor, id: string, action: TransferAction) {
    if (!isUUID(id)) throw new FacilityTransferError('invalid');
    return this.store.decide(actor, id, action);
  }

  list(actor: TransferActor) {
    return this.store.list(actor);
  }

  officers() {
    return this.store.officers();
  }
}

export function parseTransfer(body: unknown): NewTransfer {
  if (body === null || typeof body !== 'object')
    throw new FacilityTransferError('invalid');
  const { facilityIds, toAccountId, note } = body as Record<string, unknown>;
  if (
    !Array.isArray(facilityIds) ||
    facilityIds.length === 0 ||
    facilityIds.length > maxTransferFacilities ||
    !facilityIds.every((id) => typeof id === 'string' && isUUID(id)) ||
    typeof toAccountId !== 'string' ||
    !isUUID(toAccountId) ||
    (note !== undefined && note !== null && typeof note !== 'string') ||
    (typeof note === 'string' && note.length > 500)
  )
    throw new FacilityTransferError('invalid');
  return {
    facilityIds: [...new Set(facilityIds as string[])],
    toAccountId,
    note: typeof note === 'string' && note.trim() ? note.trim() : null,
  };
}
