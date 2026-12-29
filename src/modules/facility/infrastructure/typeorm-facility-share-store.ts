import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Or, type Repository } from 'typeorm';
import { FacilityShareLinkEntity } from '../../../database/entities/facility-share-link.entity';
import { fullName } from '../../../shared/domain/last-update';
import { TableColumnService } from '../../table-column/application/table-column-service';
import type {
  FacilityShareRecord,
  FacilityShareStore,
  NewFacilityShare,
} from '../application/facility-share-service';
import { TypeOrmFacilityStore } from './typeorm-facility-store';

const relations = { batch: true, createdBy: { profile: true } } as const;

function record({
  batch,
  createdBy,
  ...link
}: FacilityShareLinkEntity): FacilityShareRecord {
  return {
    ...link,
    batchName: batch.name,
    createdByName: fullName(createdBy),
  };
}

function activeAt(now: Date) {
  return { revokedAt: IsNull(), expiresAt: Or(IsNull(), MoreThan(now)) };
}

@Injectable()
export class TypeOrmFacilityShareStore implements FacilityShareStore {
  constructor(
    @InjectRepository(FacilityShareLinkEntity)
    private readonly shares: Repository<FacilityShareLinkEntity>,
    private readonly facilities: TypeOrmFacilityStore,
    private readonly tableColumns: TableColumnService,
  ) {}

  async get(facilityId: string, batchId: string) {
    const facility = await this.facilities.get(facilityId, batchId);
    return facility?.isDeleted ? null : facility;
  }

  findForUpdate(facilityId: string, batchId: string) {
    return this.facilities.findForUpdate(facilityId, batchId);
  }

  async add(link: NewFacilityShare) {
    const { id } = await this.shares.save(link);
    return record(
      await this.shares.findOneOrFail({ where: { id }, relations }),
    );
  }

  async listActive(facilityId: string, batchId: string, now: Date) {
    const links = await this.shares.find({
      where: { facilityId, batchId, ...activeAt(now) },
      relations,
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return links.map(record);
  }

  async findById(id: string) {
    const link = await this.shares.findOne({ where: { id }, relations });
    return link ? record(link) : null;
  }

  async findByToken(token: string) {
    const link = await this.shares.findOne({ where: { token }, relations });
    return link ? record(link) : null;
  }

  async revoke(id: string, now: Date) {
    await this.shares.update({ id, revokedAt: IsNull() }, { revokedAt: now });
  }

  async recordView(id: string, now: Date) {
    const result = await this.shares
      .createQueryBuilder()
      .update()
      .set({
        viewCount: () => 'view_count + 1',
        lastViewedAt: () =>
          'GREATEST(COALESCE(last_viewed_at, :viewedAt), :viewedAt)',
      })
      .where({ id, ...activeAt(now) })
      .setParameter('viewedAt', now)
      .execute();
    return result.affected === 1;
  }

  columns() {
    return this.tableColumns.list('facility');
  }
}
