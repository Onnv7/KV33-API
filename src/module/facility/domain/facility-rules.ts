import {
  FacilityAppendix,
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

export function approvalStatusOnCreate(
  list: FacilityAppendix[],
  status: FireSafetyApprovalStatus,
) {
  return list.includes(FacilityAppendix.APPENDIX_3) ? status : null;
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
