import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { Video } from '../../domain/entities/video.entity';
import { VideoRepository } from '../../infrastructure/database/video.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { VideoDto } from '../dtos/video.dto';

export class InvalidVideoFileException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidVideoFileException';
  }
}

@Injectable()
export class UploadVideoUseCase {
  private readonly MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB
  private readonly ALLOWED_MIME_TYPES = [
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/x-msvideo',
  ];

  constructor(
    private readonly videoRepository: VideoRepository,
    private readonly storageService: StorageService,
    private readonly messagingService: MessagingService,
  ) {}

  async execute(
    userId: string,
    userEmail: string,
    file: Express.Multer.File,
  ): Promise<VideoDto> {
    this.validateFile(file);

    const videoId = uuid();
    const fileName = `${videoId}-${Date.now()}.mp4`;

    try {
      // 1. Upload para S3
      const s3Key = await this.storageService.uploadFile(
        file.buffer,
        fileName,
        file.mimetype,
      );

      // 2. Criar entidade Video com userEmail
      const video = Video.create(
        videoId,
        userId,
        userEmail,
        fileName,
        file.originalname,
        file.size,
        file.mimetype,
        s3Key,
      );

      // 3. Salvar no banco de dados
      const savedVideo = await this.videoRepository.save(video);

      // 4. Publicar evento para fila de processamento
      await this.messagingService.publishVideoUploadedEvent({
        videoId: savedVideo.id,
        userId: savedVideo.userId,
        userEmail: savedVideo.userEmail,
        s3Key: savedVideo.s3Key,
        fileName: savedVideo.fileName,
        originalFileName: savedVideo.originalFileName,
        fileSize: savedVideo.fileSize,
        mimeType: savedVideo.mimeType,
      });

      return this.toVideoDto(savedVideo);
    } catch (error) {
      // Limpar arquivo do S3 em caso de erro
      try {
        await this.storageService.deleteFile(fileName);
      } catch (deleteError) {
        console.error('Erro ao deletar arquivo do S3:', deleteError);
      }

      throw error;
    }
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new InvalidVideoFileException('Nenhum arquivo foi enviado');
    }

    if (file.size > this.MAX_FILE_SIZE) {
      throw new InvalidVideoFileException(
        `Arquivo muito grande. Tamanho máximo: 500MB`,
      );
    }

    if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new InvalidVideoFileException(
        `Tipo de arquivo não suportado. Formatos aceitos: ${this.ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }
  }

  private toVideoDto(video: Video): VideoDto {
    return {
      id: video.id,
      fileName: video.fileName,
      originalFileName: video.originalFileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      status: video.status,
      createdAt: video.createdAt,
      updatedAt: video.updatedAt,
    };
  }
}
