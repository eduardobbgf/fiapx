import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Video, VideoStatus } from '../../domain/entities/video.entity';
import { VideoSchema } from './video.schema';

@Injectable()
export class VideoRepository {
  constructor(
    @InjectRepository(VideoSchema)
    private readonly typeormRepository: Repository<VideoSchema>,
  ) {}

  async save(video: Video): Promise<Video> {
    const videoSchema = this.typeormRepository.create({
      id: video.id,
      userId: video.userId,
      userEmail: video.userEmail,
      fileName: video.fileName,
      originalFileName: video.originalFileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      s3Key: video.s3Key,
      status: video.status,
      processedZipKey: video.processedZipKey,
      errorMessage: video.errorMessage,
      createdAt: video.createdAt,
      updatedAt: video.updatedAt,
    });

    const savedVideoSchema = await this.typeormRepository.save(videoSchema);
    return this.toDomainEntity(savedVideoSchema);
  }

  async findById(id: string): Promise<Video | null> {
    const videoSchema = await this.typeormRepository.findOne({
      where: { id },
    });

    if (!videoSchema) {
      return null;
    }

    return this.toDomainEntity(videoSchema);
  }

  async findByUserId(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ videos: Video[]; total: number }> {
    const [videoSchemas, total] = await this.typeormRepository.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const videos = videoSchemas.map((schema) => this.toDomainEntity(schema));
    return { videos, total };
  }

  async findByUserEmail(
    userEmail: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ videos: Video[]; total: number }> {
    const [videoSchemas, total] = await this.typeormRepository.findAndCount({
      where: { userEmail },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const videos = videoSchemas.map((schema) => this.toDomainEntity(schema));
    return { videos, total };
  }

  async updateStatus(
    id: string,
    status: VideoStatus,
    processedZipKey?: string,
    errorMessage?: string,
  ): Promise<void> {
    await this.typeormRepository.update(
      { id },
      {
        status,
        processedZipKey,
        errorMessage,
        updatedAt: new Date(),
      },
    );
  }

  async findByStatus(
    status: VideoStatus,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ videos: Video[]; total: number }> {
    const [videoSchemas, total] = await this.typeormRepository.findAndCount({
      where: { status },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const videos = videoSchemas.map((schema) => this.toDomainEntity(schema));
    return { videos, total };
  }

  async delete(id: string): Promise<void> {
    await this.typeormRepository.delete({ id });
  }

  private toDomainEntity(videoSchema: VideoSchema): Video {
    return new Video(
      videoSchema.id,
      videoSchema.userId,
      videoSchema.userEmail,
      videoSchema.fileName,
      videoSchema.originalFileName,
      videoSchema.fileSize,
      videoSchema.mimeType,
      videoSchema.s3Key,
      videoSchema.status as VideoStatus,
      videoSchema.createdAt,
      videoSchema.updatedAt,
    );
  }
}
