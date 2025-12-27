import { PerformanceMetrics } from '../types';

/**
 * Performance Monitoring System
 * Tracks API performance metrics over time
 */
export class PerformanceMonitor {
  private metrics: PerformanceMetrics;
  private responseTimes: number[];
  private maxResponseTimeSamples: number;
  private startTime: number;

  constructor(maxSamples: number = 1000) {
    this.metrics = {
      totalRequests: 0,
      totalResponseTime: 0,
      errors: 0,
      cacheHits: 0,
      cacheMisses: 0,
    };
    this.responseTimes = [];
    this.maxResponseTimeSamples = maxSamples;
    this.startTime = Date.now();
  }

  /**
   * Record a request
   */
  recordRequest(responseTime: number, isCacheHit: boolean, isError: boolean = false): void {
    this.metrics.totalRequests++;
    this.metrics.totalResponseTime += responseTime;

    if (isCacheHit) {
      this.metrics.cacheHits++;
    } else {
      this.metrics.cacheMisses++;
    }

    if (isError) {
      this.metrics.errors++;
    }

    // Store response time for percentile calculations
    this.responseTimes.push(responseTime);
    if (this.responseTimes.length > this.maxResponseTimeSamples) {
      this.responseTimes.shift();
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics & {
    averageResponseTime: number;
    uptime: number;
    errorRate: number;
    cacheHitRate: number;
    p50: number;
    p95: number;
    p99: number;
  } {
    const averageResponseTime = this.metrics.totalRequests > 0
      ? this.metrics.totalResponseTime / this.metrics.totalRequests
      : 0;

    const errorRate = this.metrics.totalRequests > 0
      ? (this.metrics.errors / this.metrics.totalRequests) * 100
      : 0;

    const cacheHitRate = (this.metrics.cacheHits + this.metrics.cacheMisses) > 0
      ? (this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses)) * 100
      : 0;

    const uptime = Date.now() - this.startTime;

    return {
      ...this.metrics,
      averageResponseTime: Math.round(averageResponseTime * 100) / 100,
      uptime,
      errorRate: Math.round(errorRate * 100) / 100,
      cacheHitRate: Math.round(cacheHitRate * 100) / 100,
      p50: this.calculatePercentile(50),
      p95: this.calculatePercentile(95),
      p99: this.calculatePercentile(99),
    };
  }

  /**
   * Calculate percentile from response times
   */
  private calculatePercentile(percentile: number): number {
    if (this.responseTimes.length === 0) return 0;

    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return Math.round(sorted[index] * 100) / 100;
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics = {
      totalRequests: 0,
      totalResponseTime: 0,
      errors: 0,
      cacheHits: 0,
      cacheMisses: 0,
    };
    this.responseTimes = [];
    this.startTime = Date.now();
  }

  /**
   * Get formatted metrics report
   */
  getReport(): string {
    const metrics = this.getMetrics();
    const uptimeSeconds = Math.floor(metrics.uptime / 1000);
    const uptimeMinutes = Math.floor(uptimeSeconds / 60);
    const uptimeHours = Math.floor(uptimeMinutes / 60);

    return `
=== Performance Metrics Report ===
Uptime: ${uptimeHours}h ${uptimeMinutes % 60}m ${uptimeSeconds % 60}s
Total Requests: ${metrics.totalRequests}
Errors: ${metrics.errors} (${metrics.errorRate}%)
Cache Hit Rate: ${metrics.cacheHitRate}%
Average Response Time: ${metrics.averageResponseTime}ms
Response Time Percentiles:
  - P50: ${metrics.p50}ms
  - P95: ${metrics.p95}ms
  - P99: ${metrics.p99}ms
===================================
    `.trim();
  }
}

