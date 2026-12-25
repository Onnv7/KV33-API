import { In, type EntityManager } from 'typeorm';
import { CoordinatingAgencyEntity } from '../../../database/entities/coordinating-agency.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { ReportError, type Agency } from '../application/report-port';

export function findActiveAgencies(manager: EntityManager): Promise<Agency[]> {
  return manager.find(CoordinatingAgencyEntity, {
    select: { id: true, name: true },
    where: { isActive: true },
    order: { name: 'ASC' },
  });
}

function isDuplicate(error: unknown) {
  return (
    error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY'
  );
}

async function rejectDuplicates<T>(write: Promise<T>) {
  try {
    return await write;
  } catch (error) {
    if (isDuplicate(error)) throw new ReportError('duplicate-agency');
    throw error;
  }
}

export async function addAgency(manager: EntityManager, name: string) {
  const restored = await manager.update(
    CoordinatingAgencyEntity,
    { name, isActive: false },
    { name, isActive: true },
  );
  if (restored.affected) return;
  await rejectDuplicates(manager.insert(CoordinatingAgencyEntity, { name }));
}

export async function renameAgency(
  manager: EntityManager,
  id: string,
  name: string,
) {
  const agency = await manager.findOneBy(CoordinatingAgencyEntity, {
    id,
    isActive: true,
  });
  if (!agency) throw new ReportError('agency-not-found');
  await rejectDuplicates(
    manager.update(CoordinatingAgencyEntity, { id }, { name }),
  );
}

export async function retireAgency(manager: EntityManager, id: string) {
  const { affected } = await manager.update(
    CoordinatingAgencyEntity,
    { id, isActive: true },
    { isActive: false },
  );
  if (!affected) throw new ReportError('agency-not-found');
}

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
  const agencies = new Map<string, Agency[]>();
  if (inspectionIds.length === 0) return agencies;
  const rows = await manager
    .createQueryBuilder(InspectionEntity, 'i')
    .innerJoin('i.coordinatingAgencies', 'agency')
    .select('i.id', 'inspectionId')
    .addSelect('agency.id', 'id')
    .addSelect('agency.name', 'name')
    .where('i.id IN (:...inspectionIds)', { inspectionIds })
    .orderBy('agency.name', 'ASC')
    .getRawMany<Agency & { inspectionId: string }>();
  for (const { inspectionId, id, name } of rows)
    agencies.set(inspectionId, [
      ...(agencies.get(inspectionId) ?? []),
      { id, name },
    ]);
  return agencies;
}
