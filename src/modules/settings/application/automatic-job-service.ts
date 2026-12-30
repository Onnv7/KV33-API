import { assembleJobs, type JobSnapshot } from '../domain/automatic-jobs';

export interface JobSources {
  dailyWord(): Promise<JobSnapshot['dailyWord']>;
  reportWindow(): Promise<JobSnapshot['reportWindow']>;
  notify(): Promise<JobSnapshot['notify']>;
  figuresReminder(): Promise<JobSnapshot['figuresReminder']>;
}

export class AutomaticJobService {
  constructor(private readonly sources: JobSources) {}

  async list() {
    const [dailyWord, reportWindow, notify, figuresReminder] =
      await Promise.all([
        this.sources.dailyWord(),
        this.sources.reportWindow(),
        this.sources.notify(),
        this.sources.figuresReminder(),
      ]);
    return assembleJobs({
      dailyWord,
      reportWindow,
      notify,
      figuresReminder,
    });
  }
}
