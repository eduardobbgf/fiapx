/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Test, TestingModule } from '@nestjs/testing';
import {
  LoginUserUseCase,
  UserNotFoundException,
  InvalidCredentialsException,
} from './login-user.use-case';
import { UserRepository } from '../../infrastructure/database/user.repository';
import { JwtTokenService } from '../../infrastructure/auth/jwt.service';
import { User } from '../../domain/entities/user.entity';

describe('LoginUserUseCase', () => {
  let useCase: LoginUserUseCase;
  let userRepository: UserRepository;
  let jwtTokenService: JwtTokenService;

  const mockUserRepository = {
    findByEmail: jest.fn(),
  };

  const mockJwtTokenService = {
    sign: jest.fn(),
    getExpirationTime: jest.fn().mockReturnValue(86400),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoginUserUseCase,
        { provide: UserRepository, useValue: mockUserRepository },
        { provide: JwtTokenService, useValue: mockJwtTokenService },
      ],
    }).compile();

    useCase = module.get<LoginUserUseCase>(LoginUserUseCase);
    userRepository = module.get<UserRepository>(UserRepository);
    jwtTokenService = module.get<JwtTokenService>(JwtTokenService);
  });

  const loginInput = { email: 'user@example.com', password: 'password123' };

  describe('execute', () => {
    it('deve realizar login com sucesso quando credenciais são válidas', async () => {
      // 1. Criamos uma instância real da entidade para que o método comparePassword exista
      // Mas mockamos o comportamento do bcrypt para o teste ser rápido
      const mockUser = new User('uuid-1', loginInput.email, 'hashed_password');

      // Mockamos o método interno da entidade
      jest.spyOn(mockUser, 'comparePassword').mockResolvedValue(true);

      mockUserRepository.findByEmail.mockResolvedValue(mockUser);
      mockJwtTokenService.sign.mockReturnValue('fake-jwt-token');

      const result = await useCase.execute(loginInput);

      // Verificações
      expect(userRepository.findByEmail).toHaveBeenCalledWith(loginInput.email);
      expect(mockUser.comparePassword).toHaveBeenCalledWith(
        loginInput.password,
      );
      expect(jwtTokenService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
      });

      expect(result).toEqual({
        accessToken: 'fake-jwt-token',
        tokenType: 'Bearer',
        expiresIn: 86400,
        user: {
          id: mockUser.id,
          email: mockUser.email,
          role: mockUser.role,
          createdAt: expect.any(Date),
        },
      });
    });

    it('deve lançar UserNotFoundException se o email não existir no banco', async () => {
      mockUserRepository.findByEmail.mockResolvedValue(null);

      await expect(useCase.execute(loginInput)).rejects.toThrow(
        UserNotFoundException,
      );

      expect(jwtTokenService.sign).not.toHaveBeenCalled();
    });

    it('deve lançar InvalidCredentialsException se a senha estiver incorreta', async () => {
      const mockUser = new User('uuid-1', loginInput.email, 'hashed_password');

      // Forçamos a falha na comparação de senha
      jest.spyOn(mockUser, 'comparePassword').mockResolvedValue(false);
      mockUserRepository.findByEmail.mockResolvedValue(mockUser);

      await expect(useCase.execute(loginInput)).rejects.toThrow(
        InvalidCredentialsException,
      );

      expect(jwtTokenService.sign).not.toHaveBeenCalled();
    });

    it('deve propagar erros inesperados do repositório', async () => {
      mockUserRepository.findByEmail.mockRejectedValue(new Error('DB failure'));

      await expect(useCase.execute(loginInput)).rejects.toThrow('DB failure');
    });
  });
});
