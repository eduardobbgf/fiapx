/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { UploadVideoUseCase } from '../../../application/use-cases/upload-video.use-case';
import { VideoRepository } from '../../database/video.repository';
import { VideoDto } from '../../../application/dtos/video.dto';

@ApiTags('Videos')
@Controller('videos')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('access-token')
export class VideoController {
  constructor(
    private readonly uploadVideoUseCase: UploadVideoUseCase,
    private readonly videoRepository: VideoRepository,
  ) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload de vídeo',
    description: 'Faz upload de um vídeo para processamento',
  })
  @ApiResponse({
    status: 201,
    description: 'Vídeo enviado com sucesso',
    type: VideoDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Arquivo inválido',
  })
  @HttpCode(HttpStatus.CREATED)
  async uploadVideo(
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ): Promise<{ success: boolean; data: VideoDto; message: string }> {
    try {
      const userId = req.user.userId;
      const userEmail = req.user.email;

      const video = await this.uploadVideoUseCase.execute(
        userId,
        userEmail,
        file,
      );

      return {
        success: true,
        data: video,
        message:
          'Vídeo enviado com sucesso e adicionado à fila de processamento',
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: error instanceof Error ? error.message : String(error),
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }
  }

  @Get()
  @ApiOperation({
    summary: 'Listar vídeos do usuário',
    description: 'Retorna a lista de vídeos do usuário autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de vídeos',
    schema: {
      example: {
        success: true,
        data: {
          videos: [],
          total: 0,
          page: 1,
          limit: 10,
        },
      },
    },
  })
  async listVideos(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Request() req,
  ): Promise<{ success: boolean; data: any }> {
    const userId = req.user.userId;
    const { videos, total } = await this.videoRepository.findByUserId(
      userId,
      page,
      limit,
    );

    return {
      success: true,
      data: {
        videos: videos.map((v) => ({
          id: v.id,
          originalFileName: v.originalFileName,
          fileSize: v.fileSize,
          status: v.status,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
        })),
        total,
        page,
        limit,
      },
    };
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Obter detalhes do vídeo',
    description: 'Retorna os detalhes de um vídeo específico',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalhes do vídeo',
    type: VideoDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Vídeo não encontrado',
  })
  async getVideo(
    @Param('id') id: string,
    @Request() req,
  ): Promise<{ success: boolean; data: VideoDto }> {
    const userId = req.user.userId;
    const video = await this.videoRepository.findById(id);

    if (!video || video.userId !== userId) {
      throw new NotFoundException({
        success: false,
        error: 'Vídeo não encontrado',
        statusCode: HttpStatus.NOT_FOUND,
      });
    }

    return {
      success: true,
      data: {
        id: video.id,
        fileName: video.fileName,
        originalFileName: video.originalFileName,
        fileSize: video.fileSize,
        mimeType: video.mimeType,
        status: video.status,
        createdAt: video.createdAt,
        updatedAt: video.updatedAt,
      },
    };
  }
}
