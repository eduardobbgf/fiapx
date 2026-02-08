/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterUserDto {
  @ApiProperty({
    example: 'usuario@example.com',
    description: 'Email do usuário',
    type: String,
  })
  @IsEmail({}, { message: 'Email deve ser válido' })
  email: string;

  @ApiProperty({
    example: 'SenhaForte123',
    description:
      'Senha do usuário (mínimo 8 caracteres, com maiúsculas, minúsculas e números)',
    type: String,
    minLength: 8,
    maxLength: 128,
  })
  @IsString({ message: 'Senha deve ser uma string' })
  @MinLength(8, { message: 'Senha deve ter no mínimo 8 caracteres' })
  @MaxLength(128, { message: 'Senha não pode ter mais de 128 caracteres' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Senha deve conter letras maiúsculas, minúsculas e números',
  })
  password: string;

  @ApiProperty({
    example: 'SenhaForte123',
    description: 'Confirmação da senha',
    type: String,
  })
  @IsString({ message: 'Confirmação de senha deve ser uma string' })
  passwordConfirmation: string;
}
