import { Role } from '../../../shared/domain/enums';
import type { InspectionService } from '../../inspection/application/inspection-service';
import type {
  Actor,
  ScheduleScope,
} from '../application/inspection-docs-ports';

const wideRoles: (Role | null)[] = [Role.ADMIN, Role.LEADER, Role.DEPUTY];

export class InspectionScheduleScope implements ScheduleScope {
  constructor(private readonly inspections: InspectionService) {}

  async visibleCount(actor: Actor, ids: string[]) {
    if (!ids.length) return 0;
    const { totalItems } = await this.inspections.list(actor, {
      ids,
      page: 1,
      pageSize: 1,
      ...(wideRoles.includes(actor.role) ? {} : { accountId: actor.id }),
    });
    return totalItems;
  }
}
