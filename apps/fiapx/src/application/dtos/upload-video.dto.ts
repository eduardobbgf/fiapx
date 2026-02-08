import { ApiProperty } from '@nestjs/swagger';

export class UploadVideoDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Arquivo de vídeo',
  })
  file: Express.Multer.File;
}
