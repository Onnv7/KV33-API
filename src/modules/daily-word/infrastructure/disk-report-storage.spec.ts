import { mkdir, mkdtemp, rm, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { dayInVietnam } from '../domain/calendar';
import { DiskReportStorage } from './disk-report-storage';

let directory: string;
let reports: DiskReportStorage;

beforeEach(async () => {
  const root = join(process.cwd(), 'storage', 'daily-word');
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(join(root, 'test-'));
  reports = new DiskReportStorage(directory);
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

it('keeps a report downloadable by a signed link across Vietnam midnight', async () => {
  const storage = new DiskReportStorage(directory);
  const file = Buffer.from('report');
  const { id } = await storage.save('2026-12-28', '{dd}.{MM}', file, true);
  const created = new Date('2026-12-28T16:45:00Z');
  await utimes(join(directory, id), created, created);

  await storage.cleanup('2026-12-29');
  expect(await storage.list('2026-12-29')).toEqual([]);
  const download = await storage.stream(id);
  expect(await buffer(download.file)).toEqual(file);

  await storage.cleanup('2026-12-30');
  await expect(storage.stream(id)).rejects.toMatchObject({
    reason: 'not-found',
  });
});

it('replaces a report even after renaming it, and lists reports created today regardless of report date', async () => {
  const file = Buffer.from('report');
  const first = await reports.save('2026-12-26', '{dd}.{MM}', file, true);
  expect(first).toMatchObject({
    id: '2026-12-26__26.12.docx',
    automatic: true,
  });
  expect(await reports.latestAutomatic('2026-12-26')).toEqual({
    id: first.id,
    reportDate: '2026-12-26',
  });
  expect(await reports.latestAutomatic('2026-12-27')).toBeNull();
  expect(await reports.list(dayInVietnam(new Date(first.createdAt)))).toEqual([
    first,
  ]);
  const replaced = await reports.save(
    '2026-12-26',
    '{dd}.{MM}',
    Buffer.from('replacement'),
    false,
  );
  expect(replaced).toMatchObject({ id: first.id, automatic: false });
  expect(await reports.latestAutomatic('2026-12-26')).toBeNull();
  expect(await reports.read(first.id)).toMatchObject({
    file: Buffer.from('replacement'),
  });
  const latest = await reports.save(
    '2026-12-26',
    '{yyyy}-{MM}-{dd}',
    file,
    false,
  );
  expect(await reports.list(dayInVietnam(new Date(latest.createdAt)))).toEqual([
    latest,
  ]);
  expect(await reports.read(latest.id)).toEqual({
    file,
    fileName: '2026-12-26.docx',
  });
  await expect(reports.read(first.id)).rejects.toMatchObject({
    reason: 'not-found',
  });
  await reports.remove(latest.id);
  expect(await reports.list(dayInVietnam(new Date(latest.createdAt)))).toEqual(
    [],
  );
});

it('keeps reports for two days in Vietnam using creation time, with the midnight boundary inclusive', async () => {
  const file = Buffer.from('report');
  const old = await reports.save('2026-12-28', '{dd}.{MM}', file, false);
  const recent = await reports.save('2026-12-27', '{dd}.{MM}', file, true);
  const beforeMidnight = new Date('2026-12-27T16:59:59Z');
  const midnight = new Date('2026-12-27T17:00:00Z');
  await utimes(join(directory, old.id), beforeMidnight, beforeMidnight);
  await utimes(join(directory, recent.id), midnight, midnight);
  await reports.cleanup('2026-12-29');
  await expect(reports.read(old.id)).rejects.toMatchObject({
    reason: 'not-found',
  });
  expect(await reports.read(recent.id)).toMatchObject({ file });
});
