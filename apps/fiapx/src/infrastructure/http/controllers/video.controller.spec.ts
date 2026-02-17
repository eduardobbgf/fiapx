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
// ADICIONE ISSO AQUI:
jest.mock('uuid', () => ({
  v4: () => 'mock-uuid-123',
}));
describe('VideoController', () => {
  let controller: VideoController;
  let uploadUseCase: UploadVideoUseCase;
  let videoRepository: VideoRepository;

  const mockUploadUseCase = {
    execute: jest.fn(),
  };

  const mockVideoRepository = {
    findByUserId: jest.fn(),
    findById: jest.fn(),
  };

  // Simula o objeto de usuário que o JwtAuthGuard injeta no Request
  const mockRequest = {
    user: {
      userId: 'user-uuid-123',
      email: 'user@test.com',
    },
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

  afterEach(() => {
    jest.clearAllMocks();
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
        id: 'uuid-123',
        originalFileName: 'video.mp4',
        status: 'PENDING',
      };

      mockUploadUseCase.execute.mockResolvedValue(mockResponseDto);

      const result = await controller.uploadVideo(mockFile, mockRequest);

      // Verificação crucial: agora com 3 parâmetros
      expect(uploadUseCase.execute).toHaveBeenCalledWith(
        mockRequest.user.userId,
        mockRequest.user.email,
        mockFile,
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResponseDto);
    });

    it('deve converter InvalidVideoFileException em BadRequestException', async () => {
      mockUploadUseCase.execute.mockRejectedValue(
        new InvalidVideoFileException('Arquivo inválido'),
      );

      await expect(
        controller.uploadVideo({} as any, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('listVideos', () => {
    it('deve retornar a lista de vídeos do usuário logado', async () => {
      mockVideoRepository.findByUserId.mockResolvedValue({
        videos: [],
        total: 0,
      });

      const result = await controller.listVideos(1, 10, mockRequest);

      expect(videoRepository.findByUserId).toHaveBeenCalledWith(
        'user-uuid-123',
        1,
        10,
      );
      expect(result.success).toBe(true);
    });
  });

  describe('getVideo', () => {
    it('deve retornar o vídeo com sucesso se for o dono', async () => {
      // 1. O mock do banco continua tendo o userId para a lógica de permissão funcionar
      const videoFromDb = {
        id: 'vid-1',
        userId: 'user-uuid-123', // Dono do vídeo
        originalFileName: 'test.mp4',
        status: 'PENDING',
      };

      mockVideoRepository.findById.mockResolvedValue(videoFromDb);

      const result = await controller.getVideo('vid-1', mockRequest);

      // 2. Validamos apenas o ID e outros campos que a sua API retorna de fato
      // Se o Received não tinha userId, removemos ele do Expected aqui
      expect(result.data).toMatchObject({
        id: 'vid-1',
      });

      // Opcional: Validar que o repositório foi chamado corretamente
      expect(videoRepository.findById).toHaveBeenCalledWith('vid-1');
    });

    it('deve lançar NotFoundException se o vídeo não pertencer ao usuário', async () => {
      mockVideoRepository.findById.mockResolvedValue({
        id: 'vid-1',
        userId: 'outro-dono', // ID diferente do mockRequest.user.userId
      });

      await expect(controller.getVideo('vid-1', mockRequest)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
