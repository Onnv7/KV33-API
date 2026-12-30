import {
  DailyWordError,
  defaultOutputName,
  generatedNote,
  type Outline,
  type ReportFile,
  type TemplateSettings,
} from '../domain/daily-word';
import {
  automaticReportDay,
  dayInVietnam,
  isReportDate,
} from '../domain/calendar';
import { buildDefaultConfig, emptyTable } from '../domain/default-config';
import { outputFileName } from '../domain/report-file-name';
import { evaluate, type EvaluatedReport } from '../domain/evaluation';
import type {
  DailyWordData,
  ReportStorage,
  StoredTemplate,
  TemplateStore,
  WordDocument,
} from './daily-word-ports';

export const maxTemplateSize = 5 * 1024 * 1024;

export class DailyWordService {
  constructor(
    private readonly templates: TemplateStore,
    private readonly data: DailyWordData,
    private readonly document: WordDocument,
    private readonly reports: ReportStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async defaults() {
    const [file, sources] = await Promise.all([
      this.document.bundledTemplate(),
      this.data.sources(),
    ]);
    return {
      ...file,
      uploadedAt: this.now(),
      config: buildDefaultConfig(sources),
    };
  }

  private async template(): Promise<StoredTemplate> {
    return (
      (await this.templates.find()) ??
      this.templates.seed({
        ...(await this.defaults()),
        autoTime: null,
        red: true,
        dropZeroLines: true,
        outputName: defaultOutputName,
        lastAutoRun: null,
      })
    );
  }

  private async view({ file, uploadedAt, ...template }: StoredTemplate) {
    return {
      ...template,
      uploadedAt: uploadedAt.toISOString(),
      ...(await this.document.markers(file)),
    };
  }

  async getTemplate() {
    return this.view(await this.template());
  }

  async updateTemplate(settings: TemplateSettings) {
    await this.template();
    return this.view(await this.templates.change(() => settings));
  }

  async upload(file: Buffer | undefined, fileName: string | undefined) {
    if (
      !file ||
      !fileName ||
      !/\.docx$/i.test(fileName) ||
      file.length > maxTemplateSize
    ) {
      throw new DailyWordError(
        'Vui lòng tải tệp .docx có dung lượng tối đa 5 MB.',
      );
    }
    if (!fileName.trim() || fileName.length > 255)
      throw new DailyWordError('Tên tệp mẫu không hợp lệ.');
    const { keys, tables } = await this.document.markers(file);
    await this.template();
    return this.view(
      await this.templates.change(({ config }) => ({
        file,
        fileName,
        uploadedAt: this.now(),
        config: {
          placeholders: Object.fromEntries(
            keys.map((key) => [
              key,
              Object.hasOwn(config.placeholders, key)
                ? config.placeholders[key]
                : { kind: 'text', text: '' },
            ]),
          ),
          tables: Object.fromEntries(
            tables.map((key) => [
              key,
              Object.hasOwn(config.tables, key)
                ? config.tables[key]
                : emptyTable(),
            ]),
          ),
        },
      })),
    );
  }

  async reset() {
    await this.template();
    const defaults = await this.defaults();
    return this.view(await this.templates.change(() => defaults));
  }

  async templateFile() {
    const { file, fileName } = await this.template();
    return { file, fileName };
  }

  async sources() {
    return { sources: await this.data.sources() };
  }

  private reportDate(date: string | undefined) {
    if (date === undefined) return dayInVietnam(this.now());
    if (typeof date !== 'string' || !isReportDate(date)) {
      throw new DailyWordError(
        'Ngày báo cáo không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD.',
      );
    }
    return date;
  }

  private async render(template: StoredTemplate, date: string) {
    const { sources, rows, generatedCells } = await this.data.load({
      from: date,
      to: date,
    });
    return this.document.render(
      template.file,
      evaluate(template.config, sources, rows, date),
      template,
      generatedNote(generatedCells),
    );
  }

  async preview(input: string | undefined) {
    const date = this.reportDate(input);
    const template = await this.template();
    const { file, warnings } = await this.render(template, date);
    return {
      file,
      warnings,
      fileName: outputFileName(template.outputName, date),
    };
  }

  async outline(settings: TemplateSettings, input?: string): Promise<Outline> {
    const date = this.reportDate(input);
    const { file } =
      (await this.templates.find()) ?? (await this.document.bundledTemplate());
    const { sources, rows } = await this.data.load({ from: date, to: date });
    let report: EvaluatedReport;
    let error: string | null = null;
    try {
      report = evaluate(settings.config, sources, rows, date);
    } catch (failure) {
      if (!(failure instanceof DailyWordError)) throw failure;
      report = { placeholders: new Map(), tables: new Map() };
      error = failure.message;
    }
    return {
      date,
      ...(await this.document.outline(file, report, settings)),
      error,
    };
  }

  private async generate(
    template: StoredTemplate,
    date: string,
    automatic: boolean,
  ) {
    const { file } = await this.render(template, date);
    return this.reports.save(date, template.outputName, file, automatic);
  }

  async create(input: string | undefined) {
    const date = this.reportDate(input);
    return this.generate(await this.template(), date, false);
  }

  list() {
    return this.reports.list(dayInVietnam(this.now()));
  }

  reportFile(id: string) {
    return this.reports.read(id);
  }

  deleteReport(id: string) {
    return this.reports.remove(id);
  }

  cleanup() {
    return this.reports.cleanup(dayInVietnam(this.now()));
  }

  async runAutomatic(): Promise<ReportFile | null> {
    const result: { report: ReportFile | null } = { report: null };
    await this.templates.autoRun(async (template) => {
      const date = automaticReportDay(
        this.now(),
        template.autoTime,
        template.lastAutoRun,
      );
      if (date) result.report = await this.generate(template, date, true);
      return date;
    });
    return result.report;
  }
}
