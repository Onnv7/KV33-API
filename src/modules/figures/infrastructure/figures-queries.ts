import { Between, type EntityManager } from 'typeorm';
import { DailyFiguresEntity } from '../../../database/entities/daily-figures.entity';
import { fullName, lastUpdateOf } from '../../../shared/domain/last-update';
import { queryOutreachOfficers } from '../../outreach/infrastructure/outreach-queries';
import { findSumColumns } from '../../report/infrastructure/column-facets';
import {
  visibleColumns,
  visibleValues,
} from '../../table-column/infrastructure/column-filters';
import type { FiguresDay, FiguresRange } from '../application/figures-port';

const officerOrder = {
  officer: { profile: { lastName: 'ASC', firstName: 'ASC' } },
  officerId: 'ASC',
  id: 'ASC',
} as const;

function nameOf(row: DailyFiguresEntity) {
  return fullName(row.officer) ?? row.officer?.username ?? null;
}

export async function queryFiguresDay(
  manager: EntityManager,
  day: string,
): Promise<FiguresDay> {
  const [rows, columns, officers] = await Promise.all([
    manager.find(DailyFiguresEntity, {
      where: { day },
      relations: {
        officer: { profile: true, role: true },
        editedBy: { profile: true },
      },
      order: officerOrder,
    }),
    visibleColumns(manager, 'figures'),
    queryOutreachOfficers(manager),
  ]);
  return {
    rows: rows.map((row) => {
      const customValues = visibleValues(row.customValues, columns);
      return {
        id: row.id,
        officerId: row.officerId,
        officerName: nameOf(row),
        officer: row.officer && {
          role: row.officer.role?.name ?? null,
          status: row.officer.status,
        },
        customValues,
        generatedKeys: (row.generatedKeys ?? []).filter(
          (key) => customValues?.[key] !== undefined,
        ),
        lastUpdate: lastUpdateOf(row),
      };
    }),
    officers: officers.map(({ id, fullName }) => ({ id, name: fullName })),
  };
}

export async function queryFiguresSummary(
  manager: EntityManager,
  { from, to }: FiguresRange,
) {
  const [columns, rows] = await Promise.all([
    findSumColumns(manager, 'figures'),
    manager.find(DailyFiguresEntity, {
      where: { day: Between(from, to) },
      relations: { officer: { profile: true } },
      select: {
        id: true,
        day: true,
        officerId: true,
        customValues: true,
        generatedKeys: true,
        officer: {
          id: true,
          username: true,
          profile: { id: true, firstName: true, lastName: true },
        },
      },
      order: officerOrder,
    }),
  ]);
  const sumIds = new Set(columns.map(({ id }) => id));
  return {
    columns: columns.map(({ id, label }) => ({ id, label })),
    generatedCells: rows.reduce(
      (count, { generatedKeys }) =>
        count + (generatedKeys ?? []).filter((key) => sumIds.has(key)).length,
      0,
    ),
    rows: rows.map((row) => ({
      day: row.day,
      officerId: row.officerId,
      officerName: nameOf(row),
      customValues: row.customValues,
    })),
  };
}
