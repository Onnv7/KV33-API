import type { Role } from '../../../shared/domain/enums';
import { FacilityError } from '../domain/facility-error';
import { canEditBatch, canManageFacility } from '../domain/facility-rules';
import type { FacilityStore } from './facility-port';

export type FacilityUser = { id: string; role: Role | null };

export async function facilityForView(
  store: Pick<FacilityStore, 'get'>,
  id: string,
  batchId: string,
) {
  const facility = await store.get(id, batchId);
  if (!facility) throw new FacilityError('facility-not-found');
  return facility;
}

export async function facilityForUpdate(
  store: Pick<FacilityStore, 'findForUpdate'>,
  user: FacilityUser,
  id: string,
  batchId: string,
) {
  const facility = await store.findForUpdate(id, batchId);
  if (!facility) throw new FacilityError('facility-not-found');
  const batchHistories = facility.managementHistoryList.filter(
    (history) => history.batch?.id === batchId,
  );
  if (!canManageFacility(user, batchHistories))
    throw new FacilityError('forbidden');
  const [history] = batchHistories;
  if (!canEditBatch(user, history.batch.status))
    throw new FacilityError('batch-closed');
  return { facility, history };
}
