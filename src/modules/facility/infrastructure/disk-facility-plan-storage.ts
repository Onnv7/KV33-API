import { mkdir, open, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FacilityPlanStorage } from '../application/facility-plan-service';
import {
  detectPlanMime,
  FacilityPlanError,
  type PlanImageKind,
} from '../domain/facility-plan';

export class DiskFacilityPlanStorage implements FacilityPlanStorage {
  constructor(private readonly directory: string) {}

  private path(facilityId: string, id: string, kind: PlanImageKind) {
    return join(
      this.directory,
      facilityId,
      id + (kind === 'thumb' ? '.thumb.jpg' : '.jpg'),
    );
  }

  async save(facilityId: string, id: string, image: Buffer, thumb: Buffer) {
    const imagePath = this.path(facilityId, id, 'image');
    await mkdir(join(this.directory, facilityId), { recursive: true });
    try {
      await writeFile(imagePath, image, { flag: 'wx' });
      await writeFile(this.path(facilityId, id, 'thumb'), thumb, {
        flag: 'wx',
      });
    } catch (error) {
      await this.remove(facilityId, id);
      throw error;
    }
  }

  async open(facilityId: string, id: string, kind: PlanImageKind) {
    const missing = () =>
      new FacilityPlanError(
        'not-found',
        'Không tìm thấy tệp ảnh sơ đồ mặt bằng.',
      );
    try {
      const handle = await open(this.path(facilityId, id, kind), 'r');
      try {
        const { size } = await handle.stat();
        const header = Buffer.alloc(12);
        const { bytesRead } = await handle.read(header, 0, header.length, 0);
        const mime = detectPlanMime(header.subarray(0, bytesRead));
        if (!mime) throw missing();
        return { stream: handle.createReadStream({ start: 0 }), mime, size };
      } catch (error) {
        await handle.close();
        throw error;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw missing();
      throw error;
    }
  }

  async remove(facilityId: string, id: string) {
    const results = await Promise.allSettled([
      rm(this.path(facilityId, id, 'image'), { force: true }),
      rm(this.path(facilityId, id, 'thumb'), { force: true }),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason;
    }
  }

  removeFacility(facilityId: string) {
    return rm(join(this.directory, facilityId), {
      recursive: true,
      force: true,
    });
  }
}
