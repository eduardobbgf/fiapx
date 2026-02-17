/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import {
  MessagingService,
  VideoUploadedEvent,
  VideoProcessedEvent,
} from './messaging.service';
import * as amqp from 'amqplib';

// Mock total do amqplib
jest.mock('amqplib');

describe('MessagingService', () => {
  let service: MessagingService;
  let mockChannel: any;
  let mockConnection: any;

  beforeEach(async () => {
    // Mock do Canal
    mockChannel = {
      assertExchange: jest.fn().mockResolvedValue(undefined),
      assertQueue: jest.fn().mockResolvedValue(undefined),
      bindQueue: jest.fn().mockResolvedValue(undefined),
      publish: jest.fn().mockReturnValue(true),
      close: jest.fn().mockResolvedValue(undefined),
    };

    // Mock da Conexão
    mockConnection = {
      createChannel: jest.fn().mockResolvedValue(mockChannel),
      close: jest.fn().mockResolvedValue(undefined),
    };

    (amqp.connect as jest.Mock).mockResolvedValue(mockConnection);

    const module: TestingModule = await Test.createTestingModule({
      providers: [MessagingService],
    }).compile();

    service = module.get<MessagingService>(MessagingService);
  });

  afterEach(async () => {
    jest.clearAllMocks();
  });

  describe('connect', () => {
    it('deve conectar e configurar exchanges e filas com sucesso', async () => {
      await service.connect();

      expect(amqp.connect).toHaveBeenCalled();
      expect(mockConnection.createChannel).toHaveBeenCalled();

      // Verifica Exchange
      expect(mockChannel.assertExchange).toHaveBeenCalledWith(
        'fiapx.videos',
        'topic',
        { durable: true },
      );

      // Verifica se declarou as duas filas (upload e processed)
      expect(mockChannel.assertQueue).toHaveBeenCalledWith(
        'fiapx.videos.processing',
        { durable: true },
      );
      expect(mockChannel.assertQueue).toHaveBeenCalledWith(
        'fiapx.videos.processed',
        { durable: true },
      );

      // Verifica os binds
      expect(mockChannel.bindQueue).toHaveBeenCalledWith(
        'fiapx.videos.processing',
        'fiapx.videos',
        'video.uploaded',
      );
    });

    it('deve lançar erro se a conexão falhar', async () => {
      (amqp.connect as jest.Mock).mockRejectedValue(new Error('RabbitMQ Down'));
      await expect(service.connect()).rejects.toThrow('RabbitMQ Down');
    });
  });

  describe('publishVideoUploadedEvent', () => {
    it('deve publicar evento de upload com sucesso', async () => {
      await service.connect();

      const event: VideoUploadedEvent = {
        videoId: 'vid-123',
        userId: 'user-456',
        userEmail: 'test@test.com',
        s3Key: 'key/path',
        fileName: 'file.mp4',
        originalFileName: 'video.mp4',
        fileSize: 1000,
        mimeType: 'video/mp4',
      };

      await service.publishVideoUploadedEvent(event);

      expect(mockChannel.publish).toHaveBeenCalledWith(
        'fiapx.videos',
        'video.uploaded',
        expect.any(Buffer),
        { persistent: true },
      );

      // Verifica se o conteúdo do buffer é o JSON do evento
      const bufferSent = mockChannel.publish.mock.calls[0][2];
      expect(JSON.parse(bufferSent.toString())).toEqual(event);
    });
  });

  describe('publishVideoProcessedEvent', () => {
    it('deve publicar evento de processamento concluído', async () => {
      await service.connect();

      const event: VideoProcessedEvent = {
        videoId: 'vid-123',
        userId: 'user-456',
        userEmail: 'test@test.com',
        framesCount: 24,
        status: 'COMPLETED',
        zipKey: 'results.zip',
      };

      await service.publishVideoProcessedEvent(event);

      expect(mockChannel.publish).toHaveBeenCalledWith(
        'fiapx.videos',
        'video.processed',
        expect.any(Buffer),
        { persistent: true },
      );
    });
  });

  describe('disconnect', () => {
    it('deve fechar canal e conexão se existirem', async () => {
      await service.connect();
      await service.disconnect();

      expect(mockChannel.close).toHaveBeenCalled();
      expect(mockConnection.close).toHaveBeenCalled();
    });
  });
});
