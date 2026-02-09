import { Test, TestingModule } from '@nestjs/testing';
import { VideoController } from '../video.controller';
import { UploadVideoUseCase } from 'apps/fiapx/src/application/use-cases/upload-video.use-case';

describe('VideoController', () => {
  let controller: VideoController;
  let uploadUseCase: UploadVideoUseCase;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoController],
      providers: [
        {
          provide: UploadVideoUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<VideoController>(VideoController);
    uploadUseCase = module.get<UploadVideoUseCase>(UploadVideoUseCase);
  });

  it('deve fazer upload de um vídeo', async () => {
    const file = {
      originalname: 'test-video.mp4',
      buffer: Buffer.from('video content'),
      mimetype: 'video/mp4',
      size: 1024,
    };

    const request = {
      user: {
        id: 'user-123',
      },
    };

    jest.spyOn(uploadUseCase, 'execute').mockResolvedValue({
      id: '123',
      originalFileName: 'test-video.mp4',
      fileSize: 1024,
      status: 'PENDING',
    } as any);

    const result = await controller.uploadVideo(file as any, request as any);

    expect(result.success).toBe(true);
    expect(result.data.originalFileName).toBe('test-video.mp4');
  });
});
