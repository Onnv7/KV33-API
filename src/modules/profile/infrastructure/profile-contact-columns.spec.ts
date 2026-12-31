import { profileContactColumns } from './profile-contact-columns';

it.each([
  ['  Đại úy  ', 'Đại úy'],
  ['   ', null],
  ['', null],
  [null, null],
  [undefined, undefined],
])('normalizes the rank %j', (rank, expected) => {
  expect(profileContactColumns({ rank }).rank).toBe(expected);
});
