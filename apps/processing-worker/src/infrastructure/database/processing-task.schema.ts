import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('processing_tasks')
@Index(['videoId'])
@Index(['userId'])
@Index(['userEmail'])
@Index(['status'])
export class ProcessingTaskSchema {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  videoId: string;

  @Column('uuid')
  userId: string;

  @Column('varchar', { length: 255 })
  userEmail: string;

  @Column('text')
  s3Key: string;

  @Column('varchar', { length: 255 })
  fileName: string;

  @Column('varchar', { length: 20, default: 'PENDING' })
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

  @Column('int', { default: 0 })
  framesCount: number;

  @Column('text', { nullable: true })
  zipKey?: string;

  @Column('text', { nullable: true })
  errorMessage?: string;

  @Column('timestamp', { nullable: true })
  startedAt?: Date;

  @Column('timestamp', { nullable: true })
  completedAt?: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
