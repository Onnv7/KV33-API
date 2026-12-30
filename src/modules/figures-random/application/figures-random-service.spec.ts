import { Role } from '../../../shared/domain/enums';
import type {
  FiguresDraft,
  FiguresStore,
  FiguresTransaction,
} from '../../figures/application/figures-port';
import type {
  FiguresRandomStore,
  StoredRandomSettings,
} from './figures-random-port';
import { FiguresRandomService } from './figures-random-service';

const admin = { id: 'admin', role: Role.ADMIN };

function setup(settings: Partial<StoredRandomSettings> = {}) {
  const stored: StoredRandomSettings = {
    updatedBy: 'owner',
    ...settings,
  };
  const rows: FiguresDraft[] = [
    {
      id: 'row',
      officerId: 'typed',
      customValues: { visits: 9 },
      generatedKeys: null,
    },
  ];
  const save = jest.fn<Promise<void>, Parameters<FiguresTransaction['save']>>(
    () => Promise.resolve(),
  );
  const store: FiguresRandomStore = {
    settings: () => Promise.resolve(stored),
    columns: () =>
      Promise.resolve(
        ['visits', 'checks'].map((columnId) => ({
          columnId,
          label: columnId,
          group: null,
          type: 'INTEGER' as const,
          ruleMin: null,
          ruleMax: null,
          enabled: true,
          min: 1,
          max: 1,
        })),
      ),
    officerIds: () => Promise.resolve(['typed', 'empty']),
    save: () => Promise.resolve(),
  };
  const change = jest.fn(
    (
      _day: string,
      operation: (transaction: FiguresTransaction) => Promise<number>,
    ) => operation({ rows, save } as unknown as FiguresTransaction),
  );
  const figures = { change } as unknown as FiguresStore;
  const service = new FiguresRandomService(
    store,
    figures,
    () => new Date('2026-12-30T11:00:00.000Z'),
    () => 0,
  );
  return { service, change, save, rows };
}

describe('FiguresRandomService', () => {
  it('fills only empty cells and creates missing rows', async () => {
    const { service, save, rows } = setup();

    await expect(service.runNow(admin)).resolves.toEqual({ filled: 3 });
    expect(save.mock.calls).toEqual([
      [rows[0], 'typed', { visits: 9, checks: 1 }, 'owner', ['checks']],
      [
        undefined,
        'empty',
        { visits: 1, checks: 1 },
        'owner',
        ['visits', 'checks'],
      ],
    ]);
  });

  it('falls back to the calling admin when there is no owner', async () => {
    const { service, save } = setup({ updatedBy: null });

    await service.runNow(admin);

    expect(save.mock.calls[0][3]).toBe('admin');
  });

  it('fills the supplied date using the settings author', async () => {
    const { service, change, save } = setup();

    await expect(service.runFor('2026-12-28')).resolves.toBe(3);
    expect(change.mock.calls.map(([day]) => day)).toEqual(['2026-12-28']);
    expect(save.mock.calls.map(([, , , actorId]) => actorId)).toEqual([
      'owner',
      'owner',
    ]);
  });
});
