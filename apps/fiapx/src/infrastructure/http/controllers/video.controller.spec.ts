/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { VideoController } from './video.controller';
import {
  UploadVideoUseCase,
  InvalidVideoFileException,
} from '../../../application/use-cases/upload-video.use-case';
import { VideoRepository } from '../../database/video.repository';
import { BadRequestException, NotFoundException } from '@nestjs/common';

jest.mock('uuid', () => ({
  v4: () => 'mock-uuid-123',
}));

describe('VideoController', () => {
  let controller: VideoController;
  let uploadUseCase: UploadVideoUseCase;
  let videoRepository: VideoRepository;

  // Mock Factory para o Use Case
  const mockUploadUseCase = {
    execute: jest.fn(),
  };

  // Mock Factory para o Repository (simulando o retorno da entidade de domínio)
  const mockVideoRepository = {
    findByUserId: jest.fn(),
    findById: jest.fn(),
  };

  const mockRequest = {
    user: { userId: 'user-uuid-123' },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoController],
      providers: [
        { provide: UploadVideoUseCase, useValue: mockUploadUseCase },
        { provide: VideoRepository, useValue: mockVideoRepository },
      ],
    }).compile();

    controller = module.get<VideoController>(VideoController);
    uploadUseCase = module.get<UploadVideoUseCase>(UploadVideoUseCase);
    videoRepository = module.get<VideoRepository>(VideoRepository);
  });

  describe('uploadVideo', () => {
    it('deve processar o upload com sucesso e retornar 201', async () => {
      const mockFile = {
        originalname: 'video.mp4',
        buffer: Buffer.from('fake-video'),
        mimetype: 'video/mp4',
        size: 1000,
      } as Express.Multer.File;

      const mockResponseDto = {
        id: 'uuid',
        originalFileName: 'video.mp4',
        status: 'PENDING',
      };

      mockUploadUseCase.execute.mockResolvedValue(mockResponseDto);

      const result = await controller.uploadVideo(mockFile, mockRequest);

      expect(uploadUseCase.execute).toHaveBeenCalledWith(
        mockRequest.user.userId,
        mockFile,
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResponseDto);
    });

    it('deve converter InvalidVideoFileException em BadRequestException', async () => {
      mockUploadUseCase.execute.mockRejectedValue(
        new InvalidVideoFileException('Arquivo muito grande'),
      );

      try {
        await controller.uploadVideo({} as any, mockRequest);
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.getResponse()).toMatchObject({
          success: false,
          error: 'Arquivo muito grande',
        });
      }
    });
  });

  describe('listVideos', () => {
    it('deve retornar vídeos paginados do repositório', async () => {
      const mockVideos = [
        {
          id: '1',
          originalFileName: 'v1.mp4',
          status: 'COMPLETED',
          userId: 'user-uuid-123',
        },
      ];
      mockVideoRepository.findByUserId.mockResolvedValue({
        videos: mockVideos,
        total: 1,
      });

      const result = await controller.listVideos(1, 10, mockRequest);

      expect(videoRepository.findByUserId).toHaveBeenCalledWith(
        'user-uuid-123',
        1,
        10,
      );
      expect(result.data.videos[0].originalFileName).toBe('v1.mp4');
      expect(result.data.total).toBe(1);
    });
  });

  describe('getVideo', () => {
    it('deve retornar o vídeo se pertencer ao usuário logado', async () => {
      const mockVideo = {
        id: 'vid-1',
        userId: 'user-uuid-123',
        originalFileName: 'test.mp4',
      };
      mockVideoRepository.findById.mockResolvedValue(mockVideo);

      const result = await controller.getVideo('vid-1', mockRequest);

      expect(result.data.id).toBe('vid-1');
    });

    it('deve lançar NotFoundException se o vídeo pertencer a outro usuário', async () => {
      // Mock de vídeo que existe, mas o userId é diferente do mockRequest
      mockVideoRepository.findById.mockResolvedValue({
        id: 'vid-1',
        userId: 'outro-usuario',
      });

      await expect(controller.getVideo('vid-1', mockRequest)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('deve lançar NotFoundException se o repositório retornar null', async () => {
      mockVideoRepository.findById.mockResolvedValue(null);

      await expect(
        controller.getVideo('non-existent', mockRequest),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
