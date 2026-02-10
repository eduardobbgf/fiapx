/* eslint-disable @typescript-eslint/restrict-template-expressions */
/* eslint-disable @typescript-eslint/await-thenable */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { ProcessingTask } from '../../domain/entities/processing-task.entity';
import { ProcessingTaskRepository } from '../../infrastructure/database/processing-task.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { FFmpegService } from '../../infrastructure/ffmpeg/ffmpeg.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { EmailService } from '../../infrastructure/email/email.service';
import * as fs from 'fs';
import * as path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
import archiver from 'archiver';

export interface VideoUploadedEvent {
  videoId: string;
  userId: string;
  userEmail: string;
  s3Key: string;
  fileName: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
}

export class InvalidVideoFileException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidVideoFileException';
  }
}

@Injectable()
export class ProcessVideoUseCase {
  private readonly logger = new Logger(ProcessVideoUseCase.name);
  private readonly tempDir = './temp/processing';

  constructor(
    private readonly taskRepository: ProcessingTaskRepository,
    private readonly storageService: StorageService,
    private readonly ffmpegService: FFmpegService,
    private readonly messagingService: MessagingService,
    private readonly emailService: EmailService,
  ) {
    // Criar pasta temporária se não existir
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }
  }

  async execute(event: VideoUploadedEvent): Promise<void> {
    const taskId = uuid();
    let videoPath = '';
    let framesDir = '';
    let zipPath = '';

    try {
      // 1. Criar tarefa de processamento com userEmail
      const task = ProcessingTask.create(
        taskId,
        event.videoId,
        event.userId,
        event.userEmail,
        event.s3Key,
        event.fileName,
      );

      await this.taskRepository.save(task);
      this.logger.log(`📋 Tarefa criada: ${taskId}`);

      // 2. Enviar email PENDING
      await this.emailService.sendVideoStatusEmail({
        userEmail: task.userEmail,
        videoName: event.originalFileName,
        status: 'PENDING',
      });
      this.logger.log(`📧 Email PENDING enviado para: ${task.userEmail}`);

      // 3. Marcar como processando
      task.markAsProcessing();
      await this.taskRepository.save(task);
      this.logger.log(`⏳ Processando vídeo: ${event.fileName}`);

      // 4. Enviar email PROCESSING
      await this.emailService.sendVideoStatusEmail({
        userEmail: task.userEmail,
        videoName: event.originalFileName,
        status: 'PROCESSING',
      });
      this.logger.log(`📧 Email PROCESSING enviado para: ${task.userEmail}`);

      // 5. Baixar vídeo do S3
      const videoBuffer = await this.storageService.downloadFile(event.s3Key);
      videoPath = path.join(this.tempDir, `${taskId}-video.mp4`);
      fs.writeFileSync(videoPath, videoBuffer);
      this.logger.log(`✅ Vídeo baixado: ${videoPath}`);

      // 6. Extrair frames com FFmpeg
      framesDir = path.join(this.tempDir, `${taskId}-frames`);
      fs.mkdirSync(framesDir, { recursive: true });

      const framesCount = await this.ffmpegService.extractFrames(
        videoPath,
        framesDir,
      );
      this.logger.log(`📸 ${framesCount} frames extraídos`);

      // 7. Criar ZIP com os frames
      zipPath = path.join(this.tempDir, `${taskId}-frames.zip`);
      await this.createZip(framesDir, zipPath);
      this.logger.log(`📦 ZIP criado: ${zipPath}`);

      // 8. Upload do ZIP para S3
      const zipBuffer = fs.readFileSync(zipPath);
      const zipS3Key = await this.storageService.uploadFile(
        zipBuffer,
        `${taskId}-frames.zip`,
        'application/zip',
      );
      this.logger.log(`☁️  ZIP enviado para S3: ${zipS3Key}`);

      // // 9. Gerar URL de download
      // const downloadUrl = await this.storageService.getDownloadUrl(zipS3Key);
      // this.logger.log(`🔗 URL de download gerada: ${downloadUrl}`);

      // 10. Atualizar tarefa como concluída
      task.markAsCompleted(framesCount, zipS3Key);
      await this.taskRepository.save(task);
      this.logger.log(`✅ Tarefa concluída: ${taskId}`);

      // 11. Enviar email COMPLETED com link de download
      await this.emailService.sendVideoStatusEmail({
        userEmail: task.userEmail,
        videoName: event.originalFileName,
        status: 'COMPLETED',
        downloadUrl: undefined,
      });
      this.logger.log(`📧 Email COMPLETED enviado para: ${task.userEmail}`);

      // 12. Publicar evento de conclusão
      await this.messagingService.publishVideoProcessedEvent({
        videoId: event.videoId,
        userId: event.userId,
        userEmail: task.userEmail,
        framesCount: framesCount,
        zipKey: zipS3Key,
        status: 'COMPLETED',
      });

      // 13. Limpar arquivos temporários
      this.cleanupTempFiles(videoPath, framesDir, zipPath);
      this.logger.log(`🧹 Arquivos temporários removidos`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`❌ Erro ao processar vídeo: ${errorMessage}`);

      try {
        // Buscar tarefa para obter userEmail
        const task = await this.taskRepository.findById(taskId);

        if (task) {
          // Enviar email FAILED
          await this.emailService.sendVideoStatusEmail({
            userEmail: task.userEmail,
            videoName: event.originalFileName,
            status: 'FAILED',
            errorMessage: errorMessage,
          });
          this.logger.log(`📧 Email FAILED enviado para: ${task.userEmail}`);

          // Atualizar tarefa como falha
          task.markAsFailed(errorMessage);
          await this.taskRepository.save(task);
        }

        // Publicar evento de erro
        await this.messagingService.publishVideoProcessedEvent({
          videoId: event.videoId,
          userId: event.userId,
          userEmail: event.userEmail,
          framesCount: 0,
          zipKey: undefined,
          status: 'FAILED',
          errorMessage: errorMessage,
        });
      } catch (publishError) {
        const publishErrorMessage =
          publishError instanceof Error
            ? publishError.message
            : String(publishError);
        this.logger.error(
          `❌ Erro ao publicar evento de falha: ${publishErrorMessage}`,
        );
      }

      // Limpar arquivos temporários mesmo em caso de erro
      this.cleanupTempFiles(videoPath, framesDir, zipPath);
    }
  }

  private async createZip(sourceDir: string, zipPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        resolve();
      });

      output.on('error', (err: Error) => {
        reject(err);
      });

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      archive.on('error', (err: Error) => {
        reject(err);
      });

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      archive.pipe(output);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      archive.directory(sourceDir, false);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      void archive.finalize();
    });
  }

  private cleanupTempFiles(...paths: string[]): void {
    paths.forEach((filePath) => {
      try {
        if (filePath && fs.existsSync(filePath)) {
          if (fs.lstatSync(filePath).isDirectory()) {
            fs.rmSync(filePath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(filePath);
          }
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        this.logger.warn(`Aviso ao limpar ${filePath}: ${errorMessage}`);
      }
    });
  }
}
