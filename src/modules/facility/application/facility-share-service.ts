import { randomBytes } from 'node:crypto';
import { Role } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';
import { FacilityError } from '../domain/facility-error';
import type { PlanImageKind } from '../domain/facility-plan';
import {
  FacilityShareError,
  isShareToken,
  shareExpiry,
  shareLinkState,
} from '../domain/facility-share';
import { facilityShareFields } from '../domain/facility-share-fields';
import {
  facilityForUpdate,
  facilityForView,
  type FacilityUser,
} from './facility-access';
import type { FacilityPlanService } from './facility-plan-service';
import type { FacilityStore } from './facility-port';

export type NewFacilityShare = {
  token: string;
  facilityId: string;
  batchId: string;
  createdById: string;
  createdAt: Date;
  expiresAt: Date | null;
};

export type FacilityShareRecord = NewFacilityShare & {
  id: string;
  batchName: string;
  createdByName: string | null;
  revokedAt: Date | null;
  viewCount: number;
  lastViewedAt: Date | null;
};

export interface FacilityShareStore extends Pick<
  FacilityStore,
  'get' | 'findForUpdate'
> {
  add(link: NewFacilityShare): Promise<FacilityShareRecord>;
  listActive(
    facilityId: string,
    batchId: string,
    now: Date,
  ): Promise<FacilityShareRecord[]>;
  findById(id: string): Promise<FacilityShareRecord | null>;
  findByToken(token: string): Promise<FacilityShareRecord | null>;
  revoke(id: string, now: Date): Promise<void>;
  recordView(id: string, now: Date): Promise<boolean>;
  columns(): Promise<TableColumn[]>;
}

function shareLink({
  id,
  token,
  createdAt,
  expiresAt,
  createdByName,
  viewCount,
  lastViewedAt,
}: FacilityShareRecord) {
  return {
    id,
    token,
    createdAt,
    expiresAt,
    createdByName,
    viewCount,
    lastViewedAt,
  };
}

export class FacilityShareService {
  constructor(
    private readonly store: FacilityShareStore,
    private readonly plans: Pick<FacilityPlanService, 'list' | 'open'>,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async create(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    durationMinutes: unknown,
  ) {
    await facilityForView(this.store, facilityId, batchId);
    const createdAt = this.clock();
    const expiresAt = shareExpiry(durationMinutes, createdAt);
    const link = await this.store.add({
      token: randomBytes(32).toString('base64url'),
      facilityId,
      batchId,
      createdById: user.id,
      createdAt,
      expiresAt,
    });
    return shareLink(link);
  }

  async list(facilityId: string, batchId: string) {
    await facilityForView(this.store, facilityId, batchId);
    const links = await this.store.listActive(
      facilityId,
      batchId,
      this.clock(),
    );
    return links.map(shareLink);
  }

  async revoke(user: FacilityUser, id: string) {
    const link = await this.store.findById(id);
    if (!link) throw new FacilityShareError('not-found');
    if (user.id !== link.createdById && user.role !== Role.ADMIN) {
      await facilityForUpdate(this.store, user, link.facilityId, link.batchId);
    }
    if (!link.revokedAt) await this.store.revoke(id, this.clock());
  }

  async view(token: string) {
    const { link, facility } = await this.activeLink(token);
    const { id, facilityId, batchId, batchName, expiresAt } = link;
    const [columns, plans] = await Promise.all([
      this.store.columns(),
      this.withPlans(() => this.plans.list(facilityId, batchId)),
    ]);
    const fields = facilityShareFields(columns, facility, batchId);
    if (!(await this.store.recordView(id, this.clock()))) {
      await this.activeLink(token);
      throw new FacilityShareError('not-found');
    }
    return {
      facility: { name: facility.name, batchName, fields },
      plans: plans.map(({ id, caption }) => ({ id, caption })),
      expiresAt,
    };
  }

  async open(token: string, imageId: string, kind: PlanImageKind) {
    const { link } = await this.activeLink(token);
    return this.withPlans(() =>
      this.plans.open(link.facilityId, link.batchId, imageId, kind),
    );
  }

  private async activeLink(token: string) {
    if (!isShareToken(token)) throw new FacilityShareError('not-found');
    const link = await this.store.findByToken(token);
    if (!link || link.revokedAt) throw new FacilityShareError('not-found');
    const facility = await this.store.get(link.facilityId, link.batchId);
    if (!facility) throw new FacilityShareError('not-found');
    if (shareLinkState(link, this.clock()) === 'expired') {
      throw new FacilityShareError('expired');
    }
    return { link, facility };
  }

  private async withPlans<T>(run: () => Promise<T>) {
    try {
      return await run();
    } catch (error) {
      if (
        error instanceof FacilityError &&
        error.reason === 'facility-not-found'
      ) {
        throw new FacilityShareError('not-found');
      }
      throw error;
    }
  }
}
