/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface VideoStatusEmailOptions {
  userEmail: string;
  videoName: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  errorMessage?: string;
  downloadUrl?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    this.transporter.verify((error) => {
      if (error) {
        this.logger.error('Email service connection failed:', error);
      } else {
        this.logger.log('Email service connected successfully');
      }
    });
  }

  async sendEmail(options: EmailOptions): Promise<void> {
    try {
      const mailOptions = {
        from: process.env.SMTP_FROM || 'noreply@fiapx.com',
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html,
      };

      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`Email sent successfully: ${info.messageId}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${options.to}:`, error);
      throw error;
    }
  }

  async sendVideoStatusEmail(options: VideoStatusEmailOptions): Promise<void> {
    const { userEmail, videoName, status, errorMessage, downloadUrl } = options;

    let subject = '';
    let html = '';

    switch (status) {
      case 'PENDING':
        subject = `📹 Vídeo "${videoName}" recebido`;
        html = this.getHtmlPending(videoName);
        break;

      case 'PROCESSING':
        subject = `⚙️ Vídeo "${videoName}" em processamento`;
        html = this.getHtmlProcessing(videoName);
        break;

      case 'COMPLETED':
        subject = `✅ Vídeo "${videoName}" processado com sucesso!`;
        html = this.getHtmlCompleted(videoName, downloadUrl);
        break;

      case 'FAILED':
        subject = `❌ Erro ao processar vídeo "${videoName}"`;
        html = this.getHtmlFailed(videoName, errorMessage);
        break;
    }

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  private getHtmlPending(videoName: string): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #007bff; color: white; padding: 20px; text-align: center; border-radius: 5px; }
            .content { padding: 20px; background-color: #f9f9f9; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>📹 Vídeo Recebido</h1>
            </div>
            <div class="content">
              <p>Olá,</p>
              <p>Seu vídeo <strong>"${videoName}"</strong> foi recebido com sucesso!</p>
              <p>Estamos processando seu vídeo. Você receberá um email quando o processamento estiver completo.</p>
              <p><strong>Status:</strong> ⏳ Aguardando processamento</p>
            </div>
            <div class="footer">
              <p>© 2024 FIAP X - Sistema de Processamento de Vídeos</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private getHtmlProcessing(videoName: string): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #ffc107; color: black; padding: 20px; text-align: center; border-radius: 5px; }
            .content { padding: 20px; background-color: #f9f9f9; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>⚙️ Processando Vídeo</h1>
            </div>
            <div class="content">
              <p>Olá,</p>
              <p>Seu vídeo <strong>"${videoName}"</strong> está sendo processado.</p>
              <p>Este processo pode levar alguns minutos dependendo do tamanho do vídeo.</p>
              <p><strong>Status:</strong> 🔄 Em processamento</p>
            </div>
            <div class="footer">
              <p>© 2024 FIAP X - Sistema de Processamento de Vídeos</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private getHtmlCompleted(videoName: string, downloadUrl?: string): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #28a745; color: white; padding: 20px; text-align: center; border-radius: 5px; }
            .content { padding: 20px; background-color: #f9f9f9; border-radius: 5px; margin-top: 20px; }
            .button { display: inline-block; background-color: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 10px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Vídeo Processado!</h1>
            </div>
            <div class="content">
              <p>Olá,</p>
              <p>Seu vídeo <strong>"${videoName}"</strong> foi processado com sucesso!</p>
              <p>Os frames foram extraídos e compactados em um arquivo ZIP.</p>
              <p><strong>Status:</strong> ✅ Concluído</p>
              ${downloadUrl ? `<a href="${downloadUrl}" class="button">📥 Baixar Resultado</a>` : ''}
            </div>
            <div class="footer">
              <p>© 2024 FIAP X - Sistema de Processamento de Vídeos</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private getHtmlFailed(videoName: string, errorMessage?: string): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #dc3545; color: white; padding: 20px; text-align: center; border-radius: 5px; }
            .content { padding: 20px; background-color: #f9f9f9; border-radius: 5px; margin-top: 20px; }
            .error { background-color: #f8d7da; color: #721c24; padding: 10px; border-radius: 5px; margin-top: 10px; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>❌ Erro no Processamento</h1>
            </div>
            <div class="content">
              <p>Olá,</p>
              <p>Infelizmente, ocorreu um erro ao processar seu vídeo <strong>"${videoName}"</strong>.</p>
              ${errorMessage ? `<div class="error"><strong>Erro:</strong> ${errorMessage}</div>` : ''}
              <p><strong>Status:</strong> ❌ Falha</p>
              <p>Por favor, tente novamente ou entre em contato com o suporte.</p>
            </div>
            <div class="footer">
              <p>© 2024 FIAP X - Sistema de Processamento de Vídeos</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}
