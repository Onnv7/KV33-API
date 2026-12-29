import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { modes, type ReceiveMode } from '../../modules/notify/domain/notify';

@Entity('notify_channel')
export class NotifyChannelEntity {
  @PrimaryColumn({ type: 'varchar', length: 16 })
  id: 'zalo';

  @Column({ type: 'varchar', length: 1024, nullable: true })
  token: string | null;

  @Column({ default: false })
  enabled: boolean;

  @Column({ type: 'enum', enum: modes, default: 'polling' })
  mode: ReceiveMode;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  webhookBaseUrl: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  webhookSecret: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  botName: string | null;

  @Column({ type: 'bigint', nullable: true })
  pollOffset: string | null;

  @Column({ type: 'datetime', precision: 3, nullable: true })
  lastPollAt: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  lastError: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
