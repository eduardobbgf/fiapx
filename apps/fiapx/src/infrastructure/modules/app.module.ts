import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { VideoSchema } from '../database/video.schema';
import { VideoModule } from './video.module';
import { JwtStrategy } from '../auth/jwt.strategy';
import { MetricsModule } from '../../metrics/metrics.module';
import { MetricsInterceptor } from '../../metrics/metrics.interceptor';
import { APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST_GATEWAY', 'localhost'),
        port: configService.get('DB_PORT_GATEWAY', 5433),
        username: configService.get('DB_USERNAME_GATEWAY', 'postgres'),
        password: configService.get('DB_PASSWORD_GATEWAY', 'postgres'),
        database: configService.get('DB_NAME_GATEWAY', 'fiapx_gateway'),
        entities: [VideoSchema],
        synchronize: configService.get('NODE_ENV') !== 'production',
        logging: configService.get('NODE_ENV') !== 'production',
      }),
    }),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET', 'your-secret-key'),
        signOptions: {
          expiresIn: configService.get('JWT_EXPIRATION', '24h'),
        },
      }),
    }),
    VideoModule,
    MetricsModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: MetricsInterceptor,
    },
    JwtStrategy,
  ],
})
export class AppModule {}
