import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import {
  nodeTypes,
  type NodeType,
  type RunStatus,
} from '../../modules/automation/domain/automation';

@Entity('automation_run')
@Unique(['type', 'day'])
export class AutomationRunEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: nodeTypes })
  type: NodeType;

  @Column({ type: 'date' })
  day: string;

  @Column({
    type: 'enum',
    enum: ['running', 'ok', 'error', 'skipped'],
  })
  status: RunStatus;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  error: string | null;

  @Column({ name: 'started_at', type: 'datetime', precision: 3 })
  startedAt: Date;

  @Column({
    name: 'finished_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  finishedAt: Date | null;
}
