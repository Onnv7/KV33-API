import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  nodeTypes,
  type NodeType,
  type RecipientConfig,
  type Timing,
} from '../../modules/automation/domain/automation';
import { AccountEntity } from './account.entity';
import { AutomationChainEntity } from './automation-chain.entity';

@Entity('automation_node')
export class AutomationNodeEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'enum', enum: nodeTypes, unique: true })
  type: NodeType;

  @Column({ name: 'chain_id', type: 'varchar', length: 36, nullable: true })
  chainId: string | null;

  @ManyToOne(() => AutomationChainEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'chain_id' })
  chain: AutomationChainEntity | null;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: 'run_on_failure', default: false })
  runOnFailure: boolean;

  @Column({ name: 'timing_changed_at', type: 'datetime', precision: 3 })
  timingChangedAt: Date;

  @Column({ type: 'json' })
  timing: Timing;

  @Column({ type: 'json' })
  config: RecipientConfig | Record<string, never>;

  @Column({ type: 'double', default: 0 })
  x: number;

  @Column({ type: 'double', default: 0 })
  y: number;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by' })
  updatedBy: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
