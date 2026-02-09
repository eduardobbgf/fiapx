/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import {
  MessagingService,
  VideoProcessedEvent,
} from '../../../../processing-worker/src/infrastructure/messaging/messaging.service';
import * as amqp from 'amqplib';

// Mock total do amqplib
jest.mock('amqplib');

describe('MessagingService', () => {
  let service: MessagingService;
  let mockChannel: any;
  let mockConnection: any;

  beforeEach(async () => {
    // Definindo o comportamento do Mock do Canal
    mockChannel = {
      assertExchange: jest.fn().mockResolvedValue(undefined),
      assertQueue: jest.fn().mockResolvedValue(undefined),
      bindQueue: jest.fn().mockResolvedValue(undefined),
      prefetch: jest.fn().mockResolvedValue(undefined),
      publish: jest.fn().mockReturnValue(true),
      consume: jest.fn().mockResolvedValue({ consumerTag: 'abc' }),
      ack: jest.fn(),
      nack: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
    };

    // Definindo o comportamento do Mock da Conexão
    mockConnection = {
      createChannel: jest.fn().mockResolvedValue(mockChannel),
      close: jest.fn().mockResolvedValue(undefined),
    };

    // Forçando o amqp.connect a retornar nossa conexão mockada
    (amqp.connect as jest.Mock).mockResolvedValue(mockConnection);

    const module: TestingModule = await Test.createTestingModule({
      providers: [MessagingService],
    }).compile();

    service = module.get<MessagingService>(MessagingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('connect', () => {
    it('deve conectar e configurar exchanges e filas com sucesso', async () => {
      await service.connect();

      expect(amqp.connect).toHaveBeenCalled();
      expect(mockConnection.createChannel).toHaveBeenCalled();
      expect(mockChannel.assertExchange).toHaveBeenCalledWith(
        'fiapx.videos',
        'topic',
        { durable: true },
      );
      expect(mockChannel.assertQueue).toHaveBeenCalledTimes(2); // UPLOAD e PROCESSED
    });

    it('deve lançar erro se a conexão falhar', async () => {
      (amqp.connect as jest.Mock).mockRejectedValue(
        new Error('Connection Refused'),
      );

      await expect(service.connect()).rejects.toThrow('Connection Refused');
    });
  });

  describe('publishVideoProcessedEvent', () => {
    it('deve publicar uma mensagem se o canal estiver conectado', async () => {
      await service.connect(); // Inicializa o canal mockado

      const event: VideoProcessedEvent = {
        videoId: '123',
        userId: 'user-1',
        taskId: 'task-1',
        framesCount: 10,
        status: 'COMPLETED',
      };

      await service.publishVideoProcessedEvent(event);

      expect(mockChannel.publish).toHaveBeenCalledWith(
        'fiapx.videos',
        'video.processed',
        expect.any(Buffer),
        { persistent: true },
      );
    });

    it('deve lançar erro se o canal não estiver inicializado', async () => {
      const event: any = {};
      await expect(service.publishVideoProcessedEvent(event)).rejects.toThrow(
        'Canal não inicializado',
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
