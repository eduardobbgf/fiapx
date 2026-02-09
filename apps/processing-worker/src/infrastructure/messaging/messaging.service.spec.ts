/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import { MessagingService, VideoProcessedEvent } from './messaging.service';
import * as amqp from 'amqplib';

// Mock da biblioteca amqplib
jest.mock('amqplib');

describe('MessagingService (Processamento)', () => {
  let service: MessagingService;
  let mockChannel: any;
  let mockConnection: any;

  beforeEach(async () => {
    // Definindo o comportamento do Canal Mockado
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

    // Definindo o comportamento da Conexão Mockada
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('connect', () => {
    it('deve configurar exchange, filas e bindings corretamente', async () => {
      await service.connect();

      expect(amqp.connect).toHaveBeenCalled();
      expect(mockChannel.assertExchange).toHaveBeenCalledWith(
        'fiapx.videos',
        'topic',
        { durable: true },
      );
      expect(mockChannel.assertQueue).toHaveBeenCalledWith(
        'fiapx.videos.processing',
        { durable: true },
      );
      expect(mockChannel.bindQueue).toHaveBeenCalledTimes(2);
    });
  });

  describe('consumeVideoUploadedEvents', () => {
    it('deve processar mensagem e dar ACK em caso de sucesso', async () => {
      await service.connect();
      const callback = jest.fn().mockResolvedValue(undefined);
      const mockMsg = {
        content: Buffer.from(JSON.stringify({ videoId: '123' })),
      };

      // Simula o recebimento de uma mensagem
      mockChannel.consume.mockImplementation((queue, cb) => {
        cb(mockMsg);
        return Promise.resolve({ consumerTag: 'tag' });
      });

      await service.consumeVideoUploadedEvents(callback);

      expect(callback).toHaveBeenCalledWith({ videoId: '123' });
      expect(mockChannel.ack).toHaveBeenCalledWith(mockMsg);
    });

    it('deve dar NACK sem requeue em caso de erro no processamento', async () => {
      await service.connect();
      const callback = jest.fn().mockRejectedValue(new Error('Falha'));
      const mockMsg = {
        content: Buffer.from(JSON.stringify({ videoId: '123' })),
      };

      mockChannel.consume.mockImplementation((queue, cb) => {
        cb(mockMsg);
        return Promise.resolve({ consumerTag: 'tag' });
      });

      await service.consumeVideoUploadedEvents(callback);

      expect(mockChannel.nack).toHaveBeenCalledWith(mockMsg, false, false);
    });
  });

  describe('publishVideoProcessedEvent', () => {
    it('deve publicar evento de conclusão com persistência', async () => {
      await service.connect();
      const event: VideoProcessedEvent = {
        videoId: 'v1',
        userId: 'u1',
        taskId: 't1',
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
  });
});
