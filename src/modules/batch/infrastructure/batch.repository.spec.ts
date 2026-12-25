import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { BatchRepository } from './batch.repository';

describe('BatchRepository.findOpenBatchOrFail', () => {
  it('reports a missing batch when none is open', async () => {
    const repository = new BatchRepository({
      createEntityManager: () => ({}),
    } as never);
    jest.spyOn(repository, 'findOpenBatch').mockResolvedValue(null);

    await expect(repository.findOpenBatchOrFail()).rejects.toMatchObject({
      errorData: ErrorResponseData.BATCH_NOT_FOUND,
    });
  });
});
