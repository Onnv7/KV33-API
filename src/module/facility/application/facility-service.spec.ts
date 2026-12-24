import { TypeOrmFacilityStore } from '../infrastructure/typeorm-facility-store';
import { FacilityService } from './facility-service';

describe('FacilityService.updateFacility', () => {
  it('updates the stored command center and scale instead of replacing them', async () => {
    const stored = {
      id: 'f1',
      commandCenter: { id: 'cc1', code: '7925006271043', isDbDeclared: false },
      facilityScale: { id: 's1', numberOfFloors: 1, totalArea: 10, volume: 30 },
      managementHistoryList: [{ batch: { id: 'batch-1' } }],
    };
    // Like TypeORM, return only the relations that were asked for.
    const findOne = jest.fn(
      ({ relations }: { relations: Record<string, unknown> }) =>
        Promise.resolve({
          id: stored.id,
          ...Object.fromEntries(
            Object.entries(stored).filter(([key]) => relations[key]),
          ),
        }),
    );
    const save = jest.fn().mockResolvedValue({});
    const service = new FacilityService(
      new TypeOrmFacilityStore(
        { findOne, save } as never,
        {} as never,
        { findOne: () => Promise.resolve({ id: 'i1' }) } as never,
        {} as never,
        { find: () => Promise.resolve([{ id: 'a1' }]) } as never,
        {} as never,
      ),
    );
    await service.updateFacility('f1', 'batch-1', {
      commandCenter: { code: '7925006271043', isDbDeclared: true },
      facilityAppendixList: [],
      numberOfFloors: 2,
      totalArea: 20,
      volume: 60,
    } as never);

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        commandCenter: { id: 'cc1', code: '7925006271043', isDbDeclared: true },
        facilityScale: {
          id: 's1',
          numberOfFloors: 2,
          totalArea: 20,
          volume: 60,
        },
      }),
    );
  });
});

describe('FacilityService.deleteFacilityList', () => {
  it('saves each deletion before checking the next facility and stops on failure', async () => {
    const findForDeletion = jest
      .fn()
      .mockResolvedValueOnce({ id: 'a', managementHistoryList: [] })
      .mockResolvedValueOnce({ id: 'b', managementHistoryList: [{}, {}] });
    const softDelete = jest.fn();
    const service = new FacilityService({
      findForDeletion,
      softDelete,
    } as never);
    await expect(
      service.deleteFacilityList(['a', 'b', 'c']),
    ).rejects.toMatchObject({ reason: 'cannot-delete' });
    expect(findForDeletion.mock.calls).toEqual([['a'], ['b']]);
    expect(softDelete.mock.calls).toEqual([
      [{ id: 'a', managementHistoryList: [] }],
    ]);
    expect(softDelete.mock.invocationCallOrder[0]).toBeLessThan(
      findForDeletion.mock.invocationCallOrder[1],
    );
  });
});
