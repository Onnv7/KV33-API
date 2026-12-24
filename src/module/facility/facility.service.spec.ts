import { FacilityService } from './facility.service';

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
      { findOne, save } as never,
      {} as never,
      {} as never,
      { findOne: () => Promise.resolve({ id: 'i1' }) } as never,
      {} as never,
      { find: () => Promise.resolve([{ id: 'a1' }]) } as never,
      {} as never,
    );
    await service.updateFacility('f1', { batchId: 'batch-1' }, {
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
