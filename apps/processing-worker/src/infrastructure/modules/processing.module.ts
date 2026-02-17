import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProcessingTaskSchema } from '../database/processing-task.schema';
import { ProcessingTaskRepository } from '../database/processing-task.repository';
import { StorageService } from '../storage/storage.service';
import { FFmpegService } from '../ffmpeg/ffmpeg.service';
import { MessagingService } from '../messaging/messaging.service';
import { ProcessVideoUseCase } from '../../application/use-cases/process-video.use-case';
import { EmailService } from '../email/email.service';

@Module({
  imports: [TypeOrmModule.forFeature([ProcessingTaskSchema])],
  providers: [
    ProcessingTaskRepository,
    StorageService,
    FFmpegService,
    MessagingService,
    EmailService,
    ProcessVideoUseCase,
  ],
  exports: [StorageService, MessagingService, ProcessVideoUseCase],
})
export class ProcessingModule {}
