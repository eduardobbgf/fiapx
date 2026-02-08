import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { User } from '../../domain/entities/user.entity';
import { UserRepository } from '../../infrastructure/database/user.repository';
import { RegisterUserDto } from '../dtos/register-user.dto';
import { UserDto } from '../dtos/user.dto';

export class UserAlreadyExistsException extends Error {
  constructor(email: string) {
    super(`Usuário com email ${email} já existe`);
    this.name = 'UserAlreadyExistsException';
  }
}

export class InvalidPasswordException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPasswordException';
  }
}

@Injectable()
export class RegisterUserUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(input: RegisterUserDto): Promise<UserDto> {
    this.validateInput(input);

    const existingUser = await this.userRepository.findByEmail(input.email);
    if (existingUser) {
      throw new UserAlreadyExistsException(input.email);
    }

    const userId = uuid();
    const user = await User.create(
      userId,
      input.email,
      input.password,
      'USER',
    );

    const savedUser = await this.userRepository.save(user);

    return this.toUserDto(savedUser);
  }

  private validateInput(input: RegisterUserDto): void {
    if (!input.email || input.email.trim().length === 0) {
      throw new Error('Email é obrigatório');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(input.email)) {
      throw new Error('Email inválido');
    }

    if (!input.password || input.password.length < 8) {
      throw new InvalidPasswordException(
        'Senha deve ter no mínimo 8 caracteres',
      );
    }

    if (input.password.length > 128) {
      throw new InvalidPasswordException('Senha muito longa');
    }

    if (input.password !== input.passwordConfirmation) {
      throw new Error('Senhas não conferem');
    }
  }

  private toUserDto(user: User): UserDto {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
