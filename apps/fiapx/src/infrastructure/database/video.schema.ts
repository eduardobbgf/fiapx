import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('videos')
@Index(['userId'])
@Index(['userEmail'])
@Index(['status'])
export class VideoSchema {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @Column('varchar', { length: 255 })
  userEmail: string;

  @Column('varchar', { length: 255 })
  fileName: string;

  @Column('varchar', { length: 255 })
  originalFileName: string;

  @Column('bigint')
  fileSize: number;

  @Column('varchar', { length: 50 })
  mimeType: string;

  @Column('text')
  s3Key: string;

  @Column('varchar', { length: 20, default: 'PENDING' })
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

  @Column('text', { nullable: true })
  processedZipKey?: string;

  @Column('text', { nullable: true })
  errorMessage?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
