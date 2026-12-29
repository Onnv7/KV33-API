import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { FacilityPlanImageEntity } from '../../../database/entities/facility-plan-image.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { fullName } from '../../../shared/domain/last-update';
import { FacilityError } from '../domain/facility-error';
import type {
  FacilityPlanItem,
  FacilityPlanSession,
  FacilityPlanStore,
} from '../application/facility-plan-service';
import { TypeOrmFacilityStore } from './typeorm-facility-store';
import { FacilityRepository } from './facility.repository';

function item({
  id,
  caption,
  position,
  size,
  createdAt,
  uploadedBy,
}: FacilityPlanImageEntity): FacilityPlanItem {
  return {
    id,
    caption,
    position,
    size,
    createdAt,
    uploadedByName: fullName(uploadedBy) ?? null,
  };
}

@Injectable()
export class TypeOrmFacilityPlanStore implements FacilityPlanStore {
  constructor(
    private readonly facilityRepository: FacilityRepository,
    private readonly facilities: TypeOrmFacilityStore,
  ) {}

  withFacility<T>(
    facilityId: string,
    write: boolean,
    run: (session: FacilityPlanSession) => Promise<T>,
  ) {
    const manager = this.facilityRepository.manager;
    if (!write) return run(this.session(manager));
    return manager.transaction(async (manager) => {
      const facilities = manager.getRepository(FacilityEntity);
      const facility = await facilities.findOne({
        select: { id: true },
        where: { id: facilityId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!facility) throw new FacilityError('facility-not-found');
      return run(this.session(manager));
    });
  }

  private session(manager: EntityManager): FacilityPlanSession {
    const plans = manager.getRepository(FacilityPlanImageEntity);
    const facilities = manager.getRepository(FacilityEntity);
    const getImage = async (id: string) =>
      item(
        await plans.findOneOrFail({
          where: { id },
          relations: { uploadedBy: { profile: true } },
        }),
      );
    return {
      get: (id, batchId) => this.facilities.get(id, batchId, facilities),
      findForUpdate: (id, batchId) =>
        this.facilities.findForUpdate(id, batchId, facilities),
      list: async (facilityId) =>
        (
          await plans.find({
            where: { facilityId },
            relations: { uploadedBy: { profile: true } },
            order: { position: 'ASC', id: 'ASC' },
          })
        ).map(item),
      add: async (image) => {
        await plans.insert(image);
        return getImage(image.id);
      },
      setCaption: async (id, caption) => {
        await plans.update(id, { caption });
        return getImage(id);
      },
      setOrder: async (ids) => {
        for (const [position, id] of ids.entries()) {
          await plans.update(id, { position });
        }
      },
      remove: async (id) => {
        await plans.delete(id);
      },
    };
  }

  async usage() {
    const usage = await this.facilityRepository.manager
      .getRepository(FacilityPlanImageEntity)
      .createQueryBuilder('image')
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(image.size + image.thumb_size), 0)', 'bytes')
      .getRawOne<{ count: string | number; bytes: string | number }>();
    return {
      count: Number(usage?.count ?? 0),
      bytes: Number(usage?.bytes ?? 0),
    };
  }
}
