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

  // Mock do Repository do TypeORM
  const mockTypeormRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    update: jest.fn(),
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

  describe('save', () => {
    it('deve converter entidade de domínio para schema e salvar', async () => {
      const videoDomain = new Video(
        'uuid-1',
        'user-1',
        'file.mp4',
        'orig.mp4',
        100,
        'video/mp4',
        'key',
        VideoStatus.PENDING,
        new Date(),
        new Date(),
      );

      const videoSchema = { ...videoDomain };
      mockTypeormRepository.create.mockReturnValue(videoSchema);
      mockTypeormRepository.save.mockResolvedValue(videoSchema);

      const result = await repository.save(videoDomain);

      expect(typeormRepository.create).toHaveBeenCalled();
      expect(typeormRepository.save).toHaveBeenCalledWith(videoSchema);
      expect(result).toBeInstanceOf(Video);
      expect(result.id).toBe('uuid-1');
    });
  });

  describe('findById', () => {
    it('deve retornar a entidade de domínio se o vídeo for encontrado', async () => {
      const dbVideo = {
        id: 'vid-1',
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockTypeormRepository.findOne.mockResolvedValue(dbVideo);

      const result = await repository.findById('vid-1');

      expect(typeormRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'vid-1' },
      });
      expect(result).toBeInstanceOf(Video);
      expect(result?.id).toBe('vid-1');
    });

    it('deve retornar null se o vídeo não for encontrado', async () => {
      mockTypeormRepository.findOne.mockResolvedValue(null);
      const result = await repository.findById('invalid-id');
      expect(result).toBeNull();
    });
  });

  describe('findByUserId', () => {
    it('deve retornar lista de vídeos e total com paginação', async () => {
      const mockSchemas = [
        { id: '1', status: 'COMPLETED' },
        { id: '2', status: 'PENDING' },
      ];
      const mockTotal = 2;
      mockTypeormRepository.findAndCount.mockResolvedValue([
        mockSchemas,
        mockTotal,
      ]);

      const result = await repository.findByUserId('user-1', 1, 10);

      expect(typeormRepository.findAndCount).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
      expect(result.videos).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.videos[0]).toBeInstanceOf(Video);
    });
  });

  describe('updateStatus', () => {
    it('deve chamar o método update do TypeORM com os dados corretos', async () => {
      const id = 'vid-1';
      const status = VideoStatus.COMPLETED;
      const zipKey = 'path/to/zip';

      await repository.updateStatus(id, status, zipKey);

      expect(typeormRepository.update).toHaveBeenCalledWith(
        { id },
        expect.objectContaining({
          status,
          processedZipKey: zipKey,
          updatedAt: expect.any(Date),
        }),
      );
    });
  });
});
