import { adminUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import { validRange } from '../../report/application/report-list';
import type { ReportClock } from '../../report/domain/report-rules';
import { TableColumnError } from '../../table-column/domain/table-column';
import {
  canReadFigures,
  figuresBatchFailure,
  figuresWriteFailure,
  keptGeneratedKeys,
  validFiguresDay,
  validFiguresOfficer,
  type FiguresInput,
} from '../domain/figures-rules';
import { summarizeFigures } from '../domain/figures-summary';
import {
  FiguresError,
  type FiguresDay,
  type FiguresRange,
  type FiguresStore,
} from './figures-port';

function figuresDay(
  actor: Actor,
  day: string,
  clock: ReportClock,
  data: FiguresDay,
) {
  return {
    day,
    canWrite: figuresWriteFailure(actor, day, clock) === null,
    rows: data.rows.map(({ officer, lastUpdate, ...row }) => {
      const canDelete =
        row.officerId !== null &&
        figuresWriteFailure(actor, day, clock, row.officerId) === null;
      return {
        ...row,
        canEdit: canDelete && validFiguresOfficer(officer),
        canDelete,
        ...adminUpdate(actor.role, lastUpdate),
      };
    }),
    officers: data.officers,
  };
}

export class FiguresService {
  constructor(
    private readonly store: FiguresStore,
    private readonly clock: () => Promise<ReportClock>,
  ) {}

  async day(actor: Actor, day: string) {
    if (!canReadFigures(actor)) throw new FiguresError('forbidden');
    const clock = await this.clock();
    if (!validFiguresDay(day, clock.today)) throw new FiguresError('invalid');
    return figuresDay(actor, day, clock, await this.store.day(day));
  }

  async summary(actor: Actor, range: FiguresRange) {
    if (!canReadFigures(actor)) throw new FiguresError('forbidden');
    if (!range.from || !range.to || !validRange(range.from, range.to)) {
      throw new FiguresError('invalid');
    }
    const { columns, rows, generatedCells } = await this.store.summary(range);
    return summarizeFigures(columns, rows, generatedCells);
  }

  async save(actor: Actor, day: string, input: FiguresInput) {
    const clock = await this.clock();
    const failure = figuresBatchFailure(actor, day, clock, input);
    if (failure) throw new FiguresError(failure);

    return this.store.change(day, async (transaction) => {
      const previousRows = new Map(
        transaction.rows.map((row) => [row.officerId?.toLowerCase(), row]),
      );
      for (const { officerId, customValues } of input.rows) {
        const previous = previousRows.get(officerId.toLowerCase());
        const values = await transaction
          .customValues(previous, customValues)
          .catch((error: unknown) => {
            if (error instanceof TableColumnError) {
              throw new TableColumnError(
                error.reason,
                error.label,
                error.conflicts,
                error.detail,
                officerId,
              );
            }
            throw error;
          });
        if (values === null) {
          if (previous) await transaction.remove(previous.id);
          continue;
        }
        const officer = await transaction.officer(officerId);
        if (!officer || !validFiguresOfficer(officer))
          throw new FiguresError('invalid');
        await transaction.save(
          previous,
          officer.id,
          values,
          actor.id,
          keptGeneratedKeys(previous, values),
        );
      }
      for (const officerId of input.removed) {
        const previous = previousRows.get(officerId.toLowerCase());
        if (previous) await transaction.remove(previous.id);
      }
      return figuresDay(actor, day, clock, await transaction.read());
    });
  }
}
