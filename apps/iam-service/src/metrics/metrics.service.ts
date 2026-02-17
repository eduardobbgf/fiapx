/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import {
  Counter,
  Gauge,
  Histogram,
  register,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly httpRequestsTotal = new Counter({
    name: 'http_requests_total',
    help: 'Total de requisições HTTP',
    labelNames: ['method', 'route', 'status_code'],
  });

  /**
   * Histograma de latência HTTP
   * Labels: method, route
   * Buckets: 0.1s, 0.5s, 1s, 2s, 5s, 10s
   */
  private readonly httpRequestDurationSeconds = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duração das requisições HTTP em segundos',
    labelNames: ['method', 'route'],
    buckets: [0.1, 0.5, 1, 2, 5, 10],
  });

  /**
   * Contador de erros HTTP
   * Labels: method, route, error_type
   */
  private readonly httpErrorsTotal = new Counter({
    name: 'http_errors_total',
    help: 'Total de erros HTTP',
    labelNames: ['method', 'route', 'error_type'],
  });

  // ==================== MÉTRICAS DE PROCESSAMENTO ====================

  /**
   * Contador de vídeos processados
   * Labels: status (COMPLETED, FAILED)
   */
  private readonly videosProcessedTotal = new Counter({
    name: 'videos_processed_total',
    help: 'Total de vídeos processados',
    labelNames: ['status'],
  });

  /**
   * Histograma de tempo de processamento
   * Labels: video_format
   * Buckets: 10s, 30s, 60s, 300s, 600s, 1800s
   */
  private readonly videoProcessingDurationSeconds = new Histogram({
    name: 'video_processing_duration_seconds',
    help: 'Duração do processamento de vídeo em segundos',
    labelNames: ['video_format'],
    buckets: [10, 30, 60, 300, 600, 1800],
  });

  /**
   * Gauge de vídeos em processamento
   */
  private readonly videosProcessingGauge = new Gauge({
    name: 'videos_processing',
    help: 'Número de vídeos em processamento',
  });

  /**
   * Gauge de tamanho médio de vídeo
   */
  private readonly videoAverageSizeBytes = new Gauge({
    name: 'video_average_size_bytes',
    help: 'Tamanho médio de vídeo em bytes',
  });

  // ==================== MÉTRICAS DE SAÚDE ====================

  /**
   * Gauge de saúde do banco de dados
   * 1 = UP, 0 = DOWN
   */
  private readonly databaseHealthGauge = new Gauge({
    name: 'database_health',
    help: 'Saúde do banco de dados (1=UP, 0=DOWN)',
  });

  /**
   * Gauge de saúde do RabbitMQ
   * 1 = UP, 0 = DOWN
   */
  private readonly rabbitmqHealthGauge = new Gauge({
    name: 'rabbitmq_health',
    help: 'Saúde do RabbitMQ (1=UP, 0=DOWN)',
  });

  /**
   * Gauge de saúde do S3/MinIO
   * 1 = UP, 0 = DOWN
   */
  private readonly storageHealthGauge = new Gauge({
    name: 'storage_health',
    help: 'Saúde do Storage S3/MinIO (1=UP, 0=DOWN)',
  });

  /**
   * Gauge de saúde do SMTP
   * 1 = UP, 0 = DOWN
   */
  private readonly smtpHealthGauge = new Gauge({
    name: 'smtp_health',
    help: 'Saúde do SMTP (1=UP, 0=DOWN)',
  });

  /**
   * Gauge de saúde do FFmpeg
   * 1 = UP, 0 = DOWN
   */
  private readonly ffmpegHealthGauge = new Gauge({
    name: 'ffmpeg_health',
    help: 'Saúde do FFmpeg (1=UP, 0=DOWN)',
  });

  // ==================== MÉTRICAS DE FILA ====================

  /**
   * Gauge de mensagens na fila
   * Labels: queue_name
   */
  private readonly queueMessagesGauge = new Gauge({
    name: 'queue_messages',
    help: 'Número de mensagens na fila',
    labelNames: ['queue_name'],
  });

  /**
   * Contador de mensagens processadas
   * Labels: queue_name, status
   */
  private readonly queueMessagesProcessedTotal = new Counter({
    name: 'queue_messages_processed_total',
    help: 'Total de mensagens processadas da fila',
    labelNames: ['queue_name', 'status'],
  });

  // ==================== MÉTRICAS DE EMAIL ====================

  /**
   * Contador de emails enviados
   * Labels: status (SENT, FAILED), email_type
   */
  private readonly emailsSentTotal = new Counter({
    name: 'emails_sent_total',
    help: 'Total de emails enviados',
    labelNames: ['status', 'email_type'],
  });

  /**
   * Histograma de tempo de envio de email
   * Labels: email_type
   */
  private readonly emailSendDurationSeconds = new Histogram({
    name: 'email_send_duration_seconds',
    help: 'Duração do envio de email em segundos',
    labelNames: ['email_type'],
    buckets: [0.1, 0.5, 1, 2, 5],
  });

  constructor() {
    // Coletar métricas padrão do Node.js
    collectDefaultMetrics({ register });
  }

  // ==================== MÉTODOS HTTP ====================

  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    duration: number,
  ): void {
    this.httpRequestsTotal.labels(method, route, statusCode.toString()).inc();
    this.httpRequestDurationSeconds.labels(method, route).observe(duration);

    if (statusCode >= 400) {
      this.httpErrorsTotal.labels(method, route, `HTTP_${statusCode}`).inc();
    }
  }

  // ==================== MÉTODOS DE PROCESSAMENTO ====================

  recordVideoProcessingStart(): void {
    this.videosProcessingGauge.inc();
  }

  recordVideoProcessingEnd(
    status: 'COMPLETED' | 'FAILED',
    duration: number,
    format: string = 'mp4',
  ): void {
    this.videosProcessedTotal.labels(status).inc();
    this.videoProcessingDurationSeconds.labels(format).observe(duration);
    this.videosProcessingGauge.dec();
  }

  setVideoAverageSize(sizeBytes: number): void {
    this.videoAverageSizeBytes.set(sizeBytes);
  }

  // ==================== MÉTODOS DE SAÚDE ====================

  setDatabaseHealth(isHealthy: boolean): void {
    this.databaseHealthGauge.set(isHealthy ? 1 : 0);
  }

  setRabbitMQHealth(isHealthy: boolean): void {
    this.rabbitmqHealthGauge.set(isHealthy ? 1 : 0);
  }

  setStorageHealth(isHealthy: boolean): void {
    this.storageHealthGauge.set(isHealthy ? 1 : 0);
  }

  setSMTPHealth(isHealthy: boolean): void {
    this.smtpHealthGauge.set(isHealthy ? 1 : 0);
  }

  setFFmpegHealth(isHealthy: boolean): void {
    this.ffmpegHealthGauge.set(isHealthy ? 1 : 0);
  }

  // ==================== MÉTODOS DE FILA ====================

  setQueueMessages(queueName: string, count: number): void {
    this.queueMessagesGauge.labels(queueName).set(count);
  }

  recordQueueMessageProcessed(
    queueName: string,
    status: 'SUCCESS' | 'FAILED',
  ): void {
    this.queueMessagesProcessedTotal.labels(queueName, status).inc();
  }

  // ==================== MÉTODOS DE EMAIL ====================

  recordEmailSent(
    status: 'SENT' | 'FAILED',
    emailType: string,
    duration: number,
  ): void {
    this.emailsSentTotal.labels(status, emailType).inc();
    this.emailSendDurationSeconds.labels(emailType).observe(duration);
  }

  // ==================== MÉTODO PARA OBTER MÉTRICAS ====================

  /**
   * Retorna todas as métricas em formato Prometheus
   */
  async getMetrics(): Promise<string> {
    return register.metrics();
  }
}
