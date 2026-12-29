import type { ReportFile } from '../domain/daily-word';

type Listener = (report: ReportFile) => Promise<void>;

export class AutomaticReportEvents {
  private readonly listeners = new Set<Listener>();

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async publish(report: ReportFile) {
    await Promise.all([...this.listeners].map((listener) => listener(report)));
  }
}
