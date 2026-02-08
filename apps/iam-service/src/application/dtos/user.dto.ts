import { ApiProperty } from '@nestjs/swagger';

export class UserDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID único do usuário',
    type: String,
  })
  id: string;

  @ApiProperty({
    example: 'usuario@example.com',
    description: 'Email do usuário',
    type: String,
  })
  email: string;

  @ApiProperty({
    example: 'USER',
    description: 'Role do usuário (USER ou ADMIN)',
    enum: ['USER', 'ADMIN'],
    type: String,
  })
  role: 'USER' | 'ADMIN';

  @ApiProperty({
    example: '2024-01-01T00:00:00.000Z',
    description: 'Data de criação do usuário',
    type: Date,
  })
  createdAt: Date;
}
