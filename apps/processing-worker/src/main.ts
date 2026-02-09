import { NestFactory } from '@nestjs/core';
import { AppModule } from './infrastructure/modules/app.module';
import { MessagingService } from './infrastructure/messaging/messaging.service';
import { ProcessVideoUseCase } from './application/use-cases/process-video.use-case';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Conectar ao RabbitMQ
  const messagingService = app.get(MessagingService);
  await messagingService.connect();

  // Consumir eventos de upload
  const processVideoUseCase = app.get(ProcessVideoUseCase);
  await messagingService.consumeVideoUploadedEvents(async (event) => {
    console.log(`\n🎬 Processando vídeo: ${event.fileName}`);
    await processVideoUseCase.execute(event);
  });

  const port = process.env.PORT || 3002;
  await app.listen(port);
  console.log(`⚙️  Processing Worker rodando na porta ${port}`);
}

bootstrap();
