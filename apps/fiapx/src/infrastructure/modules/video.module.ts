/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { VideoSchema } from '../database/video.schema';
import { VideoRepository } from '../database/video.repository';
import { StorageService } from '../storage/storage.service';
import { MessagingService } from '../messaging/messaging.service';
import { UploadVideoUseCase } from '../../application/use-cases/upload-video.use-case';
import { VideoController } from '../http/controllers/video.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([VideoSchema]),
    MulterModule.register({
      storage: require('multer').memoryStorage(),
      limits: {
        fileSize: 500 * 1024 * 1024, // 500MB
      },
    }),
  ],
  controllers: [VideoController],
  providers: [
    VideoRepository,
    StorageService,
    MessagingService,
    UploadVideoUseCase,
  ],
  exports: [StorageService, MessagingService],
})
export class VideoModule {}
