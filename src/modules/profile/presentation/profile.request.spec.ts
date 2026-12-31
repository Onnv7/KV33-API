import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateProfileDto } from './profile.request';

const errorsFor = (body: object) =>
  validateSync(plainToInstance(UpdateProfileDto, body)).map(
    (error) => error.property,
  );

it('lets other fields change without a rank but never clears the rank', () => {
  expect(errorsFor({ email: 'a@b.vn' })).toEqual([]);
  expect(errorsFor({ rank: 'Đại úy' })).toEqual([]);
  expect(errorsFor({ rank: '' })).toEqual(['rank']);
  expect(errorsFor({ rank: null })).toEqual(['rank']);
});
