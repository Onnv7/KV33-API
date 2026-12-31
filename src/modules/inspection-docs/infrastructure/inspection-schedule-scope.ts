import type { InspectionService } from '../../inspection/application/inspection-service';
import type {
  Actor,
  ScheduleScope,
} from '../application/inspection-docs-ports';

export class InspectionScheduleScope implements ScheduleScope {
  constructor(private readonly inspections: InspectionService) {}

  async ownedCount(actor: Actor, officerId: string, ids: string[]) {
    if (!ids.length) return 0;
    const { totalItems } = await this.inspections.list(actor, {
      ids,
      page: 1,
      pageSize: 1,
      accountId: officerId,
    });
    return totalItems;
  }
}
