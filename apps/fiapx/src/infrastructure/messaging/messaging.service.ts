/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Injectable } from '@nestjs/common';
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
  framesCount: number;
  zipKey?: string;
  status: 'COMPLETED' | 'FAILED';
  errorMessage?: string;
}

@Injectable()
export class MessagingService {
  private connection: any;
  private channel: any;
  private readonly EXCHANGE_NAME = 'fiapx.videos';
  private readonly UPLOAD_QUEUE_NAME = 'fiapx.videos.processing';
  private readonly UPLOAD_ROUTING_KEY = 'video.uploaded';
  private readonly PROCESSED_QUEUE_NAME = 'fiapx.videos.processed';
  private readonly PROCESSED_ROUTING_KEY = 'video.processed';

  async connect(): Promise<void> {
    try {
      const rabbitmqUrl =
        process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      this.connection = await amqp.connect(rabbitmqUrl);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      this.channel = await this.connection.createChannel();

      // Declarar exchange
      await this.channel.assertExchange(this.EXCHANGE_NAME, 'topic', {
        durable: true,
      });

      // Declarar fila de upload
      await this.channel.assertQueue(this.UPLOAD_QUEUE_NAME, {
        durable: true,
      });

      // Vincular fila de upload ao exchange
      await this.channel.bindQueue(
        this.UPLOAD_QUEUE_NAME,
        this.EXCHANGE_NAME,
        this.UPLOAD_ROUTING_KEY,
      );

      // Declarar fila de processamento concluído
      await this.channel.assertQueue(this.PROCESSED_QUEUE_NAME, {
        durable: true,
      });

      // Vincular fila de processamento ao exchange
      await this.channel.bindQueue(
        this.PROCESSED_QUEUE_NAME,
        this.EXCHANGE_NAME,
        this.PROCESSED_ROUTING_KEY,
      );

      console.log('✅ Conectado ao RabbitMQ');
    } catch (error) {
      console.error('❌ Erro ao conectar ao RabbitMQ:', error);
      throw error;
    }
  }

  async publishVideoUploadedEvent(event: VideoUploadedEvent): Promise<void> {
    try {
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
      console.error('❌ Erro ao publicar evento de upload:', error);
      throw error;
    }
  }

  async publishVideoProcessedEvent(event: VideoProcessedEvent): Promise<void> {
    try {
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
      console.error('❌ Erro ao publicar evento de processamento:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
  }
}
