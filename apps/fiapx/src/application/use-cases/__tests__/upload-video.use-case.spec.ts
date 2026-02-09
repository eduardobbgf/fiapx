import { Test, TestingModule } from '@nestjs/testing';
import { UploadVideoUseCase } from '../upload-video.use-case';
import { VideoRepository } from '../../infrastructure/database/video.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';

describe('UploadVideoUseCase', () => {
  let useCase: UploadVideoUseCase;
  let videoRepository: VideoRepository;
  let storageService: StorageService;
  let messagingService: MessagingService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadVideoUseCase,
        {
          provide: VideoRepository,
          useValue: {
            save: jest.fn(),
          },
        },
        {
          provide: StorageService,
          useValue: {
            uploadFile: jest.fn(),
          },
        },
        {
          provide: MessagingService,
          useValue: {
            publishVideoUploadedEvent: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get<UploadVideoUseCase>(UploadVideoUseCase);
    videoRepository = module.get<VideoRepository>(VideoRepository);
    storageService = module.get<StorageService>(StorageService);
    messagingService = module.get<MessagingService>(MessagingService);
  });

  it('deve fazer upload de um vídeo com sucesso', async () => {
    const file = {
      originalname: 'test-video.mp4',
      buffer: Buffer.from('video content'),
      mimetype: 'video/mp4',
      size: 1024,
    };

    jest.spyOn(storageService, 'uploadFile').mockResolvedValue('videos/test-video.mp4');
    jest.spyOn(videoRepository, 'save').mockResolvedValue({
      id: '123',
      originalFileName: 'test-video.mp4',
      fileSize: 1024,
      status: 'PENDING',
    } as any);
    jest.spyOn(messagingService, 'publishVideoUploadedEvent').mockResolvedValue(undefined);

    const result = await useCase.execute(file as any, 'user-123');

    expect(result).toBeDefined();
    expect(result.originalFileName).toBe('test-video.mp4');
    expect(storageService.uploadFile).toHaveBeenCalled();
    expect(messagingService.publishVideoUploadedEvent).toHaveBeenCalled();
  });

  it('deve lançar erro se arquivo é inválido', async () => {
    const file = {
      originalname: 'test.txt',
      buffer: Buffer.from('text content'),
      mimetype: 'text/plain',
      size: 1024,
    };

    await expect(useCase.execute(file as any, 'user-123')).rejects.toThrow();
  });
});
