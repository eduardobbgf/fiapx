/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Test, TestingModule } from '@nestjs/testing';
import { ProcessVideoUseCase } from './process-video.use-case';
import { ProcessingTaskRepository } from '../../infrastructure/database/processing-task.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { FFmpegService } from '../../infrastructure/ffmpeg/ffmpeg.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { ProcessingTask } from '../../domain/entities/processing-task.entity';
import * as fs from 'fs';

// 1. Mock do uuid para evitar erros de sintaxe e garantir ID fixo
jest.mock('uuid', () => ({
  v4: () => 'task-123',
}));

// 2. Mock do módulo 'fs' para não criar arquivos reais no disco
jest.mock('fs');
// 3. Mock do 'archiver'
jest.mock('archiver', () => {
  const mArchive = {
    pipe: jest.fn(),
    directory: jest.fn(),
    finalize: jest.fn().mockResolvedValue(true),
    on: jest.fn((event, cb) => {
      if (event === 'close') cb(); // Simula fechamento do ZIP com sucesso
      return mArchive;
    }),
  };
  return jest.fn(() => mArchive);
});

describe('ProcessVideoUseCase', () => {
  let useCase: ProcessVideoUseCase;
  let taskRepository: ProcessingTaskRepository;
  let storageService: StorageService;
  let ffmpegService: FFmpegService;
  let messagingService: MessagingService;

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

  const event = {
    videoId: 'vid-1',
    userId: 'user-1',
    s3Key: 'path/video.mp4',
    fileName: 'video.mp4',
  };

  beforeEach(async () => {
    // Simula que os diretórios existem/são criados sem erro
    (fs.existsSync as jest.Mock).mockReturnValue(true);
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
      ],
    }).compile();

    useCase = module.get<ProcessVideoUseCase>(ProcessVideoUseCase);
    taskRepository = module.get<ProcessingTaskRepository>(
      ProcessingTaskRepository,
    );
    storageService = module.get<StorageService>(StorageService);
    ffmpegService = module.get<FFmpegService>(FFmpegService);
    messagingService = module.get<MessagingService>(MessagingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('deve processar o vídeo completo: baixar, extrair, zipar e notificar', async () => {
      // Setup dos Mocks
      mockStorageService.downloadFile.mockResolvedValue(
        Buffer.from('video-content'),
      );
      mockFFmpegService.extractFrames.mockResolvedValue(10); // 10 frames
      mockStorageService.uploadFile.mockResolvedValue('s3-zip-key');

      const mockTask = ProcessingTask.create(
        'task-123',
        'vid-1',
        'user-1',
        'key',
        'name',
      );
      mockTaskRepository.save.mockResolvedValue(mockTask);

      await useCase.execute(event);

      // Verificações
      expect(taskRepository.save).toHaveBeenCalled(); // Criar e Atualizar
      expect(storageService.downloadFile).toHaveBeenCalledWith(event.s3Key);
      expect(ffmpegService.extractFrames).toHaveBeenCalled();
      expect(storageService.uploadFile).toHaveBeenCalled();
      expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'COMPLETED',
          framesCount: 10,
          zipKey: 's3-zip-key',
        }),
      );
    });

    it('deve marcar a tarefa como FAILED e notificar se houver erro no processamento', async () => {
      // Simula erro no download do S3
      mockStorageService.downloadFile.mockRejectedValue(new Error('S3 Down'));

      const mockTask = ProcessingTask.create(
        'task-123',
        'vid-1',
        'user-1',
        'key',
        'name',
      );
      mockTaskRepository.findById.mockResolvedValue(mockTask);

      await useCase.execute(event);

      expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'FAILED',
          errorMessage: 'S3 Down',
        }),
      );
    });
  });
});
