import { Test, TestingModule } from '@nestjs/testing';
import { LoginUserUseCase } from '../login-user.use-case';
import { UserRepository } from 'apps/iam-service/src/infrastructure/database/user.repository';
import { JwtService } from '@nestjs/jwt';
import { LoginUserDto } from '../../dtos/login-user.dto';

describe('LoginUserUseCase', () => {
  let useCase: LoginUserUseCase;
  let userRepository: UserRepository;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoginUserUseCase,
        {
          provide: UserRepository,
          useValue: {
            findByEmail: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            generateToken: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get<LoginUserUseCase>(LoginUserUseCase);
    userRepository = module.get<UserRepository>(UserRepository);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('deve fazer login com sucesso', async () => {
    const dto: LoginUserDto = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    const mockUser = {
      id: '123',
      email: 'test@example.com',
      comparePassword: jest.fn().mockResolvedValue(true),
    };

    jest
      .spyOn(userRepository, 'findByEmail')
      .mockResolvedValue(mockUser as any);
    // jest.spyOn(jwtService, 'generateToken').mockReturnValue('token123');

    const result = await useCase.execute(dto);

    expect(result).toBeDefined();
    expect(result.accessToken).toBe('token123');
  });

  it('deve lançar erro se usuário não existe', async () => {
    const dto: LoginUserDto = {
      email: 'nonexistent@example.com',
      password: 'Password123!',
    };

    jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(null);

    await expect(useCase.execute(dto)).rejects.toThrow();
  });
});
