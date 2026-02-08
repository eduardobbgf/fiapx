import { Test, TestingModule } from '@nestjs/testing';
import {
  LoginUserUseCase,
  InvalidCredentialsException,
  UserNotFoundException,
} from '../login-user.use-case';
import { UserRepository } from '../../../infrastructure/database/user.repository';
import { JwtTokenService } from '../../../infrastructure/auth/jwt.service';
import { LoginUserDto } from '../../dtos/login-user.dto';
import { User } from '../../../domain/entities/user.entity';

describe('LoginUserUseCase', () => {
  let useCase: LoginUserUseCase;
  let userRepository: UserRepository;
  let jwtTokenService: JwtTokenService;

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
          provide: JwtTokenService,
          useValue: {
            sign: jest.fn(),
            getExpirationTime: jest.fn(() => 86400),
          },
        },
      ],
    }).compile();

    useCase = module.get<LoginUserUseCase>(LoginUserUseCase);
    userRepository = module.get<UserRepository>(UserRepository);
    jwtTokenService = module.get<JwtTokenService>(JwtTokenService);
  });

  describe('execute', () => {
    it('deve fazer login com sucesso', async () => {
      const loginUserDto: LoginUserDto = {
        email: 'test@example.com',
        password: 'Password123',
      };

      const user = await User.create(
        '123',
        'test@example.com',
        'Password123',
        'USER',
      );

      jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(user);
      jest.spyOn(jwtTokenService, 'sign').mockReturnValue('token123');

      const result = await useCase.execute(loginUserDto);

      expect(result).toBeDefined();
      expect(result.accessToken).toBe('token123');
      expect(result.tokenType).toBe('Bearer');
      expect(result.user.email).toBe('test@example.com');
    });

    it('deve falhar se usuário não existe', async () => {
      const loginUserDto: LoginUserDto = {
        email: 'nonexistent@example.com',
        password: 'Password123',
      };

      jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(null);

      await expect(useCase.execute(loginUserDto)).rejects.toThrow(
        UserNotFoundException,
      );
    });

    it('deve falhar com senha incorreta', async () => {
      const loginUserDto: LoginUserDto = {
        email: 'test@example.com',
        password: 'WrongPassword123',
      };

      const user = await User.create(
        '123',
        'test@example.com',
        'Password123',
        'USER',
      );

      jest.spyOn(userRepository, 'findByEmail').mockResolvedValue(user);

      await expect(useCase.execute(loginUserDto)).rejects.toThrow(
        InvalidCredentialsException,
      );
    });
  });
});
