/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import {
  RegisterUserUseCase,
  UserAlreadyExistsException,
  InvalidPasswordException,
} from '../../../application/use-cases/register-user.use-case';
import {
  LoginUserUseCase,
  InvalidCredentialsException,
  UserNotFoundException,
} from '../../../application/use-cases/login-user.use-case';
import { BadRequestException, ConflictException } from '@nestjs/common';
jest.mock('uuid', () => ({
  v4: () => 'mock-uuid-123',
}));

describe('AuthController', () => {
  let controller: AuthController;
  let registerUseCase: RegisterUserUseCase;
  let loginUseCase: LoginUserUseCase;

  const mockRegisterUseCase = {
    execute: jest.fn(),
  };

  const mockLoginUseCase = {
    execute: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: RegisterUserUseCase, useValue: mockRegisterUseCase },
        { provide: LoginUserUseCase, useValue: mockLoginUseCase },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    registerUseCase = module.get<RegisterUserUseCase>(RegisterUserUseCase);
    loginUseCase = module.get<LoginUserUseCase>(LoginUserUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto = {
      email: 'test@test.com',
      password: 'password123',
      passwordConfirmation: 'password123',
    };

    it('deve registrar um usuário com sucesso (201)', async () => {
      const mockUser = { id: '1', email: 'test@test.com', role: 'USER' };
      mockRegisterUseCase.execute.mockResolvedValue(mockUser);

      const result = await controller.register(registerDto);

      expect(result).toEqual({
        success: true,
        data: mockUser,
        message: 'Usuário registrado com sucesso',
      });
    });

    it('deve lançar ConflictException (409) quando o usuário já existe', async () => {
      mockRegisterUseCase.execute.mockRejectedValue(
        new UserAlreadyExistsException(registerDto.email),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('deve lançar BadRequestException (400) para senha inválida', async () => {
      mockRegisterUseCase.execute.mockRejectedValue(
        new InvalidPasswordException('Senha curta'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('login', () => {
    const loginDto = { email: 'test@test.com', password: 'password123' };

    it('deve retornar o token no login com sucesso (200)', async () => {
      const mockResponse = {
        accessToken: 'token',
        tokenType: 'Bearer',
        expiresIn: 3600,
      };
      mockLoginUseCase.execute.mockResolvedValue(mockResponse);

      const result = await controller.login(loginDto);
      expect(result).toBe(mockResponse);
    });

    it('deve lançar BadRequestException (400) quando usuário não é encontrado', async () => {
      mockLoginUseCase.execute.mockRejectedValue(
        new UserNotFoundException(loginDto.email),
      );

      try {
        await controller.login(loginDto);
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.getResponse().error).toContain('não encontrado');
      }
    });

    it('deve lançar BadRequestException (400) para credenciais inválidas', async () => {
      mockLoginUseCase.execute.mockRejectedValue(
        new InvalidCredentialsException(),
      );

      await expect(controller.login(loginDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getMe', () => {
    it('deve retornar os dados do usuário extraídos do request (JWT)', () => {
      const mockReq = {
        user: { userId: '123', email: 'me@test.com', role: 'USER' },
      };

      const result = controller.getMe(mockReq);

      expect(result.id).toBe('123');
      expect(result.email).toBe('me@test.com');
      expect(result.createdAt).toBeInstanceOf(Date);
    });
  });
});
