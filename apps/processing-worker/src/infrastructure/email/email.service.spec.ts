/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';
import * as nodemailer from 'nodemailer';

// Mock do nodemailer
jest.mock('nodemailer');

describe('EmailService', () => {
  let service: EmailService;
  let mockTransporter: any;

  beforeEach(async () => {
    // Configura o mock do transporter que o nodemailer.createTransport retorna
    mockTransporter = {
      sendMail: jest.fn().mockResolvedValue({ messageId: 'test-id' }),
      verify: jest.fn((cb) => cb(null, true)),
    };

    (nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter);

    const module: TestingModule = await Test.createTestingModule({
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendEmail', () => {
    it('deve chamar o transporter.sendMail com os parâmetros corretos', async () => {
      const options = {
        to: 'user@test.com',
        subject: 'Assunto Teste',
        html: '<h1>Olá</h1>',
      };

      await service.sendEmail(options);

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: options.to,
          subject: options.subject,
          html: options.html,
          from: expect.any(String),
        }),
      );
    });

    it('deve lançar erro se o envio falhar', async () => {
      mockTransporter.sendMail.mockRejectedValue(new Error('SMTP Error'));

      await expect(
        service.sendEmail({ to: 'a@a.com', subject: 'S', html: 'H' }),
      ).rejects.toThrow('SMTP Error');
    });
  });

  describe('sendVideoStatusEmail', () => {
    const baseOptions = {
      userEmail: 'user@test.com',
      videoName: 'aula_node.mp4',
    };

    it('deve formatar email PENDING corretamente', async () => {
      await service.sendVideoStatusEmail({
        ...baseOptions,
        status: 'PENDING',
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('recebido'),
          html: expect.stringContaining('Aguardando processamento'),
        }),
      );
    });

    it('deve formatar email PROCESSING corretamente', async () => {
      await service.sendVideoStatusEmail({
        ...baseOptions,
        status: 'PROCESSING',
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('em processamento'),
          html: expect.stringContaining('pode levar alguns minutos'),
        }),
      );
    });

    it('deve formatar email COMPLETED com link de download', async () => {
      const downloadUrl = 'http://s3.download/video.zip';
      await service.sendVideoStatusEmail({
        ...baseOptions,
        status: 'COMPLETED',
        downloadUrl,
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('sucesso'),
          html: expect.stringContaining(downloadUrl),
        }),
      );
    });

    it('deve formatar email FAILED com mensagem de erro', async () => {
      const error = 'Codec não suportado';
      await service.sendVideoStatusEmail({
        ...baseOptions,
        status: 'FAILED',
        errorMessage: error,
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('Erro'),
          html: expect.stringContaining(error),
        }),
      );
    });
  });
});
