import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBatchDto, UpdateBatchDto } from './batch.request';

describe('batch note validation', () => {
  it.each([CreateBatchDto, UpdateBatchDto])(
    'trims notes and converts empty notes to null',
    async (Dto) => {
      const dto = plainToInstance(Dto, { note: '  ghi chú  ', status: 'OPEN' });
      expect(dto.note).toBe('ghi chú');
      expect(await validate(dto)).toHaveLength(0);
      expect(plainToInstance(Dto, { note: '  ' }).note).toBeNull();
      expect(plainToInstance(Dto, { note: null }).note).toBeNull();
    },
  );

  it.each([CreateBatchDto, UpdateBatchDto])(
    'rejects non-string and overlong notes',
    async (Dto) => {
      for (const note of [42, 'x'.repeat(501)]) {
        expect(
          (await validate(plainToInstance(Dto, { note, status: 'OPEN' })))
            .length,
        ).toBeGreaterThan(0);
      }
    },
  );
});
