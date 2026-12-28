import {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  type FireSafetyApprovalStatus,
  Role,
} from '../../../shared/domain/enums';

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

export function canChangeRecordStatus(
  from: FacilityRecordStatus,
  to: FacilityRecordStatus,
) {
  return (
    from === to ||
    (from === FacilityRecordStatus.ACTIVE &&
      to === FacilityRecordStatus.ENDED) ||
    (from === FacilityRecordStatus.ENDED && to === FacilityRecordStatus.ACTIVE)
  );
}

export function canEditBatch(user: { role: Role | null }, status: BatchStatus) {
  return status === BatchStatus.OPEN || user.role === Role.ADMIN;
}

export function isCarriedOver(
  batch: { createdAt: Date },
  histories: { batch?: { createdAt: Date } | null }[],
) {
  return histories.some(
    (history) => history.batch && history.batch.createdAt > batch.createdAt,
  );
}

export function canManageFacility(
  user: { id: string; role: Role | null },
  histories: { account?: { id: string } | null }[],
) {
  return (
    user.role === Role.ADMIN ||
    histories.some(({ account }) => account?.id === user.id)
  );
}

export function canDeleteFacility(histories: number, inspections: number) {
  return histories <= 1 && inspections === 0;
}
