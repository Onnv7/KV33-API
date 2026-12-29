import { BatchStatus } from '../../../shared/domain/enums';
import { TypeOrmBatchStore } from './typeorm-batch-store';
import { BatchRepository } from './batch.repository';

describe('batch numbering', () => {
  const maximum = jest.fn();
  const save = jest.fn();
  const transactionalRepository = { maximum, save };
  const transaction = jest.fn(
    async (callback: (manager: unknown) => Promise<unknown>) =>
      callback({ getRepository: () => transactionalRepository }),
  );
  const store = new TypeOrmBatchStore({
    manager: { transaction },
  } as unknown as BatchRepository);

  beforeEach(() => {
    jest.clearAllMocks();
    save.mockImplementation((value) => Promise.resolve(value));
  });

  it.each([
    [null, 1],
    [4, 5],
    [9, 10],
  ])(
    'assigns max %s to number %s, including after gaps',
    async (max, number) => {
      maximum.mockResolvedValue(max);
      await store.create({ note: null, status: BatchStatus.OPEN }, [], 'actor');
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ number, name: `Đợt ${number}` }),
      );
    },
  );

  it('retries a duplicate number once in a new transaction', async () => {
    maximum.mockResolvedValueOnce(2).mockResolvedValueOnce(3);
    save
      .mockRejectedValueOnce({
        code: 'ER_DUP_ENTRY',
        message: "Duplicate entry '3' for key 'number'",
      })
      .mockImplementationOnce((value) => Promise.resolve(value));
    await store.create({ note: null, status: BatchStatus.OPEN }, [], 'actor');
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ number: 4 }),
    );
  });
});
