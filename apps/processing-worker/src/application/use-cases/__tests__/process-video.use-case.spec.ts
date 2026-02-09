import { Test, TestingModule } from '@nestjs/testing';
import { ProcessVideoUseCase } from '../process-video.use-case';
import { ProcessingTaskRepository } from '../../infrastructure/database/processing-task.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { FFmpegService } from '../../infrastructure/ffmpeg/ffmpeg.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';

describe('ProcessVideoUseCase', () => {
  let useCase: ProcessVideoUseCase;
  let taskRepository: ProcessingTaskRepository;
  let storageService: StorageService;
  let ffmpegService: FFmpegService;
  let messagingService: MessagingService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProcessVideoUseCase,
        {
          provide: ProcessingTaskRepository,
          useValue: {
            save: jest.fn(),
            findById: jest.fn(),
          },
        },
        {
          provide: StorageService,
          useValue: {
            downloadFile: jest.fn(),
            uploadFile: jest.fn(),
          },
        },
        {
          provide: FFmpegService,
          useValue: {
            extractFrames: jest.fn(),
          },
        },
        {
          provide: MessagingService,
          useValue: {
            publishVideoProcessedEvent: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get<ProcessVideoUseCase>(ProcessVideoUseCase);
    taskRepository = module.get<ProcessingTaskRepository>(ProcessingTaskRepository);
    storageService = module.get<StorageService>(StorageService);
    ffmpegService = module.get<FFmpegService>(FFmpegService);
    messagingService = module.get<MessagingService>(MessagingService);
  });

  it('deve processar um vídeo com sucesso', async () => {
    const event = {
      videoId: 'video-123',
      userId: 'user-123',
      s3Key: 'videos/test-video.mp4',
      fileName: 'test-video.mp4',
    };

    jest.spyOn(storageService, 'downloadFile').mockResolvedValue(Buffer.from('video'));
    jest.spyOn(ffmpegService, 'extractFrames').mockResolvedValue(5);
    jest.spyOn(storageService, 'uploadFile').mockResolvedValue('processed/frames.zip');
    jest.spyOn(taskRepository, 'save').mockResolvedValue(undefined);
    jest.spyOn(messagingService, 'publishVideoProcessedEvent').mockResolvedValue(undefined);

    await useCase.execute(event);

    expect(taskRepository.save).toHaveBeenCalled();
    expect(ffmpegService.extractFrames).toHaveBeenCalled();
    expect(storageService.uploadFile).toHaveBeenCalled();
    expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalled();
  });

  it('deve lidar com erros de processamento', async () => {
    const event = {
      videoId: 'video-123',
      userId: 'user-123',
      s3Key: 'videos/test-video.mp4',
      fileName: 'test-video.mp4',
    };

    jest.spyOn(storageService, 'downloadFile').mockRejectedValue(new Error('Download failed'));
    jest.spyOn(taskRepository, 'findById').mockResolvedValue({
      markAsFailed: jest.fn(),
    } as any);

    await useCase.execute(event);

    expect(messagingService.publishVideoProcessedEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'FAILED',
      }),
    );
  });
});
