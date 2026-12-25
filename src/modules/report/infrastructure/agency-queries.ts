import { In, type EntityManager } from 'typeorm';
import { CoordinatingAgencyEntity } from '../../../database/entities/coordinating-agency.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { ReportError, type CatalogItem } from '../application/report-port';

export async function replaceAgencies(
  manager: EntityManager,
  inspectionId: string,
  requested: string[],
) {
  const relation = manager
    .createQueryBuilder()
    .relation(InspectionEntity, 'coordinatingAgencies')
    .of(inspectionId);
  const current = await relation.loadMany<CoordinatingAgencyEntity>();
  const currentIds = new Set(current.map(({ id }) => id));
  const added = [...new Set(requested)].filter((id) => !currentIds.has(id));
  const removed = [...currentIds].filter((id) => !requested.includes(id));
  if (added.length > 0) {
    const selectable = await manager.countBy(CoordinatingAgencyEntity, {
      id: In(added),
      isActive: true,
    });
    if (selectable !== added.length) throw new ReportError('invalid');
  }
  if (added.length + removed.length > 0)
    await relation.addAndRemove(added, removed);
}

export async function findReportAgencies(
  manager: EntityManager,
  inspectionIds: string[],
) {
  const agencies = new Map<string, CatalogItem[]>();
  if (inspectionIds.length === 0) return agencies;
  const rows = await manager
    .createQueryBuilder(InspectionEntity, 'i')
    .innerJoin('i.coordinatingAgencies', 'agency')
    .select('i.id', 'inspectionId')
    .addSelect('agency.id', 'id')
    .addSelect('agency.name', 'name')
    .where('i.id IN (:...inspectionIds)', { inspectionIds })
    .orderBy('agency.name', 'ASC')
    .getRawMany<CatalogItem & { inspectionId: string }>();
  for (const { inspectionId, id, name } of rows)
    agencies.set(inspectionId, [
      ...(agencies.get(inspectionId) ?? []),
      { id, name },
    ]);
  return agencies;
}
