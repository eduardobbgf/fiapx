/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProcessingTaskRepository } from './processing-task.repository';
import { ProcessingTaskSchema } from './processing-task.schema';
import {
  ProcessingTask,
  ProcessingStatus,
} from '../../domain/entities/processing-task.entity';

describe('ProcessingTaskRepository', () => {
  let repository: ProcessingTaskRepository;
  let typeormRepository: Repository<ProcessingTaskSchema>;

  const mockTypeormRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProcessingTaskRepository,
        {
          provide: getRepositoryToken(ProcessingTaskSchema),
          useValue: mockTypeormRepository,
        },
      ],
    }).compile();

    repository = module.get<ProcessingTaskRepository>(ProcessingTaskRepository);
    typeormRepository = module.get<Repository<ProcessingTaskSchema>>(
      getRepositoryToken(ProcessingTaskSchema),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('save', () => {
    it('deve mapear a entidade de domínio para o schema e salvar com sucesso', async () => {
      const taskDomain = new ProcessingTask(
        'task-123',
        'video-456',
        'user-789',
        'path/video.mp4',
        'video.mp4',
        ProcessingStatus.PENDING,
        new Date(),
        new Date(),
      );

      const taskSchema = { ...taskDomain };
      mockTypeormRepository.create.mockReturnValue(taskSchema);
      mockTypeormRepository.save.mockResolvedValue(taskSchema);

      const result = await repository.save(taskDomain);

      expect(typeormRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'task-123',
          status: ProcessingStatus.PENDING,
        }),
      );
      expect(typeormRepository.save).toHaveBeenCalled();
      expect(result).toBeInstanceOf(ProcessingTask);
      expect(result.id).toBe('task-123');
    });
  });

  describe('findById', () => {
    it('deve retornar a tarefa convertida para domínio se encontrada', async () => {
      const dbTask = {
        id: 'task-123',
        videoId: 'video-456',
        status: 'COMPLETED',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockTypeormRepository.findOne.mockResolvedValue(dbTask);

      const result = await repository.findById('task-123');

      expect(typeormRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'task-123' },
      });
      expect(result).toBeInstanceOf(ProcessingTask);
      expect(result?.status).toBe(ProcessingStatus.COMPLETED);
    });

    it('deve retornar null se a tarefa não existir', async () => {
      mockTypeormRepository.findOne.mockResolvedValue(null);
      const result = await repository.findById('id-inexistente');
      expect(result).toBeNull();
    });
  });

  describe('findByVideoId', () => {
    it('deve buscar corretamente pelo ID do vídeo', async () => {
      const dbTask = { id: 't-1', videoId: 'v-1', status: 'PROCESSING' };
      mockTypeormRepository.findOne.mockResolvedValue(dbTask);

      await repository.findByVideoId('v-1');

      expect(typeormRepository.findOne).toHaveBeenCalledWith({
        where: { videoId: 'v-1' },
      });
    });
  });
});
