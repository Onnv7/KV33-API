import { Column, Entity, PrimaryColumn } from 'typeorm';
import {
  defaultOutputName,
  type DailyWordConfig,
} from '../../modules/daily-word/domain/daily-word';

@Entity('daily_word_template')
export class DailyWordTemplateEntity {
  @PrimaryColumn({ type: 'tinyint' })
  id: number;

  @Column({ type: 'longblob' })
  file: Buffer;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName: string;

  @Column({ name: 'uploaded_at', type: 'datetime', precision: 3 })
  uploadedAt: Date;

  @Column({ name: 'previous_file', type: 'longblob', nullable: true })
  previousFile: Buffer | null;

  @Column({
    name: 'previous_file_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  previousFileName: string | null;

  @Column({
    name: 'previous_uploaded_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  previousUploadedAt: Date | null;

  @Column({ type: 'json' })
  config: DailyWordConfig;

  @Column({ name: 'auto_time', type: 'varchar', length: 5, nullable: true })
  autoTime: string | null;

  @Column({ type: 'boolean', default: false })
  red: boolean;

  @Column({ name: 'drop_zero_lines', type: 'boolean', default: true })
  dropZeroLines: boolean;

  @Column({
    name: 'output_name',
    type: 'varchar',
    length: 255,
    default: defaultOutputName,
  })
  outputName: string;

  @Column({ name: 'last_auto_run', type: 'date', nullable: true })
  lastAutoRun: string | null;
}
