import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProcessingTaskSchema } from '../database/processing-task.schema';
import { ProcessingModule } from './processing.module';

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
        host: configService.get('DB_HOST_PROCESSING', 'localhost'),
        port: configService.get('DB_PORT_PROCESSING', 5434),
        username: configService.get('DB_USERNAME_PROCESSING', 'postgres'),
        password: configService.get('DB_PASSWORD_PROCESSING', 'postgres'),
        database: configService.get('DB_NAME_PROCESSING', 'fiapx_processing'),
        entities: [ProcessingTaskSchema],
        synchronize: configService.get('NODE_ENV') !== 'production',
        logging: configService.get('NODE_ENV') !== 'production',
      }),
    }),
    ProcessingModule,
  ],
})
export class AppModule {}
