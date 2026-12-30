import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { InfoCardKey } from '../../modules/automation/domain/automation';
import { AutomationChainEntity } from './automation-chain.entity';

@Entity('automation_info_card')
export class AutomationInfoCardEntity {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  key: InfoCardKey;

  @Column({ name: 'chain_id', type: 'varchar', length: 36, nullable: true })
  chainId: string | null;

  @ManyToOne(() => AutomationChainEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'chain_id' })
  chain: AutomationChainEntity | null;

  @Column({ type: 'double', default: 0 })
  x: number;

  @Column({ type: 'double', default: 0 })
  y: number;
}
