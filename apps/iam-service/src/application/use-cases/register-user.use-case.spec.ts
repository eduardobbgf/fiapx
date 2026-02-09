/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import {
  RegisterUserUseCase,
  UserAlreadyExistsException,
  InvalidPasswordException,
} from './register-user.use-case';
import { UserRepository } from '../../infrastructure/database/user.repository';
import { User } from '../../domain/entities/user.entity';

// Mock do uuid para evitar erros de ESM e garantir ID previsível
jest.mock('uuid', () => ({
  v4: () => 'new-user-uuid',
}));

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let userRepository: UserRepository;

  const mockUserRepository = {
    findByEmail: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterUserUseCase,
        { provide: UserRepository, useValue: mockUserRepository },
      ],
    }).compile();

    useCase = module.get<RegisterUserUseCase>(RegisterUserUseCase);
    userRepository = module.get<UserRepository>(UserRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const validRegistration = {
    email: 'novo@exemplo.com',
    password: 'password123',
    passwordConfirmation: 'password123',
  };

  describe('execute', () => {
    it('deve registrar um novo usuário com sucesso', async () => {
      // Mock: Usuário não existe
      mockUserRepository.findByEmail.mockResolvedValue(null);

      // Mock: Retorno do save (entidade salva)
      const mockSavedUser = new User(
        'new-user-uuid',
        validRegistration.email,
        'hashed_pass',
      );
      mockUserRepository.save.mockResolvedValue(mockSavedUser);

      const result = await useCase.execute(validRegistration);

      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        validRegistration.email,
      );
      expect(userRepository.save).toHaveBeenCalled();
      expect(result.id).toBe('new-user-uuid');
      expect(result.email).toBe(validRegistration.email);
    });

    it('deve lançar UserAlreadyExistsException se o email já estiver em uso', async () => {
      mockUserRepository.findByEmail.mockResolvedValue({ id: 'existing' });

      await expect(useCase.execute(validRegistration)).rejects.toThrow(
        UserAlreadyExistsException,
      );
    });

    it('deve lançar erro se o email for inválido', async () => {
      const input = { ...validRegistration, email: 'email-errado' };

      await expect(useCase.execute(input)).rejects.toThrow('Email inválido');
    });

    it('deve lançar InvalidPasswordException se a senha for curta', async () => {
      const input = {
        ...validRegistration,
        password: '123',
        passwordConfirmation: '123',
      };

      await expect(useCase.execute(input)).rejects.toThrow(
        InvalidPasswordException,
      );
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it('deve lançar erro se as senhas não conferirem', async () => {
      const input = {
        ...validRegistration,
        passwordConfirmation: 'outra-senha',
      };

      await expect(useCase.execute(input)).rejects.toThrow(
        'Senhas não conferem',
      );
    });
  });
});
