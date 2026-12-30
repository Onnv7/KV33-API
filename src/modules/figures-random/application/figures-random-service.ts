import { Role } from '../../../shared/domain/enums';
import { dayInVietnam } from '../../daily-word/domain/calendar';
import type { FiguresStore } from '../../figures/application/figures-port';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  enabledRanges,
  fillRow,
  FiguresRandomError,
  validateSettings,
} from '../domain/figures-random';
import type { FiguresRandomStore } from './figures-random-port';

function requireAdmin(actor: Actor) {
  if (actor.role !== Role.ADMIN) {
    throw new FiguresRandomError(
      'forbidden',
      'Bạn không có quyền cấu hình số ngẫu nhiên.',
    );
  }
}

export class FiguresRandomService {
  constructor(
    private readonly store: FiguresRandomStore,
    private readonly figures: FiguresStore,
    private readonly now: () => Date = () => new Date(),
    private readonly random: () => number = Math.random,
  ) {}

  private async view() {
    return { columns: await this.store.columns() };
  }

  async get(actor: Actor) {
    requireAdmin(actor);
    return this.view();
  }

  async update(actor: Actor, input: unknown) {
    requireAdmin(actor);
    const settings = validateSettings(input, await this.store.columns());
    await this.store.save(settings, actor.id);
    return this.view();
  }

  async runNow(actor: Actor) {
    requireAdmin(actor);
    const settings = await this.store.settings();
    const filled = await this.fill(
      dayInVietnam(this.now()),
      settings?.updatedBy ?? actor.id,
    );
    return { filled };
  }

  async runFor(day: string): Promise<number> {
    const settings = await this.store.settings();
    return this.fill(day, settings?.updatedBy ?? null);
  }

  private fill(day: string, actorId: string | null) {
    return this.figures.change(day, async (transaction) => {
      const [columns, officerIds] = await Promise.all([
        this.store.columns(),
        this.store.officerIds(),
      ]);
      const ranges = enabledRanges(columns);
      const previousRows = new Map(
        transaction.rows.map((row) => [row.officerId?.toLowerCase(), row]),
      );
      let filled = 0;
      for (const officerId of officerIds) {
        const previous = previousRows.get(officerId.toLowerCase());
        const { values, generated } = fillRow(
          previous?.customValues ?? null,
          ranges,
          this.random,
        );
        if (!generated.length) continue;
        await transaction.save(previous, officerId, values, actorId, [
          ...new Set([...(previous?.generatedKeys ?? []), ...generated]),
        ]);
        filled += generated.length;
      }
      return filled;
    });
  }
}
