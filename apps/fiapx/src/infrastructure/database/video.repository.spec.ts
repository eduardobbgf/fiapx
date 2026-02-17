/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VideoRepository } from './video.repository';
import { VideoSchema } from './video.schema';
import { Video, VideoStatus } from '../../domain/entities/video.entity';

describe('VideoRepository', () => {
  let repository: VideoRepository;
  let typeormRepository: Repository<VideoSchema>;

  const mockTypeormRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoRepository,
        {
          provide: getRepositoryToken(VideoSchema),
          useValue: mockTypeormRepository,
        },
      ],
    }).compile();

    repository = module.get<VideoRepository>(VideoRepository);
    typeormRepository = module.get<Repository<VideoSchema>>(
      getRepositoryToken(VideoSchema),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockDate = new Date();
  // Helper para criar entidade de domínio válida para os testes
  const createDomainVideo = () =>
    new Video(
      'uuid-1',
      'user-1',
      'test@example.com', // userEmail adicionado
      'file.mp4',
      'orig.mp4',
      100,
      'video/mp4',
      'key',
      VideoStatus.PENDING,
      mockDate,
      mockDate,
    );

  describe('save', () => {
    it('deve converter entidade de domínio para schema e salvar', async () => {
      const videoDomain = createDomainVideo();
      const videoSchema = { ...videoDomain };

      mockTypeormRepository.create.mockReturnValue(videoSchema);
      mockTypeormRepository.save.mockResolvedValue(videoSchema);

      const result = await repository.save(videoDomain);

      expect(typeormRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userEmail: 'test@example.com',
        }),
      );
      expect(typeormRepository.save).toHaveBeenCalledWith(videoSchema);
      expect(result).toBeInstanceOf(Video);
    });
  });

  describe('findByUserEmail', () => {
    it('deve buscar vídeos filtrando por email', async () => {
      const email = 'test@example.com';
      mockTypeormRepository.findAndCount.mockResolvedValue([[], 0]);

      await repository.findByUserEmail(email, 1, 10);

      expect(typeormRepository.findAndCount).toHaveBeenCalledWith({
        where: { userEmail: email },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
    });
  });

  describe('findByStatus', () => {
    it('deve buscar vídeos filtrando por status', async () => {
      mockTypeormRepository.findAndCount.mockResolvedValue([[], 0]);

      await repository.findByStatus(VideoStatus.COMPLETED, 1, 5);

      expect(typeormRepository.findAndCount).toHaveBeenCalledWith({
        where: { status: VideoStatus.COMPLETED },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 5,
      });
    });
  });

  describe('updateStatus', () => {
    it('deve atualizar status e mensagem de erro se fornecida', async () => {
      const id = 'vid-1';
      const error = 'Falha no processamento';

      await repository.updateStatus(id, VideoStatus.FAILED, undefined, error);

      expect(typeormRepository.update).toHaveBeenCalledWith(
        { id },
        expect.objectContaining({
          status: VideoStatus.FAILED,
          errorMessage: error,
          updatedAt: expect.any(Date),
        }),
      );
    });
  });

  describe('delete', () => {
    it('deve chamar o delete do TypeORM com o id correto', async () => {
      const id = 'vid-delete';
      await repository.delete(id);
      expect(typeormRepository.delete).toHaveBeenCalledWith({ id });
    });
  });

  describe('findById', () => {
    it('deve mapear corretamente o schema de volta para a entidade de domínio', async () => {
      const dbVideo = {
        id: 'vid-1',
        userId: 'u1',
        userEmail: 'test@test.com',
        status: 'PENDING',
        createdAt: mockDate,
        updatedAt: mockDate,
      };
      mockTypeormRepository.findOne.mockResolvedValue(dbVideo);

      const result = await repository.findById('vid-1');

      expect(result).toBeInstanceOf(Video);
      expect(result?.userEmail).toBe('test@test.com');
    });
  });
});
