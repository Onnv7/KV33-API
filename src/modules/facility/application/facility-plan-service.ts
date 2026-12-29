import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { FacilityError } from '../domain/facility-error';
import {
  FacilityPlanError,
  maxPlanImages,
  planCaption,
  validatePlanImage,
  validatePlanOrder,
  type PlanImageKind,
  type PlanMime,
} from '../domain/facility-plan';
import { facilityForUpdate, type FacilityUser } from './facility-access';
import type { FacilityStore } from './facility-port';

export type FacilityPlanItem = {
  id: string;
  caption: string | null;
  position: number;
  size: number;
  createdAt: Date;
  uploadedByName: string | null;
};

type NewPlan = Omit<FacilityPlanItem, 'createdAt' | 'uploadedByName'> & {
  facilityId: string;
  uploadedById: string;
  mime: PlanMime;
  thumbSize: number;
};

export interface FacilityPlanSession extends Pick<
  FacilityStore,
  'get' | 'findForUpdate'
> {
  list(facilityId: string): Promise<FacilityPlanItem[]>;
  add(image: NewPlan): Promise<FacilityPlanItem>;
  setCaption(id: string, caption: string | null): Promise<FacilityPlanItem>;
  setOrder(ids: string[]): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface FacilityPlanStore {
  withFacility<T>(
    facilityId: string,
    write: boolean,
    run: (session: FacilityPlanSession) => Promise<T>,
  ): Promise<T>;
  usage(): Promise<{ count: number; bytes: number }>;
}

export interface FacilityPlanStorage {
  save(
    facilityId: string,
    id: string,
    image: Buffer,
    thumb: Buffer,
  ): Promise<void>;
  remove(facilityId: string, id: string): Promise<void>;
  open(
    facilityId: string,
    id: string,
    kind: PlanImageKind,
  ): Promise<{ stream: Readable; mime: PlanMime; size: number }>;
  removeFacility(facilityId: string): Promise<void>;
}

function findImage(images: FacilityPlanItem[], id: string) {
  const image = images.find((item) => item.id === id);
  if (!image)
    throw new FacilityPlanError(
      'not-found',
      'Không tìm thấy ảnh sơ đồ mặt bằng.',
    );
  return image;
}

export class FacilityPlanService {
  constructor(
    private readonly store: FacilityPlanStore,
    private readonly storage: FacilityPlanStorage,
  ) {}

  private view<T>(
    facilityId: string,
    batchId: string,
    run: (session: FacilityPlanSession) => Promise<T>,
  ) {
    return this.store.withFacility(facilityId, false, async (session) => {
      if (!(await session.get(facilityId, batchId)))
        throw new FacilityError('facility-not-found');
      return run(session);
    });
  }

  private update<T>(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    run: (session: FacilityPlanSession) => Promise<T>,
  ) {
    return this.store.withFacility(facilityId, true, async (session) => {
      await facilityForUpdate(session, user, facilityId, batchId);
      return run(session);
    });
  }

  list(facilityId: string, batchId: string) {
    return this.view(facilityId, batchId, (session) =>
      session.list(facilityId),
    );
  }

  async upload(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    input: { image?: Buffer; thumb?: Buffer; caption?: unknown },
  ) {
    const id = randomUUID();
    let saved = false;
    try {
      return await this.update(user, facilityId, batchId, async (session) => {
        const images = await session.list(facilityId);
        if (images.length >= maxPlanImages)
          throw new FacilityPlanError(
            'limit',
            'Mỗi cơ sở chỉ được lưu tối đa 10 ảnh sơ đồ mặt bằng.',
          );
        const { image, thumb } = input;
        const mime = validatePlanImage(image, 'image');
        validatePlanImage(thumb, 'thumb');
        const caption = planCaption(
          input.caption === undefined ? null : input.caption,
        );
        await this.storage.save(facilityId, id, image, thumb);
        saved = true;
        return session.add({
          id,
          facilityId,
          caption,
          mime,
          uploadedById: user.id,
          position: (images.at(-1)?.position ?? -1) + 1,
          size: image.length,
          thumbSize: thumb.length,
        });
      });
    } catch (error) {
      if (saved) await this.storage.remove(facilityId, id);
      throw error;
    }
  }

  caption(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    id: string,
    caption: unknown,
  ) {
    return this.update(user, facilityId, batchId, async (session) => {
      findImage(await session.list(facilityId), id);
      return session.setCaption(id, planCaption(caption));
    });
  }

  reorder(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    ids: unknown,
  ) {
    return this.update(user, facilityId, batchId, async (session) => {
      validatePlanOrder(
        ids,
        (await session.list(facilityId)).map(({ id }) => id),
      );
      await session.setOrder(ids);
      return session.list(facilityId);
    });
  }

  async remove(
    user: FacilityUser,
    facilityId: string,
    batchId: string,
    id: string,
  ) {
    await this.update(user, facilityId, batchId, async (session) => {
      findImage(await session.list(facilityId), id);
      await session.remove(id);
    });
    await this.storage.remove(facilityId, id);
  }

  open(facilityId: string, batchId: string, id: string, kind: PlanImageKind) {
    return this.view(facilityId, batchId, async (session) => {
      findImage(await session.list(facilityId), id);
      return this.storage.open(facilityId, id, kind);
    });
  }

  usage() {
    return this.store.usage();
  }
}
