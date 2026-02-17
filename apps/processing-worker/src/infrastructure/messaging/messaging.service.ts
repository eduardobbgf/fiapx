/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import { Injectable } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import * as amqp from 'amqplib';

export interface VideoUploadedEvent {
  videoId: string;
  userId: string;
  userEmail: string;
  s3Key: string;
  fileName: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
}

export interface VideoProcessedEvent {
  videoId: string;
  userId: string;
  userEmail: string;
  taskId?: string;
  framesCount: number;
  zipKey?: string;
  status: 'COMPLETED' | 'FAILED';
  errorMessage?: string;
}

@Injectable()
export class MessagingService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private connection: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private channel: any = null;
  private readonly EXCHANGE_NAME = 'fiapx.videos';
  private readonly UPLOAD_QUEUE = 'fiapx.videos.processing';
  private readonly PROCESSED_QUEUE = 'fiapx.videos.processed';
  private readonly UPLOAD_ROUTING_KEY = 'video.uploaded';
  private readonly PROCESSED_ROUTING_KEY = 'video.processed';

  async connect(): Promise<void> {
    try {
      const rabbitmqUrl =
        process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      this.connection = await amqp.connect(rabbitmqUrl);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      this.channel = await this.connection.createChannel();

      if (!this.channel) {
        throw new Error('Falha ao criar canal');
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.assertExchange(this.EXCHANGE_NAME, 'topic', {
        durable: true,
      });

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.assertQueue(this.UPLOAD_QUEUE, { durable: true });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.assertQueue(this.PROCESSED_QUEUE, { durable: true });

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.bindQueue(
        this.UPLOAD_QUEUE,
        this.EXCHANGE_NAME,
        this.UPLOAD_ROUTING_KEY,
      );
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.bindQueue(
        this.PROCESSED_QUEUE,
        this.EXCHANGE_NAME,
        this.PROCESSED_ROUTING_KEY,
      );

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.prefetch(1);

      console.log('✅ Conectado ao RabbitMQ');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error('❌ Erro ao conectar ao RabbitMQ:', errorMessage);
      throw error;
    }
  }

  async publishVideoUploadedEvent(event: VideoUploadedEvent): Promise<void> {
    try {
      if (!this.channel) {
        throw new Error('Canal não inicializado');
      }

      const message = JSON.stringify(event);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      this.channel.publish(
        this.EXCHANGE_NAME,
        this.UPLOAD_ROUTING_KEY,
        Buffer.from(message),
        { persistent: true },
      );
      console.log(`📤 Evento publicado: video.uploaded (${event.videoId})`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error('❌ Erro ao publicar evento de upload:', errorMessage);
      throw error;
    }
  }

  async consumeVideoUploadedEvents(
    callback: (event: VideoUploadedEvent) => Promise<void>,
  ): Promise<void> {
    try {
      if (!this.channel) {
        throw new Error('Canal não inicializado');
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      await this.channel.consume(
        this.UPLOAD_QUEUE,
        async (msg: any) => {
          if (!msg) {
            return;
          }

          try {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
            const event = JSON.parse(
              msg.content.toString(),
            ) as VideoUploadedEvent;
            console.log(`📨 Evento recebido: ${event.videoId}`);
            await callback(event);
            // ✅ IMPORTANTE: Confirmar a mensagem DEPOIS de processar com sucesso
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
            this.channel?.ack(msg);
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : String(error);
            console.error(`❌ Erro ao processar evento: ${errorMessage}`);
            // ❌ NÃO fazer requeue automático - evita loop infinito
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
            this.channel?.nack(msg, false, false);
          }
        },
        { noAck: false }, // ✅ IMPORTANTE: Desabilitar auto-ack
      );

      console.log(`👂 Aguardando eventos em ${this.UPLOAD_QUEUE}...`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error('❌ Erro ao consumir eventos:', errorMessage);
      throw error;
    }
  }

  async publishVideoProcessedEvent(event: VideoProcessedEvent): Promise<void> {
    try {
      if (!this.channel) {
        throw new Error('Canal não inicializado');
      }

      const message = JSON.stringify(event);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      this.channel.publish(
        this.EXCHANGE_NAME,
        this.PROCESSED_ROUTING_KEY,
        Buffer.from(message),
        { persistent: true },
      );
      console.log(
        `📤 Evento publicado: video.processed (${event.videoId}) - Status: ${event.status}`,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(
        '❌ Erro ao publicar evento de processamento:',
        errorMessage,
      );
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.channel) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        await this.channel.close();
      }
      if (this.connection) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        await this.connection.close();
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error('❌ Erro ao desconectar:', errorMessage);
    }
  }
}
