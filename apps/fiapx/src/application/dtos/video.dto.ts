import { ApiProperty } from '@nestjs/swagger';

export class VideoDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID único do vídeo',
  })
  id: string;

  @ApiProperty({
    example: 'video-123.mp4',
    description: 'Nome do arquivo armazenado',
  })
  fileName: string;

  @ApiProperty({
    example: 'meu-video.mp4',
    description: 'Nome original do arquivo',
  })
  originalFileName: string;

  @ApiProperty({
    example: 1024000,
    description: 'Tamanho do arquivo em bytes',
  })
  fileSize: number;

  @ApiProperty({
    example: 'video/mp4',
    description: 'Tipo MIME do arquivo',
  })
  mimeType: string;

  @ApiProperty({
    example: 'PENDING',
    description: 'Status do processamento',
    enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
  })
  status: string;

  @ApiProperty({
    example: '2024-01-01T00:00:00.000Z',
    description: 'Data de criação',
  })
  createdAt: Date;

  @ApiProperty({
    example: '2024-01-01T00:05:00.000Z',
    description: 'Data da última atualização',
  })
  updatedAt: Date;
}
