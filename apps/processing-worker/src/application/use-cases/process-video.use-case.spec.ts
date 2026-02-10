/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Test, TestingModule } from '@nestjs/testing';
import {
  ProcessVideoUseCase,
  VideoUploadedEvent,
} from './process-video.use-case';
import { ProcessingTaskRepository } from '../../infrastructure/database/processing-task.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { FFmpegService } from '../../infrastructure/ffmpeg/ffmpeg.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { EmailService } from '../../infrastructure/email/email.service';
import { ProcessingTask } from '../../domain/entities/processing-task.entity';
import * as fs from 'fs';

// 1. Mocks de Infraestrutura e Libs
jest.mock('uuid', () => ({
  v4: () => 'task-123',
}));

jest.mock('fs', () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  writeFileSync: jest.fn(),
  readFileSync: jest.fn(),
  createWriteStream: jest.fn(),
  lstatSync: jest.fn(),
  rmSync: jest.fn(),
  unlinkSync: jest.fn(),
}));

jest.mock('archiver', () => {
  const mArchive = {
    pipe: jest.fn(),
    directory: jest.fn(),
    finalize: jest.fn().mockResolvedValue(true),
    on: jest.fn((event, cb) => {
      if (event === 'close' || event === 'end') cb();
      return mArchive;
    }),
  };
  return jest.fn(() => mArchive);
});

jest.mock('../../infrastructure/database/processing-task.repository', () => {
  return {
    ProcessingTaskRepository: jest.fn().mockImplementation(() => ({
      save: jest.fn(),
      findById: jest.fn(),
    })),
  };
});

describe('ProcessVideoUseCase', () => {
  let useCase: ProcessVideoUseCase;
  let taskRepository: ProcessingTaskRepository;
  let storageService: StorageService;
  let ffmpegService: FFmpegService;
  let messagingService: MessagingService;
  let emailService: EmailService;

  const mockTaskRepository = {
    save: jest.fn(),
    findById: jest.fn(),
  };

  const mockStorageService = {
    downloadFile: jest.fn(),
    uploadFile: jest.fn(),
  };

  const mockFFmpegService = {
    extractFrames: jest.fn(),
  };

  const mockMessagingService = {
    publishVideoProcessedEvent: jest.fn(),
  };

  const mockEmailService = {
    sendVideoStatusEmail: jest.fn(),
  };

  const event: VideoUploadedEvent = {
    videoId: 'vid-1',
    userId: 'user-1',
    userEmail: 'test@example.com',
    s3Key: 'path/video.mp4',
    fileName: 'video.mp4',
    originalFileName: 'meu-video.mp4',
    fileSize: 1024,
    mimeType: 'video/mp4',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    (fs.readFileSync as jest.Mock).mockReturnValue(
      Buffer.from('fake-zip-content'),
    );

    // Garanta também que o lstatSync retorne algo para o cleanup não quebrar
    (fs.lstatSync as jest.Mock).mockReturnValue({
      isDirectory: () => false,
    });
    // Mock do FS para o construtor e fluxo
    (fs.existsSync as jest.Mock).mockReturnValue(true);
    (fs.lstatSync as jest.Mock).mockReturnValue({ isDirectory: () => false });
    (fs.createWriteStream as jest.Mock).mockReturnValue({
      on: jest.fn((event, cb) => {
        if (event === 'close') cb();
        return this;
      }),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProcessVideoUseCase,
        { provide: ProcessingTaskRepository, useValue: mockTaskRepository },
        { provide: StorageService, useValue: mockStorageService },
        { provide: FFmpegService, useValue: mockFFmpegService },
        { provide: MessagingService, useValue: mockMessagingService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    useCase = module.get<ProcessVideoUseCase>(ProcessVideoUseCase);
    taskRepository = module.get<ProcessingTaskRepository>(
      ProcessingTaskRepository,
    );
    storageService = module.get<StorageService>(StorageService);
    ffmpegService = module.get<FFmpegService>(FFmpegService);
    messagingService = module.get<MessagingService>(MessagingService);
    emailService = module.get<EmailService>(EmailService);
  });

  describe('execute', () => {
    it('deve processar o vídeo completo e enviar emails de status', async () => {
      // Setup
      mockStorageService.downloadFile.mockResolvedValue(Buffer.from('video'));
      mockFFmpegService.extractFrames.mockResolvedValue(5);
      mockStorageService.uploadFile.mockResolvedValue('s3-zip-path');

      const mockTask = ProcessingTask.create(
        'task-123',
        'vid-1',
        'user-1',
        'test@example.com',
        'key',
        'name',
      );
      mockTaskRepository.save.mockResolvedValue(mockTask);

      await useCase.execute(event);

      // Verificações de Fluxo
      expect(emailService.sendVideoStatusEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'PENDING',
          userEmail: 'test@example.com',
        }),
      );
      expect(emailService.sendVideoStatusEmail).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PROCESSING' }),
      );
      expect(emailService.sendVideoStatusEmail).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETED' }),
      );

      expect(ffmpegService.extractFrames).toHaveBeenCalled();
      expect(storageService.uploadFile).toHaveBeenCalledWith(
        expect.any(Buffer),
        'task-123-frames.zip',
        'application/zip',
      );

      expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'COMPLETED',
          userEmail: 'test@example.com',
          zipKey: 's3-zip-path',
        }),
      );
    });

    it('deve enviar email de FAILED e atualizar tarefa em caso de erro', async () => {
      const errorMsg = 'Falha no FFmpeg';
      mockStorageService.downloadFile.mockResolvedValue(Buffer.from('video'));
      mockFFmpegService.extractFrames.mockRejectedValue(new Error(errorMsg));

      const mockTask = ProcessingTask.create(
        'task-123',
        'vid-1',
        'user-1',
        'test@example.com',
        'key',
        'name',
      );
      mockTaskRepository.findById.mockResolvedValue(mockTask);

      await useCase.execute(event);

      // Verificações de Erro
      expect(emailService.sendVideoStatusEmail).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'FAILED', errorMessage: errorMsg }),
      );

      expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'FAILED',
          errorMessage: errorMsg,
        }),
      );

      // Garante que tentou salvar a tarefa como falha
      expect(mockTaskRepository.save).toHaveBeenCalled();
    });
  });
});
