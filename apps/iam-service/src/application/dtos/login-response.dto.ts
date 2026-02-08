import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from './user.dto';

export class LoginResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Token JWT de acesso',
    type: String,
  })
  accessToken: string;

  @ApiProperty({
    example: 'Bearer',
    description: 'Tipo de token',
    type: String,
  })
  tokenType: string;

  @ApiProperty({
    example: 3600,
    description: 'Tempo de expiração do token em segundos',
    type: Number,
  })
  expiresIn: number;

  @ApiProperty({
    description: 'Dados do usuário',
    type: UserDto,
  })
  user: UserDto;
}
