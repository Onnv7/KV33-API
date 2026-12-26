import { Role } from '../../../shared/domain/enums';
import { deletePenaltyFailure, savePenaltyFailure } from './penalty-rules';

const officer = { id: 'officer', role: Role.INSPECTION_OFFICER };
const admin = { id: 'admin', role: Role.ADMIN };
const today = '2026-12-26';
const yesterday = '2026-12-25';
const open = { today, isOpen: true };
const closed = { today, isOpen: false };
const state = {
  accountId: officer.id,
  reportedDay: yesterday,
  penaltyDay: null,
};
const withPenalty = { ...state, penaltyDay: yesterday };

it('allows adding a penalty to an older report', () => {
  expect(savePenaltyFailure(officer, state, open)).toBeNull();
  expect(savePenaltyFailure(officer, state, closed)).toBe('locked');
});

it('checks access before reporting and window restrictions', () => {
  expect(savePenaltyFailure({ ...officer, id: 'other' }, state, open)).toBe(
    'forbidden',
  );
  expect(
    savePenaltyFailure({ ...officer, role: Role.LEADER }, state, open),
  ).toBe('forbidden');
  expect(savePenaltyFailure(admin, { ...state, reportedDay: null }, open)).toBe(
    'not-reported',
  );
});

it('locks a prior penalty for the officer and allows the admin to change it', () => {
  expect(savePenaltyFailure(officer, withPenalty, open)).toBe('locked');
  expect(deletePenaltyFailure(officer, withPenalty, open)).toBe('locked');
  expect(savePenaltyFailure(admin, withPenalty, closed)).toBeNull();
  expect(deletePenaltyFailure(admin, withPenalty, closed)).toBeNull();
  expect(
    deletePenaltyFailure(officer, { ...state, penaltyDay: today }, open),
  ).toBeNull();
  expect(deletePenaltyFailure(admin, state, closed)).toBe('not-found');
});
