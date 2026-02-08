/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Controller,
  Post,
  Body,
  BadRequestException,
  ConflictException,
  HttpCode,
  HttpStatus,
  UseGuards,
  Get,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import {
  RegisterUserUseCase,
  UserAlreadyExistsException,
  InvalidPasswordException,
} from '../../../application/use-cases/register-user.use-case';
import {
  LoginUserUseCase,
  InvalidCredentialsException,
  UserNotFoundException,
} from '../../../application/use-cases/login-user.use-case';
import { RegisterUserDto } from '../../../application/dtos/register-user.dto';
import { LoginUserDto } from '../../../application/dtos/login-user.dto';
import { UserDto } from '../../../application/dtos/user.dto';
import { LoginResponseDto } from '../../../application/dtos/login-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly loginUserUseCase: LoginUserUseCase,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar novo usuário',
    description: 'Cria um novo usuário no sistema com email e senha',
  })
  @ApiBody({
    type: RegisterUserDto,
    description: 'Dados do usuário para registro',
    examples: {
      example1: {
        summary: 'Exemplo de registro válido',
        value: {
          email: 'usuario@example.com',
          password: 'SenhaForte123',
          passwordConfirmation: 'SenhaForte123',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Usuário registrado com sucesso',
    schema: {
      example: {
        success: true,
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'usuario@example.com',
          role: 'USER',
          createdAt: '2024-01-01T00:00:00.000Z',
        },
        message: 'Usuário registrado com sucesso',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Email ou senha inválidos',
  })
  @ApiResponse({
    status: 409,
    description: 'Usuário já existe',
  })
  async register(
    @Body() registerUserDto: RegisterUserDto,
  ): Promise<{ success: boolean; data: UserDto; message: string }> {
    try {
      const user = await this.registerUserUseCase.execute(registerUserDto);

      return {
        success: true,
        data: user,
        message: 'Usuário registrado com sucesso',
      };
    } catch (error) {
      if (error instanceof UserAlreadyExistsException) {
        throw new ConflictException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.CONFLICT,
        });
      }

      if (error instanceof InvalidPasswordException) {
        throw new BadRequestException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.BAD_REQUEST,
        });
      }

      if (error instanceof Error) {
        throw new BadRequestException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.BAD_REQUEST,
        });
      }

      throw new BadRequestException({
        success: false,
        error: 'Erro ao registrar usuário',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Fazer login',
    description: 'Autentica um usuário e retorna um token JWT',
  })
  @ApiBody({
    type: LoginUserDto,
    description: 'Credenciais do usuário',
    examples: {
      example1: {
        summary: 'Exemplo de login válido',
        value: {
          email: 'usuario@example.com',
          password: 'SenhaForte123',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Login realizado com sucesso',
    type: LoginResponseDto,
    schema: {
      example: {
        accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        tokenType: 'Bearer',
        expiresIn: 86400,
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'usuario@example.com',
          role: 'USER',
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Email ou senha inválidos',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuário não encontrado',
  })
  async login(@Body() loginUserDto: LoginUserDto): Promise<LoginResponseDto> {
    try {
      return await this.loginUserUseCase.execute(loginUserDto);
    } catch (error) {
      if (error instanceof UserNotFoundException) {
        throw new BadRequestException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.BAD_REQUEST,
        });
      }

      if (error instanceof InvalidCredentialsException) {
        throw new BadRequestException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.BAD_REQUEST,
        });
      }

      if (error instanceof Error) {
        throw new BadRequestException({
          success: false,
          error: error.message,
          statusCode: HttpStatus.BAD_REQUEST,
        });
      }

      throw new BadRequestException({
        success: false,
        error: 'Erro ao fazer login',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Obter dados do usuário autenticado',
    description: 'Retorna os dados do usuário atualmente autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Dados do usuário',
    type: UserDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Não autenticado',
  })
  getMe(@Request() req): UserDto {
    return {
      id: req.user.userId,
      email: req.user.email,
      role: req.user.role,
      createdAt: new Date(),
    };
  }
}
