import { randomUUID } from 'node:crypto';
import {
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import type { ReportStorage } from '../application/daily-word-ports';
import { dayInVietnam, isExpired } from '../domain/calendar';
import { DailyWordError } from '../domain/daily-word';
import { makeReportId, reportDateOf } from '../domain/report-file-name';

function missing(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
}

export class DiskReportStorage implements ReportStorage {
  private pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly directory: string) {}

  private serial<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.pending.then(async () => {
      await mkdir(this.directory, { recursive: true });
      return operation();
    });
    this.pending = result.catch(() => undefined);
    return result;
  }

  private async files() {
    const entries = await readdir(this.directory, { withFileTypes: true });
    return entries.flatMap((entry) => {
      if (!entry.isFile()) return [];
      try {
        return [{ id: entry.name, reportDate: reportDateOf(entry.name) }];
      } catch {
        return [];
      }
    });
  }

  private path(id: string) {
    return join(this.directory, id);
  }

  private async info(id: string, reportDate: string) {
    try {
      const stats = await stat(this.path(id));
      if (!stats.isFile()) return null;
      return { id, reportDate, stats };
    } catch (error) {
      if (missing(error)) return null;
      throw error;
    }
  }

  private async metadata(id: string, modified: number) {
    try {
      const raw: unknown = JSON.parse(
        await readFile(this.path(id + '.json'), 'utf8'),
      );
      if (
        raw &&
        typeof raw === 'object' &&
        'automatic' in raw &&
        'modified' in raw &&
        raw.modified === modified
      )
        return raw.automatic === true;
      return false;
    } catch (error) {
      if (missing(error) || error instanceof SyntaxError) return false;
      throw error;
    }
  }

  private async delete(id: string) {
    await rm(this.path(id));
    await rm(this.path(id + '.json'), { force: true });
  }

  save(date: string, outputName: string, file: Buffer, automatic: boolean) {
    const entry = makeReportId(outputName, date);
    return this.serial(async () => {
      const old = (await this.files()).filter(
        ({ reportDate, id }) => reportDate === date && id !== entry.id,
      );
      const temporary = this.path('.daily-word-' + randomUUID());
      const metadata = temporary + '.json';
      try {
        await writeFile(temporary, file, { flag: 'wx' });
        const { mtime, mtimeMs, size } = await stat(temporary);
        await writeFile(
          metadata,
          JSON.stringify({ automatic, modified: mtimeMs }),
          { flag: 'wx' },
        );
        await rename(temporary, this.path(entry.id));
        await rename(metadata, this.path(entry.id + '.json'));
        for (const { id } of old) await this.delete(id);
        return { ...entry, createdAt: mtime.toISOString(), size, automatic };
      } finally {
        await Promise.all([
          rm(temporary, { force: true }),
          rm(metadata, { force: true }),
        ]);
      }
    });
  }

  list(today: string) {
    return this.listMatching(
      ({ modifiedAt }) => dayInVietnam(modifiedAt) === today,
    );
  }

  async latestAutomatic(day: string) {
    const reports = await this.listMatching(
      ({ reportDate }) => reportDate === day,
    );
    const latest = reports.find(({ automatic }) => automatic);
    return latest ? { id: latest.id, reportDate: latest.reportDate } : null;
  }

  private listMatching(
    matches: (file: { reportDate: string; modifiedAt: Date }) => boolean,
  ) {
    return this.serial(async () => {
      const reports = await Promise.all(
        (await this.files()).map(async ({ id, reportDate }) => {
          const info = await this.info(id, reportDate);
          if (!info || !matches({ reportDate, modifiedAt: info.stats.mtime }))
            return null;
          return {
            id,
            reportDate,
            fileName: id.slice(12),
            createdAt: info.stats.mtime.toISOString(),
            size: info.stats.size,
            automatic: await this.metadata(id, info.stats.mtimeMs),
          };
        }),
      );
      return reports
        .filter((report) => report !== null)
        .sort(
          (left, right) =>
            right.createdAt.localeCompare(left.createdAt) ||
            right.id.localeCompare(left.id),
        );
    });
  }

  read(id: string) {
    reportDateOf(id);
    return this.serial(async () => {
      try {
        if (!(await stat(this.path(id))).isFile()) {
          throw new DailyWordError(
            'Không tìm thấy tệp báo cáo Word.',
            'not-found',
          );
        }
        return { file: await readFile(this.path(id)), fileName: id.slice(12) };
      } catch (error) {
        if (missing(error))
          throw new DailyWordError(
            'Không tìm thấy tệp báo cáo Word.',
            'not-found',
          );
        throw error;
      }
    });
  }

  stream(id: string) {
    const reportDate = reportDateOf(id);
    return this.serial(async () => {
      const info = await this.info(id, reportDate);
      if (!info)
        throw new DailyWordError(
          'Không tìm thấy tệp báo cáo Word.',
          'not-found',
        );
      try {
        const handle = await open(this.path(id), 'r');
        return { file: handle.createReadStream(), fileName: id.slice(12) };
      } catch (error) {
        if (missing(error))
          throw new DailyWordError(
            'Không tìm thấy tệp báo cáo Word.',
            'not-found',
          );
        throw error;
      }
    });
  }

  remove(id: string) {
    reportDateOf(id);
    return this.serial(async () => {
      try {
        await this.delete(id);
      } catch (error) {
        if (missing(error))
          throw new DailyWordError(
            'Không tìm thấy tệp báo cáo Word.',
            'not-found',
          );
        throw error;
      }
    });
  }

  cleanup(today: string) {
    const cutoff = new Date(Date.parse(today) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    return this.serial(async () => {
      for (const { id, reportDate } of await this.files()) {
        const info = await this.info(id, reportDate);
        if (info && isExpired(info.stats.mtime, cutoff)) await this.delete(id);
      }
    });
  }
}
