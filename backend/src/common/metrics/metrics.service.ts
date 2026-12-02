import { Injectable } from '@nestjs/common';

type Labels = Record<string, string>;

const labelKey = (labels: Labels): string =>
  Object.keys(labels)
    .sort()
    .map((key) => `${key}="${labels[key].replace(/"/g, '')}"`)
    .join(',');

interface MetricSeries {
  name: string;
  type: 'counter' | 'gauge';
  help: string;
  values: Map<string, number>;
}

/**
 * Registre de metriques applicatives (format Prometheus), sans dependance externe.
 * Les compteurs sont incrementes par le moteur de scraping et les modules metier.
 */
@Injectable()
export class MetricsService {
  private readonly series = new Map<string, MetricSeries>();
  private readonly startedAt = Date.now();
  private httpRequests = 0;

  private definition(name: string, type: 'counter' | 'gauge', help: string): MetricSeries {
    let metric = this.series.get(name);
    if (!metric) {
      metric = { name, type, help, values: new Map() };
      this.series.set(name, metric);
    }
    return metric;
  }

  increment(name: string, labels: Labels = {}, help = 'Compteur applicatif', value = 1): void {
    const metric = this.definition(name, 'counter', help);
    const key = labelKey(labels);
    metric.values.set(key, (metric.values.get(key) ?? 0) + value);
  }

  set(name: string, value: number, labels: Labels = {}, help = 'Jauge applicative'): void {
    const metric = this.definition(name, 'gauge', help);
    metric.values.set(labelKey(labels), value);
  }

  recordHttpRequest(): void {
    this.httpRequests += 1;
  }

  get totalHttpRequests(): number {
    return this.httpRequests;
  }

  get uptimeSeconds(): number {
    return Math.floor((Date.now() - this.startedAt) / 1000);
  }

  /** Rendu au format texte Prometheus. */
  render(): string {
    const memory = process.memoryUsage();
    this.set('dws_uptime_seconds', this.uptimeSeconds, {}, "Duree de fonctionnement");
    this.set('dws_memory_rss_bytes', memory.rss, {}, 'Memoire residente');
    this.set('dws_memory_heap_used_bytes', memory.heapUsed, {}, 'Heap V8 utilisee');
    this.set('dws_http_requests_total', this.httpRequests, {}, 'Requetes HTTP servies');

    const lines: string[] = [];
    for (const metric of this.series.values()) {
      lines.push(`# HELP ${metric.name} ${metric.help}`);
      lines.push(`# TYPE ${metric.name} ${metric.type}`);
      for (const [labels, value] of metric.values) {
        lines.push(`${metric.name}${labels ? `{${labels}}` : ''} ${value}`);
      }
    }
    return `${lines.join('\n')}\n`;
  }

  snapshot(): Record<string, number> {
    const snapshot: Record<string, number> = {
      uptimeSeconds: this.uptimeSeconds,
      httpRequests: this.httpRequests,
    };
    for (const metric of this.series.values()) {
      for (const [labels, value] of metric.values) {
        snapshot[`${metric.name}${labels ? `{${labels}}` : ''}`] = value;
      }
    }
    return snapshot;
  }

  reset(): void {
    this.series.clear();
    this.httpRequests = 0;
  }
}
