import { Injectable } from '@nestjs/common';
import { UserRepository } from '../../infrastructure/database/user.repository';
import { JwtTokenService } from '../../infrastructure/auth/jwt.service';
import { LoginUserDto } from '../dtos/login-user.dto';
import { LoginResponseDto } from '../dtos/login-response.dto';

export class InvalidCredentialsException extends Error {
  constructor() {
    super('Email ou senha inválidos');
    this.name = 'InvalidCredentialsException';
  }
}

export class UserNotFoundException extends Error {
  constructor(email: string) {
    super(`Usuário com email ${email} não encontrado`);
    this.name = 'UserNotFoundException';
  }
}

@Injectable()
export class LoginUserUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtTokenService: JwtTokenService,
  ) {}

  async execute(input: LoginUserDto): Promise<LoginResponseDto> {
    // 1. Buscar usuário pelo email
    const user = await this.userRepository.findByEmail(input.email);

    if (!user) {
      throw new UserNotFoundException(input.email);
    }

    // 2. Validar senha
    const isPasswordValid = await user.comparePassword(input.password);

    if (!isPasswordValid) {
      throw new InvalidCredentialsException();
    }

    // 3. Gerar JWT
    const token = this.jwtTokenService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    // 4. Retornar resposta
    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: this.jwtTokenService.getExpirationTime(),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }
}
