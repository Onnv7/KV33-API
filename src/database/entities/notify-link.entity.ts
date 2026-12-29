import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('notify_link')
@Unique(['channel', 'accountId'])
@Unique(['channel', 'chatId'])
export class NotifyLinkEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  channel: 'zalo';

  @Column({ type: 'uuid' })
  accountId: string;

  @ManyToOne(() => AccountEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account: AccountEntity;

  @Column({
    type: 'varchar',
    length: 191,
    charset: 'utf8mb4',
    collation: 'utf8mb4_bin',
  })
  chatId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  displayName: string | null;

  @CreateDateColumn()
  linkedAt: Date;
}
