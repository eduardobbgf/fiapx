/* eslint-disable @typescript-eslint/no-unsafe-assignment */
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
    findAndCount: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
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

  const mockDate = new Date();

  // Helper para facilitar a criação da entidade nos testes
  const createDomainTask = () =>
    new ProcessingTask(
      'task-123',
      'video-456',
      'user-789',
      'test@example.com', // userEmail incluído
      'path/video.mp4',
      'video.mp4',
      ProcessingStatus.PENDING,
      mockDate,
      mockDate,
    );

  describe('save', () => {
    it('deve mapear a entidade de domínio para o schema e salvar com sucesso', async () => {
      const taskDomain = createDomainTask();
      const taskSchema = { ...taskDomain };

      mockTypeormRepository.create.mockReturnValue(taskSchema);
      mockTypeormRepository.save.mockResolvedValue(taskSchema);

      const result = await repository.save(taskDomain);

      expect(typeormRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'task-123',
          userEmail: 'test@example.com',
          status: ProcessingStatus.PENDING,
        }),
      );
      expect(typeormRepository.save).toHaveBeenCalled();
      expect(result).toBeInstanceOf(ProcessingTask);
    });
  });

  describe('findByUserEmail', () => {
    it('deve buscar tarefas filtrando por email com paginação', async () => {
      const email = 'test@example.com';
      mockTypeormRepository.findAndCount.mockResolvedValue([[], 0]);

      await repository.findByUserEmail(email, 2, 5);

      expect(typeormRepository.findAndCount).toHaveBeenCalledWith({
        where: { userEmail: email },
        order: { createdAt: 'DESC' },
        skip: 5, // (page 2 - 1) * 5
        take: 5,
      });
    });
  });

  describe('findByStatus', () => {
    it('deve buscar tarefas filtrando por status', async () => {
      mockTypeormRepository.findAndCount.mockResolvedValue([[], 0]);

      await repository.findByStatus(ProcessingStatus.COMPLETED, 1, 10);

      expect(typeormRepository.findAndCount).toHaveBeenCalledWith({
        where: { status: ProcessingStatus.COMPLETED },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
    });
  });

  describe('updateStatus', () => {
    it('deve chamar o update com os campos de conclusão corretamente', async () => {
      const id = 'task-1';
      const zipKey = 's3://bucket/frames.zip';

      await repository.updateStatus(
        id,
        ProcessingStatus.COMPLETED,
        150,
        zipKey,
      );

      expect(typeormRepository.update).toHaveBeenCalledWith(
        { id },
        expect.objectContaining({
          status: ProcessingStatus.COMPLETED,
          framesCount: 150,
          zipKey: zipKey,
          updatedAt: expect.any(Date),
        }),
      );
    });
  });

  describe('delete', () => {
    it('deve chamar o método delete do TypeORM', async () => {
      await repository.delete('task-to-remove');
      expect(typeormRepository.delete).toHaveBeenCalledWith({
        id: 'task-to-remove',
      });
    });
  });

  describe('findById', () => {
    it('deve converter corretamente o schema do banco para a entidade de domínio', async () => {
      const dbTask = {
        id: 'task-123',
        videoId: 'v-1',
        userId: 'u-1',
        userEmail: 'convert@test.com',
        status: 'PROCESSING',
        createdAt: mockDate,
        updatedAt: mockDate,
      };
      mockTypeormRepository.findOne.mockResolvedValue(dbTask);

      const result = await repository.findById('task-123');

      expect(result).toBeInstanceOf(ProcessingTask);
      expect(result?.userEmail).toBe('convert@test.com');
    });
  });
});
