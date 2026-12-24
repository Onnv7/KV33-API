import {
  FacilityAppendix,
  FireSafetyApprovalStatus,
} from '../../../common/constant/enum.constant';
import {
  approvalStatusOnCreate,
  canDeleteFacility,
  isValidAppendixList,
} from './facility-rules';

const {
  APPENDIX_2_GROUP_1: first,
  APPENDIX_2_GROUP_2: second,
  APPENDIX_3: third,
} = FacilityAppendix;

describe('facility rules', () => {
  it('allows distinct appendices with either group but rejects duplicates and conflicting groups', () => {
    expect(isValidAppendixList([])).toBe(true);
    expect(isValidAppendixList([first, third])).toBe(true);
    expect(isValidAppendixList([second, third])).toBe(true);
    expect(isValidAppendixList([third, first, third])).toBe(false);
    expect(isValidAppendixList([second, third, first])).toBe(false);
  });

  it('keeps approval on create only for appendix 3', () => {
    const status = FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED;
    expect(approvalStatusOnCreate([first, third], status)).toBe(status);
    expect(approvalStatusOnCreate([first], status)).toBeNull();
  });

  it.each([
    [0, 0, 0, true],
    [1, 0, 0, true],
    [2, 0, 0, false],
    [1, 1, 0, false],
    [1, 0, 1, false],
  ] as const)(
    'checks deletion with %i histories, %i penalties and %i inspections',
    (histories, penalties, inspections, allowed) => {
      expect(canDeleteFacility(histories, penalties, inspections)).toBe(
        allowed,
      );
    },
  );
});
