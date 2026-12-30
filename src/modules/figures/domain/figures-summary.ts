import type { CustomValues } from '../../table-column/domain/table-column';

export type FiguresColumn = { id: string; label: string };
export type FiguresSummaryRow = {
  day: string;
  officerId: string | null;
  officerName: string | null;
  customValues: CustomValues | null;
};

export function summarizeFigures(
  columns: FiguresColumn[],
  rows: FiguresSummaryRow[],
  generatedCells = 0,
) {
  const zeroes = () => Object.fromEntries(columns.map(({ id }) => [id, 0]));
  const totals = zeroes();
  const byOfficer = new Map<
    string | null,
    {
      officerId: string | null;
      officerName: string;
      values: Record<string, number>;
    }
  >();
  const byDay = new Map<
    string,
    { day: string; values: Record<string, number> }
  >();

  for (const { day, officerId, officerName, customValues } of rows) {
    const officer = byOfficer.get(officerId) ?? {
      officerId,
      officerName: officerName ?? 'Không rõ',
      values: zeroes(),
    };
    const daily = byDay.get(day) ?? { day, values: zeroes() };
    byOfficer.set(officerId, officer);
    byDay.set(day, daily);
    for (const { id } of columns) {
      const value = customValues?.[id];
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      totals[id] += value;
      officer.values[id] += value;
      daily.values[id] += value;
    }
  }

  return {
    columns,
    generatedCells,
    totals,
    byOfficer: [...byOfficer.values()],
    byDay: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
  };
}
