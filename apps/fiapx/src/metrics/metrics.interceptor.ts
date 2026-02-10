/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from './metrics.service';

/**
 * Interceptor para rastrear todas as requisições HTTP
 *
 * Registra automaticamente:
 * - Método HTTP (GET, POST, etc)
 * - Rota acessada
 * - Status code da resposta
 * - Duração da requisição
 *
 * Uso no AppModule:
 *
 * import { MetricsInterceptor } from './metrics/metrics.interceptor';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_INTERCEPTOR,
 *       useClass: MetricsInterceptor,
 *     },
 *   ],
 * })
 * export class AppModule {}
 */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  private readonly logger = new Logger(MetricsInterceptor.name);

  constructor(private readonly metricsService: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;

    // Extrair rota (remover query params)
    const route = url.split('?')[0];

    // Registrar tempo de início
    const startTime = Date.now();

    return next.handle().pipe(
      tap(
        () => {
          // Sucesso
          const response = context.switchToHttp().getResponse();
          const statusCode = response.statusCode;
          const duration = (Date.now() - startTime) / 1000; // em segundos

          this.metricsService.recordHttpRequest(
            method,
            route,
            statusCode,
            duration,
          );

          this.logger.debug(
            `${method} ${route} - ${statusCode} (${duration.toFixed(3)}s)`,
          );
        },
        (error) => {
          // Erro
          const duration = (Date.now() - startTime) / 1000;
          const statusCode = error.status || 500;

          this.metricsService.recordHttpRequest(
            method,
            route,
            statusCode,
            duration,
          );

          this.logger.error(
            `${method} ${route} - ${statusCode} (${duration.toFixed(3)}s) - ${error.message}`,
          );
        },
      ),
    );
  }
}
