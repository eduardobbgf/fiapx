/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserRepository } from './user.repository';
import { UserSchema } from './user.schema';
import { User } from '../../domain/entities/user.entity';

describe('UserRepository', () => {
  let repository: UserRepository;
  let typeormMock: any;

  beforeEach(async () => {
    typeormMock = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserRepository,
        { provide: getRepositoryToken(UserSchema), useValue: typeormMock },
      ],
    }).compile();

    repository = module.get<UserRepository>(UserRepository);
  });

  it('deve buscar usuário por email e converter para entidade de domínio', async () => {
    const dbUser = {
      id: '1',
      email: 'test@test.com',
      hashedPassword: 'hash',
      role: 'USER',
    };
    typeormMock.findOne.mockResolvedValue(dbUser);

    const result = await repository.findByEmail('test@test.com');

    expect(result).toBeInstanceOf(User);
    expect(result?.email).toBe('test@test.com');
  });

  it('deve retornar null se o usuário não for encontrado', async () => {
    typeormMock.findOne.mockResolvedValue(null);
    const result = await repository.findByEmail('inexistente@test.com');
    expect(result).toBeNull();
  });
});
