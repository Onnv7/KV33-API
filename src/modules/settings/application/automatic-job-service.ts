import { assembleJobs, type JobSnapshot } from '../domain/automatic-jobs';

export interface JobSources {
  dailyWord(): Promise<JobSnapshot['dailyWord']>;
  reportWindow(): Promise<JobSnapshot['reportWindow']>;
  figuresRandom(): Promise<JobSnapshot['figuresRandom']>;
  notify(): Promise<JobSnapshot['notify']>;
}

export class AutomaticJobService {
  constructor(private readonly sources: JobSources) {}

  async list() {
    const [dailyWord, reportWindow, figuresRandom, notify] = await Promise.all([
      this.sources.dailyWord(),
      this.sources.reportWindow(),
      this.sources.figuresRandom(),
      this.sources.notify(),
    ]);
    return assembleJobs({ dailyWord, reportWindow, figuresRandom, notify });
  }
}
