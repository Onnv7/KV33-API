import { InspectionRepository } from '../../modules/inspection/infrastructure/inspection.repository';
import { BatchStatus, InspectionType, Role } from '../../shared/domain/enums';
import { ManagementHistoryEntity } from '../entities/management-history.entity';

const INSPECTION_COUNT = 150;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

export async function seedInspectionSchedule(
  inspectionRepository: InspectionRepository,
) {
  const histories = await inspectionRepository.manager.find(
    ManagementHistoryEntity,
    {
      where: {
        batch: { status: BatchStatus.OPEN },
        account: { role: { name: Role.INSPECTION_OFFICER } },
      },
      relations: { account: true, facility: true },
    },
  );
  if (!histories.length) return;

  for (let i = 0; i < INSPECTION_COUNT; i++) {
    const { account, facility } =
      histories[Math.floor(Math.random() * histories.length)];
    const date = randomDateWithinDays(40);
    const isReported = date.getTime() < Date.now() && Math.random() < 0.5;
    await inspectionRepository.save({
      account,
      facility,
      type: InspectionType.PERIODIC,
      reportedAt: isReported ? date : null,
      inspectedOn: isReported ? localDay(date) : null,
      inspectionRescheduleList: [{ date }],
    });
  }
}

function randomDateWithinDays(days: number) {
  return new Date(Date.now() + (Math.random() * 2 - 1) * days * DAY_IN_MS);
}

function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
