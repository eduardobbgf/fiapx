import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { UserSchema } from '../database/user.schema';
import { UserRepository } from '../database/user.repository';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case';
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case';
import { AuthController } from '../http/controllers/auth.controller';
import { JwtTokenService } from '../auth/jwt.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { JwtAuthGuard } from '../http/guards/jwt-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserSchema]),
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET', 'your-secret-key'),
        signOptions: {
          expiresIn: configService.get('JWT_EXPIRATION', '24h'),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    UserRepository,
    RegisterUserUseCase,
    LoginUserUseCase,
    JwtTokenService,
    JwtStrategy,
    JwtAuthGuard,
  ],
  exports: [UserRepository, JwtTokenService, JwtAuthGuard],
})
export class AuthModule {}
