import { Test, TestingModule } from '@nestjs/testing';
import { RegisterUserUseCase, UserAlreadyExistsException, InvalidPasswordException } from '../register-user.use-case';
import { UserRepository } from '../../../infrastructure/database/user.repository';
import { RegisterUserDto } from '../../dtos/register-user.dto';

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let userRepository: UserRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterUserUseCase,
        {
          provide: UserRepository,
          useValue: {
            findByEmail: jest.fn(),
            save: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get<RegisterUserUseCase>(RegisterUserUseCase);
    userRepository = module.get<UserRepository>(UserRepository);
  });

  describe('execute', () => {
    it('deve registrar um usuário com sucesso', async () => {
      const registerUserDto: RegisterUserDto = {
        email: 'test@example.com',
        password: 'Password123',
        passwordConfirmation: 'Password123',
      };

      jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(userRepository, 'save').mockResolvedValue({
        id: '123',
        email: 'test@example.com',
        hashedPassword: 'hashed',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await useCase.execute(registerUserDto);

      expect(result).toBeDefined();
      expect(result.email).toBe('test@example.com');
      expect(result.role).toBe('USER');
    });

    it('deve falhar se o usuário já existe', async () => {
      const registerUserDto: RegisterUserDto = {
        email: 'existing@example.com',
        password: 'Password123',
        passwordConfirmation: 'Password123',
      };

      jest.spyOn(userRepository, 'findByEmail').mockResolvedValue({
        id: '123',
        email: 'existing@example.com',
        hashedPassword: 'hashed',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(useCase.execute(registerUserDto)).rejects.toThrow(
        UserAlreadyExistsException,
      );
    });
  });
});
