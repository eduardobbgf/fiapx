/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Injectable } from '@nestjs/common';
import * as amqp from 'amqplib';

export interface VideoUploadedEvent {
  videoId: string;
  userId: string;
  s3Key: string;
  fileName: string;
}

@Injectable()
export class MessagingService {
  private connection: any;
  private channel: any;
  private readonly EXCHANGE_NAME = 'fiapx.videos';
  private readonly QUEUE_NAME = 'fiapx.videos.processing';
  private readonly ROUTING_KEY = 'video.uploaded';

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

      // Declarar fila
      await this.channel.assertQueue(this.QUEUE_NAME, { durable: true });

      // Vincular fila ao exchange
      await this.channel.bindQueue(
        this.QUEUE_NAME,
        this.EXCHANGE_NAME,
        this.ROUTING_KEY,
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
      this.channel.publish(
        this.EXCHANGE_NAME,
        this.ROUTING_KEY,
        Buffer.from(message),
        { persistent: true },
      );
    } catch (error) {
      console.error('❌ Erro ao publicar evento:', error);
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
