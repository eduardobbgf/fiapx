/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Test, TestingModule } from '@nestjs/testing';
import {
  UploadVideoUseCase,
  InvalidVideoFileException,
} from './upload-video.use-case';
import { VideoRepository } from '../../infrastructure/database/video.repository';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';

jest.mock('uuid', () => ({
  v4: () => 'fixed-uuid-123',
}));

describe('UploadVideoUseCase', () => {
  let useCase: UploadVideoUseCase;
  let videoRepository: VideoRepository;
  let storageService: StorageService;
  let messagingService: MessagingService;

  const mockVideoRepository = {
    save: jest.fn(),
  };

  const mockStorageService = {
    uploadFile: jest.fn(),
    deleteFile: jest.fn(),
  };

  const mockMessagingService = {
    publishVideoUploadedEvent: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadVideoUseCase,
        { provide: VideoRepository, useValue: mockVideoRepository },
        { provide: StorageService, useValue: mockStorageService },
        { provide: MessagingService, useValue: mockMessagingService },
      ],
    }).compile();

    useCase = module.get<UploadVideoUseCase>(UploadVideoUseCase);
    videoRepository = module.get<VideoRepository>(VideoRepository);
    storageService = module.get<StorageService>(StorageService);
    messagingService = module.get<MessagingService>(MessagingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const validFile = {
    originalname: 'test.mp4',
    buffer: Buffer.from('video data'),
    mimetype: 'video/mp4',
    size: 1024 * 1024, // 1MB
  } as Express.Multer.File;

  const userId = 'user-1';
  const userEmail = 'test@example.com';

  describe('execute', () => {
    it('deve realizar o upload, salvar no banco e publicar evento com sucesso', async () => {
      const s3Key = 's3-key-path';

      // Mock do retorno do storage
      mockStorageService.uploadFile.mockResolvedValue(s3Key);

      // Mock do retorno do repositório
      const savedVideo = {
        id: 'fixed-uuid-123',
        userId,
        userEmail,
        s3Key,
        fileName: 'fixed-uuid-123-timestamp.mp4',
        originalFileName: 'test.mp4',
        fileSize: 1024 * 1024,
        mimeType: 'video/mp4',
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockVideoRepository.save.mockResolvedValue(savedVideo);

      const result = await useCase.execute(userId, userEmail, validFile);

      // Verificações
      expect(storageService.uploadFile).toHaveBeenCalled();
      expect(videoRepository.save).toHaveBeenCalled();
      expect(messagingService.publishVideoUploadedEvent).toHaveBeenCalledWith({
        videoId: savedVideo.id,
        userId: savedVideo.userId,
        userEmail: savedVideo.userEmail,
        s3Key: savedVideo.s3Key,
        fileName: savedVideo.fileName,
        originalFileName: savedVideo.originalFileName,
        fileSize: savedVideo.fileSize,
        mimeType: savedVideo.mimeType,
      });
      expect(result.id).toBe('fixed-uuid-123');
    });

    it('deve lançar erro se o arquivo for maior que 500MB', async () => {
      const hugeFile = { ...validFile, size: 600 * 1024 * 1024 };

      await expect(
        useCase.execute(userId, userEmail, hugeFile),
      ).rejects.toThrow(InvalidVideoFileException);

      expect(storageService.uploadFile).not.toHaveBeenCalled();
    });

    it('deve lançar erro se o tipo de arquivo não for permitido', async () => {
      const invalidFile = { ...validFile, mimetype: 'image/png' };

      await expect(
        useCase.execute(userId, userEmail, invalidFile),
      ).rejects.toThrow(InvalidVideoFileException);
    });

    it('deve deletar o arquivo do S3 se o salvamento no banco falhar', async () => {
      mockStorageService.uploadFile.mockResolvedValue('key-to-delete');
      mockVideoRepository.save.mockRejectedValue(new Error('DB Error'));

      await expect(
        useCase.execute(userId, userEmail, validFile),
      ).rejects.toThrow('DB Error');

      // Regra de compensação: se deu erro após o upload, deve apagar do S3
      expect(storageService.deleteFile).toHaveBeenCalled();
    });
  });
});
