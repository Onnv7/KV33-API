import {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  type FireSafetyApprovalStatus,
  Role,
} from '../../../common/constant/enum.constant';

export function isValidAppendixList(list: FacilityAppendix[]) {
  return (
    new Set(list).size === list.length &&
    !(
      list.includes(FacilityAppendix.APPENDIX_2_GROUP_1) &&
      list.includes(FacilityAppendix.APPENDIX_2_GROUP_2)
    )
  );
}

export function approvalStatusFor(
  list: FacilityAppendix[],
  status: FireSafetyApprovalStatus,
) {
  return list.includes(FacilityAppendix.APPENDIX_3) ? status : null;
}

// A record starts as NEW and becomes ACTIVE when the next batch opens.
// The only change a user can make is to end an active record.
export function canChangeRecordStatus(
  from: FacilityRecordStatus,
  to: FacilityRecordStatus,
) {
  return (
    from === to ||
    (from === FacilityRecordStatus.ACTIVE && to === FacilityRecordStatus.ENDED)
  );
}

// Closed batches are view-only for everyone except administrators.
export function canEditBatch(user: { roles: string[] }, status: BatchStatus) {
  return status === BatchStatus.OPEN || user.roles.includes(Role.ADMIN);
}

// Once a record is carried into a later batch, its status is decided there.
export function isCarriedOver(
  batch: { createdAt: Date },
  histories: { batch?: { createdAt: Date } | null }[],
) {
  return histories.some(
    (history) => history.batch && history.batch.createdAt > batch.createdAt,
  );
}

export function canManageFacility(
  user: { id: string; roles: string[] },
  histories: { account?: { id: string } | null }[],
) {
  return (
    user.roles.includes(Role.ADMIN) ||
    histories.some(({ account }) => account?.id === user.id)
  );
}

export function canDeleteFacility(
  histories: number,
  penalties: number,
  inspections: number,
) {
  return histories <= 1 && penalties === 0 && inspections === 0;
}
