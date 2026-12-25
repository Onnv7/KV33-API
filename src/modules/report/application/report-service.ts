import { Role } from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  defaultWindow,
  isValidWindow,
  windowState,
  type WindowTimes,
} from '../domain/report-window';
import type { ReportClock } from '../domain/report-rules';
import {
  ReportError,
  type ReportFields,
  type ReportStore,
} from './report-port';

export class ReportService {
  constructor(
    private readonly store: ReportStore,
    private readonly vietnamDay: (at: Date) => string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async save(actor: Actor, inspectionId: string, fields: ReportFields) {
    const hasInsurance = fields.insuranceRequired && fields.hasInsurance;
    await this.store.save(
      actor,
      inspectionId,
      { ...fields, hasInsurance },
      await this.clock(),
    );
  }

  async setPostponed(actor: Actor, inspectionId: string, postponed: boolean) {
    const clock = await this.clock();
    await this.store.setPostponed(actor, inspectionId, postponed, clock);
  }

  async remove(actor: Actor, inspectionId: string, withPenalty: boolean) {
    const clock = await this.clock();
    await this.store.remove(actor, inspectionId, withPenalty, clock);
  }

  async window() {
    return windowState(await this.windowSettings(), this.now());
  }

  async setWindow(actor: Actor, times: WindowTimes) {
    if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
    if (!isValidWindow(times)) throw new ReportError('invalid');
    await this.store.saveWindow(actor.id, {
      openTime: times.openTime,
      lockTime: times.lockTime,
      manualOpen: null,
      manualAt: null,
    });
    return this.window();
  }

  async setManual(actor: Actor, isOpen: boolean) {
    if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
    await this.store.saveWindow(actor.id, {
      ...(await this.windowSettings()),
      manualOpen: isOpen,
      manualAt: this.now(),
    });
    return this.window();
  }

  private async windowSettings() {
    return (await this.store.findWindow()) ?? defaultWindow;
  }

  private async clock(): Promise<ReportClock> {
    const { isOpen } = await this.window();
    return { today: this.vietnamDay(this.now()), isOpen };
  }
}
