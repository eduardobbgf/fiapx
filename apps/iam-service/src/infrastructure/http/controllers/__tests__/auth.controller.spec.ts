import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../auth.controller';
import { RegisterUserUseCase } from 'apps/iam-service/src/application/use-cases/register-user.use-case';
import { LoginUserUseCase } from 'apps/iam-service/src/application/use-cases/login-user.use-case';

describe('AuthController', () => {
  let controller: AuthController;
  let registerUseCase: RegisterUserUseCase;
  let loginUseCase: LoginUserUseCase;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: RegisterUserUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
        {
          provide: LoginUserUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    registerUseCase = module.get<RegisterUserUseCase>(RegisterUserUseCase);
    loginUseCase = module.get<LoginUserUseCase>(LoginUserUseCase);
  });

  it('deve registrar um novo usuário', async () => {
    const dto = {
      email: 'test@example.com',
      password: 'Password123!',
      passwordConfirmation: 'Password123!',
    };

    jest.spyOn(registerUseCase, 'execute').mockResolvedValue({
      id: '123',
      email: 'test@example.com',
      role: 'USER',
    } as any);

    const result = await controller.register(dto);

    expect(result.success).toBe(true);
    expect(result.data.email).toBe('test@example.com');
  });

  it('deve fazer login com sucesso', async () => {
    const dto = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    jest.spyOn(loginUseCase, 'execute').mockResolvedValue({
      accessToken: 'token123',
      user: {
        id: '123',
        email: 'test@example.com',
      },
    } as any);

    const result = await controller.login(dto);

    expect(result.success).toBe(true);
    expect(result.data.accessToken).toBe('token123');
  });
});
