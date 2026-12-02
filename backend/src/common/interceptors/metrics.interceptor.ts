import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { MetricsService } from '../metrics/metrics.service';

/** Comptabilise les requetes HTTP servies (metriques Prometheus). */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<{ method?: string; route?: { path?: string } }>();
    const startedAt = Date.now();
    this.metrics.recordHttpRequest();

    return next.handle().pipe(
      tap({
        next: () => this.record(request, startedAt, 'success'),
        error: () => this.record(request, startedAt, 'error'),
      }),
    );
  }

  private record(
    request: { method?: string; route?: { path?: string } },
    startedAt: number,
    outcome: 'success' | 'error',
  ): void {
    const route = request.route?.path ?? 'unknown';
    this.metrics.increment('dws_http_requests', {
      method: request.method ?? 'GET',
      route,
      outcome,
    });
    this.metrics.set(
      'dws_http_request_duration_ms',
      Date.now() - startedAt,
      { route },
      'Duree de la derniere requete par route',
    );
  }
}
