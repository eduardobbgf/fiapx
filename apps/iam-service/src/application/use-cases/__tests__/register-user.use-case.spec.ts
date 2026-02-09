import { Test, TestingModule } from '@nestjs/testing';
import { RegisterUserUseCase } from '../register-user.use-case';
import { UserRepository } from '../../infrastructure/database/user.repository';
import { RegisterUserDto } from '../../application/dtos/register-user.dto';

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

  it('deve registrar um novo usuário com sucesso', async () => {
    const dto: RegisterUserDto = {
      email: 'test@example.com',
      password: 'Password123!',
      passwordConfirmation: 'Password123!',
    };

    jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(null);
    jest.spyOn(userRepository, 'save').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'USER',
    } as any);

    const result = await useCase.execute(dto);

    expect(result).toBeDefined();
    expect(result.email).toBe('test@example.com');
    expect(userRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
  });

  it('deve lançar erro se email já existe', async () => {
    const dto: RegisterUserDto = {
      email: 'existing@example.com',
      password: 'Password123!',
      passwordConfirmation: 'Password123!',
    };

    jest.spyOn(userRepository, 'findByEmail').mockResolvedValue({
      id: '123',
      email: 'existing@example.com',
    } as any);

    await expect(useCase.execute(dto)).rejects.toThrow();
  });

  it('deve lançar erro se senhas não conferem', async () => {
    const dto: RegisterUserDto = {
      email: 'test@example.com',
      password: 'Password123!',
      passwordConfirmation: 'DifferentPassword123!',
    };

    await expect(useCase.execute(dto)).rejects.toThrow();
  });
});
