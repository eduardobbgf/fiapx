import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ProcessingTask,
  ProcessingStatus,
} from '../../domain/entities/processing-task.entity';
import { ProcessingTaskSchema } from './processing-task.schema';

@Injectable()
export class ProcessingTaskRepository {
  constructor(
    @InjectRepository(ProcessingTaskSchema)
    private readonly typeormRepository: Repository<ProcessingTaskSchema>,
  ) {}

  async save(task: ProcessingTask): Promise<ProcessingTask> {
    const taskSchema = this.typeormRepository.create({
      id: task.id,
      videoId: task.videoId,
      userId: task.userId,
      userEmail: task.userEmail,
      s3Key: task.s3Key,
      fileName: task.fileName,
      status: task.status,
      framesCount: task.framesCount,
      zipKey: task.zipKey,
      errorMessage: task.errorMessage,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    });

    const savedTaskSchema = await this.typeormRepository.save(taskSchema);
    return this.toDomainEntity(savedTaskSchema);
  }

  async findById(id: string): Promise<ProcessingTask | null> {
    const taskSchema = await this.typeormRepository.findOne({
      where: { id },
    });

    if (!taskSchema) {
      return null;
    }

    return this.toDomainEntity(taskSchema);
  }

  async findByVideoId(videoId: string): Promise<ProcessingTask | null> {
    const taskSchema = await this.typeormRepository.findOne({
      where: { videoId },
    });

    if (!taskSchema) {
      return null;
    }

    return this.toDomainEntity(taskSchema);
  }

  async findByUserId(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ tasks: ProcessingTask[]; total: number }> {
    const [taskSchemas, total] = await this.typeormRepository.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const tasks = taskSchemas.map((schema) => this.toDomainEntity(schema));
    return { tasks, total };
  }

  async findByUserEmail(
    userEmail: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ tasks: ProcessingTask[]; total: number }> {
    const [taskSchemas, total] = await this.typeormRepository.findAndCount({
      where: { userEmail },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const tasks = taskSchemas.map((schema) => this.toDomainEntity(schema));
    return { tasks, total };
  }

  async findByStatus(
    status: ProcessingStatus,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ tasks: ProcessingTask[]; total: number }> {
    const [taskSchemas, total] = await this.typeormRepository.findAndCount({
      where: { status },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const tasks = taskSchemas.map((schema) => this.toDomainEntity(schema));
    return { tasks, total };
  }

  async updateStatus(
    id: string,
    status: ProcessingStatus,
    framesCount?: number,
    zipKey?: string,
    errorMessage?: string,
  ): Promise<void> {
    await this.typeormRepository.update(
      { id },
      {
        status,
        framesCount,
        zipKey,
        errorMessage,
        updatedAt: new Date(),
      },
    );
  }

  async delete(id: string): Promise<void> {
    await this.typeormRepository.delete({ id });
  }

  private toDomainEntity(taskSchema: ProcessingTaskSchema): ProcessingTask {
    return new ProcessingTask(
      taskSchema.id,
      taskSchema.videoId,
      taskSchema.userId,
      taskSchema.userEmail,
      taskSchema.s3Key,
      taskSchema.fileName,
      taskSchema.status as ProcessingStatus,
      taskSchema.createdAt,
      taskSchema.updatedAt,
    );
  }
}
