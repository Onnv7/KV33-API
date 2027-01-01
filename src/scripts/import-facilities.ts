import 'reflect-metadata';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DataSource, type DataSourceOptions } from 'typeorm';
import * as XLSX from 'xlsx';
import TypeOrmConfig from '../config/typeorm.config';
import { AccountEntity } from '../database/entities/account.entity';
import { BatchEntity } from '../database/entities/batch.entity';
import { CommandCenterEntity } from '../database/entities/command-center.entity';
import { FacilityEntity } from '../database/entities/facility.entity';
import { IndustryEntity } from '../database/entities/industry.entity';
import { WardEntity } from '../database/entities/ward.entity';
import { FacilitySubscriber } from '../database/subscribers/facility.subscriber';
import { AccountRepository } from '../modules/account/infrastructure/account.repository';
import { BatchRepository } from '../modules/batch/infrastructure/batch.repository';
import {
  FacilityService,
  updateFailureMessage,
} from '../modules/facility/application/facility-service';
import {
  type CurrentFacility,
  facilityImportSheet,
  type ImportCell,
  parseFacilityImport,
  planFacilityUpdates,
  summarizeImportErrors,
} from '../modules/facility/domain/facility-import';
import { facilityFields } from '../modules/facility/infrastructure/apply-builtin-fields';
import { FacilityRepository } from '../modules/facility/infrastructure/facility.repository';
import { TypeOrmFacilityStore } from '../modules/facility/infrastructure/typeorm-facility-store';
import { IndustryRepository } from '../modules/industry/infrastructure/industry.repository';
import { customColumn } from '../modules/table-column/infrastructure/apply-custom-values';
import { columnRows } from '../modules/table-column/infrastructure/table-column-lock';
import { AuthContextProvider } from '../shared/auth-context/auth-context.provider';
import { AccountStatus, BatchStatus, Role } from '../shared/domain/enums';

const usage =
  'Cách dùng: <tệp.xlsx> [--batch "<tên đợt>"] [--update] [--dry-run] [--all-errors]';

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      batch: { type: 'string' },
      update: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      'all-errors': { type: 'boolean' },
    },
  });
  if (positionals.length !== 1) throw new Error(usage);
  return {
    path: positionals[0],
    batchName: values.batch,
    update: Boolean(values.update || process.env.npm_config_update === 'true'),
    dryRun: Boolean(
      values['dry-run'] || process.env.npm_config_dry_run === 'true',
    ),
    allErrors: Boolean(values['all-errors']),
  };
}

function readSheet(path: string) {
  const sheet = XLSX.readFile(path).Sheets[facilityImportSheet];
  if (!sheet)
    throw new Error(`Tệp không có trang tính "${facilityImportSheet}".`);
  return XLSX.utils.sheet_to_json<ImportCell[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
  });
}

async function connect() {
  await ConfigModule.forRoot({
    envFilePath: [`.env.${process.env.NODE_ENV}`, '.env'],
  });
  return new DataSource({
    ...(TypeOrmConfig.getOrmConfig(new ConfigService()) as DataSourceOptions),
    entities: [
      join(
        __dirname,
        '..',
        'database',
        'entities',
        `*.entity${extname(__filename)}`,
      ),
    ],
  }).initialize();
}

async function findBatch(dataSource: DataSource, name?: string) {
  const batches = await dataSource.getRepository(BatchEntity).findBy({
    status: BatchStatus.OPEN,
    ...(name && { name }),
  });
  if (batches.length === 1) return batches[0];
  if (name) throw new Error(`Không tìm thấy đợt đang mở tên "${name}".`);
  throw new Error(
    batches.length
      ? `Có ${batches.length} đợt đang mở (${batches.map((batch) => batch.name).join(', ')}), hãy chọn bằng --batch.`
      : 'Không có đợt nào đang mở.',
  );
}

async function findAdmin(dataSource: DataSource) {
  const admin = await dataSource.getRepository(AccountEntity).findOne({
    where: { status: AccountStatus.ACTIVE, role: { name: Role.ADMIN } },
    order: { createdAt: 'ASC' },
  });
  if (!admin)
    throw new Error('Không tìm thấy tài khoản quản trị đang hoạt động.');
  return { id: admin.id, username: admin.username, role: Role.ADMIN };
}

async function loadCatalogs(dataSource: DataSource) {
  const officers = await dataSource.getRepository(AccountEntity).find({
    where: {
      status: AccountStatus.ACTIVE,
      role: { name: Role.INSPECTION_OFFICER },
    },
  });
  const industries = await dataSource.getRepository(IndustryEntity).find({
    where: { isDeleted: false },
    relations: { field: true },
  });
  const wards = await dataSource
    .getRepository(WardEntity)
    .findBy({ isActive: true });
  const builtinFields = await dataSource.transaction(facilityFields);
  const columns = await columnRows(dataSource.manager, 'facility')
    .andWhere('column.builtinKey IS NULL')
    .getMany();
  const facilities = await dataSource.getRepository(FacilityEntity).find({
    select: {
      id: true,
      pc07RecordCode: true,
      customValues: true,
      isDeleted: true,
    },
  });
  const commandCenters = await dataSource
    .getRepository(CommandCenterEntity)
    .find({ select: { id: true, code: true } });
  return {
    officers,
    industries: industries.map((industry) => ({
      id: industry.id,
      name: industry.name,
      field: industry.field?.name ?? '',
    })),
    wards: wards.map((ward) => ward.name),
    builtinFields,
    columns: columns.map(customColumn),
    existingPc07Codes: facilities.flatMap(
      (facility) => facility.pc07RecordCode ?? [],
    ),
    existingCommandCenterCodes: commandCenters.flatMap(
      (commandCenter) => commandCenter.code ?? [],
    ),
    existingCustomValues: facilities.flatMap((facility) =>
      !facility.isDeleted && facility.customValues
        ? [facility.customValues]
        : [],
    ),
  };
}

async function loadCurrentFacilities(
  dataSource: DataSource,
): Promise<CurrentFacility[]> {
  const facilities = await dataSource.getRepository(FacilityEntity).find({
    where: { isDeleted: false },
    relations: {
      commandCenter: true,
      industry: true,
      managementHistoryList: { batch: true, account: true },
    },
    relationLoadStrategy: 'query',
  });
  return facilities.map((facility) => ({
    id: facility.id,
    name: facility.name,
    pc07RecordCode: facility.pc07RecordCode,
    commandCenterCode: facility.commandCenter?.code ?? null,
    streetName: facility.streetName,
    neighborhood: facility.neighborhood,
    ward: facility.ward,
    industryId: facility.industry?.id ?? null,
    customValues: facility.customValues,
    histories: facility.managementHistoryList.map((history) => ({
      batchId: history.batch?.id,
      accountId: history.account?.id ?? null,
      username: history.account?.username ?? null,
      createdAt: history.createdAt,
    })),
  }));
}

function facilityService(
  dataSource: DataSource,
  admin: Awaited<ReturnType<typeof findAdmin>>,
) {
  const accounts = new AccountRepository(dataSource);
  const batches = new BatchRepository(dataSource);
  const authContext = new AuthContextProvider();
  authContext.setAuthContext({ user: admin });
  dataSource.subscribers.push(new FacilitySubscriber(accounts, authContext));
  return new FacilityService(
    new TypeOrmFacilityStore(
      new FacilityRepository(dataSource, batches),
      accounts,
      new IndustryRepository(dataSource),
      batches,
      undefined,
    ),
  );
}

function printPlan(
  createCount: number,
  { updates, unchanged, keptBlanks }: ReturnType<typeof planFacilityUpdates>,
) {
  console.log(`Tạo mới: ${createCount}`);
  console.log(`Cập nhật: ${updates.length}`);
  const counts = new Map<string, number>();
  for (const { fields } of updates)
    for (const { label } of fields)
      counts.set(label, (counts.get(label) ?? 0) + 1);
  for (const [label, count] of counts) console.log(`- ${label}: ${count}`);
  console.log(`Không đổi: ${unchanged}`);
  if (keptBlanks.size) {
    console.log('Ô trống trong tệp, giữ nguyên giá trị hiện tại:');
    for (const [label, count] of keptBlanks)
      console.log(`- ${label}: ${count}`);
  }
}

async function saveUpdates(
  service: FacilityService,
  admin: Awaited<ReturnType<typeof findAdmin>>,
  batchId: string,
  updates: ReturnType<typeof planFacilityUpdates>['updates'],
) {
  const failures: string[] = [];
  for (const { row, facilityId, changes } of updates) {
    try {
      const { failed } = await service.batchUpdateFacilities(admin, batchId, [
        { facilityId, changes },
      ]);
      for (const { message } of failed)
        failures.push(`Dòng ${row}: ${message}`);
    } catch (error) {
      failures.push(`Dòng ${row}: ${failureMessage(error)}`);
    }
  }
  console.log(
    `Đã cập nhật ${updates.length - failures.length} cơ sở, lỗi ${failures.length} cơ sở.`,
  );
  for (const failure of failures) console.error(failure);
  if (failures.length) process.exitCode = 1;
}

async function run(
  dataSource: DataSource,
  options: ReturnType<typeof readArguments>,
) {
  const rows = readSheet(options.path);
  const admin = await findAdmin(dataSource);
  const batch = await findBatch(dataSource, options.batchName);
  const catalogs = await loadCatalogs(dataSource);
  const parsed = parseFacilityImport(rows, {
    ...catalogs,
    ...(options.update && {
      currentFacilities: await loadCurrentFacilities(dataSource),
    }),
  });
  const plan = planFacilityUpdates(parsed.matches, catalogs.columns, batch.id);
  const { items } = parsed;
  const errors = [...parsed.errors, ...plan.errors].sort(
    (a, b) => a.row - b.row,
  );
  console.log(`Cơ sở dữ liệu: ${String(dataSource.options.database)}`);
  console.log(`Đợt: ${batch.name}`);
  if (options.update) printPlan(items.length, plan);

  if (errors.length) {
    const failedRows = new Set(errors.map((error) => error.row)).size;
    console.error(
      `Có ${errors.length} lỗi trên ${failedRows} dòng, chưa ghi dữ liệu nào:`,
    );
    for (const line of summarizeImportErrors(
      errors,
      options.allErrors ? errors.length : 10,
    ))
      console.error(line);
    process.exitCode = 1;
    return;
  }

  const service = options.dryRun
    ? undefined
    : facilityService(dataSource, admin);
  if (service && items.length)
    await service.createFacilityList(admin, {
      batchId: batch.id,
      facilityList: items,
    });

  console.log(
    options.dryRun
      ? `Kiểm tra đạt: ${items.length + parsed.matches.length} cơ sở hợp lệ, chưa ghi dữ liệu (dry run).`
      : `Đã tạo ${items.length} cơ sở.`,
  );
  if (service && options.update)
    await saveUpdates(service, admin, batch.id, plan.updates);
  const usernames = new Map(
    catalogs.officers.map((officer) => [officer.id, officer.username]),
  );
  const counts = new Map<string, number>();
  for (const { accountId } of items)
    counts.set(accountId, (counts.get(accountId) ?? 0) + 1);
  for (const [accountId, count] of counts)
    console.log(`- ${usernames.get(accountId)}: ${count}`);
}

async function main() {
  const options = readArguments();
  const dataSource = await connect();
  try {
    await run(dataSource, options);
  } finally {
    await dataSource.destroy();
  }
}

function failureMessage(error: unknown) {
  try {
    return updateFailureMessage(error);
  } catch {
    return error instanceof Error ? error.message : JSON.stringify(error);
  }
}

main().catch((error: unknown) => {
  console.error(failureMessage(error));
  process.exitCode = 1;
});
