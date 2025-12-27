import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { LRUCache } from './cache/LRUCache';
import { RateLimiter } from './middleware/rateLimiter';
import { RequestQueue } from './queue/RequestQueue';
import { UserService } from './services/userService';
import { PerformanceMonitor } from './monitoring/PerformanceMonitor';
import { User } from './types';

/**
 * Expert-Level Express.js API with Advanced Caching, Rate Limiting, and Asynchronous Processing
 */

// Initialize services
const app = express();
const PORT = process.env.PORT || 3000;

// Initialize components
const userCache = new LRUCache<User>(100, 60); // 100 items max, 60 seconds TTL
const rateLimiter = new RateLimiter(10, 5, 10); // 10 req/min, 5 burst in 10s
const requestQueue = new RequestQueue<User | null>();
const userService = new UserService();
const performanceMonitor = new PerformanceMonitor();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  
  // Store original send function
  const originalSend = res.send;
  
  // Override send function to capture response time
  res.send = function(data: any): Response {
    const responseTime = Date.now() - startTime;
    const isCacheHit = res.getHeader('X-Cache-Status') === 'HIT';
    const isError = res.statusCode >= 400;
    
    performanceMonitor.recordRequest(responseTime, isCacheHit, isError);
    userCache.updateResponseTime(responseTime);
    
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${res.statusCode} - ${responseTime}ms`);
    
    return originalSend.call(this, data);
  };
  
  next();
});

// Apply rate limiting to all routes
app.use(rateLimiter.middleware);

/**
 * GET /users/:id
 * Retrieve user data by ID with caching
 */
app.get('/users/:id', async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id, 10);

    // Validate user ID
    if (isNaN(userId) || userId <= 0) {
      res.status(400).json({
        error: 'Invalid user ID',
        message: 'User ID must be a positive integer',
      });
      return;
    }

    const cacheKey = `user:${userId}`;

    // Check cache first
    const cachedUser = userCache.get(cacheKey);
    if (cachedUser) {
      res.setHeader('X-Cache-Status', 'HIT');
      res.status(200).json({
        data: cachedUser,
        cached: true,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.setHeader('X-Cache-Status', 'MISS');

    // Use request queue to handle concurrent requests efficiently
    const user = await requestQueue.process(cacheKey, async () => {
      // Check cache again inside queue (another request might have populated it)
      const recheck = userCache.get(cacheKey);
      if (recheck) {
        return recheck;
      }

      // Fetch from "database"
      const fetchedUser = await userService.getUserById(userId);
      
      // Cache the result if user exists
      if (fetchedUser) {
        userCache.set(cacheKey, fetchedUser);
      }
      
      return fetchedUser;
    });

    if (!user) {
      res.status(404).json({
        error: 'User not found',
        message: `User with ID ${userId} does not exist`,
        userId,
      });
      return;
    }

    res.status(200).json({
      data: user,
      cached: false,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while fetching user data',
    });
  }
});

/**
 * POST /users
 * Create a new user
 */
app.post('/users', async (req: Request, res: Response) => {
  try {
    const { name, email } = req.body;

    // Validate input
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      res.status(400).json({
        error: 'Invalid input',
        message: 'Name is required and must be a non-empty string',
      });
      return;
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({
        error: 'Invalid input',
        message: 'Valid email is required',
      });
      return;
    }

    // Create user
    const newUser = await userService.createUser(name.trim(), email.trim());

    // Cache the new user
    const cacheKey = `user:${newUser.id}`;
    userCache.set(cacheKey, newUser);

    res.status(201).json({
      data: newUser,
      message: 'User created successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while creating user',
    });
  }
});

/**
 * DELETE /cache
 * Clear entire cache and optionally reset statistics
 * Query parameter: resetStats=true to also reset statistics
 */
app.delete('/cache', (req: Request, res: Response) => {
  try {
    const resetStats = req.query.resetStats === 'true';
    const previousSize = userCache.getSize();
    const previousStats = userCache.getStats();
    
    userCache.clear(resetStats);

    res.status(200).json({
      message: resetStats 
        ? 'Cache and statistics cleared successfully' 
        : 'Cache cleared successfully (statistics preserved)',
      previousSize,
      currentSize: userCache.getSize(),
      statisticsReset: resetStats,
      previousStats: resetStats ? {
        hits: previousStats.hits,
        misses: previousStats.misses,
        totalRequests: previousStats.totalRequests,
      } : undefined,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error clearing cache:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while clearing cache',
    });
  }
});

/**
 * GET /cache-status
 * Get cache statistics and performance metrics
 */
app.get('/cache-status', (_req: Request, res: Response) => {
  try {
    const cacheStats = userCache.getStats();
    const performanceMetrics = performanceMonitor.getMetrics();

    res.status(200).json({
      cache: {
        size: cacheStats.size,
        hits: cacheStats.hits,
        misses: cacheStats.misses,
        totalRequests: cacheStats.totalRequests,
        hitRate: cacheStats.totalRequests > 0 
          ? ((cacheStats.hits / cacheStats.totalRequests) * 100).toFixed(2) + '%'
          : '0%',
        averageResponseTime: cacheStats.averageResponseTime.toFixed(2) + 'ms',
      },
      performance: {
        totalRequests: performanceMetrics.totalRequests,
        averageResponseTime: performanceMetrics.averageResponseTime + 'ms',
        errorRate: performanceMetrics.errorRate + '%',
        cacheHitRate: performanceMetrics.cacheHitRate + '%',
        errors: performanceMetrics.errors,
        uptime: formatUptime(performanceMetrics.uptime),
        responseTimePercentiles: {
          p50: performanceMetrics.p50 + 'ms',
          p95: performanceMetrics.p95 + 'ms',
          p99: performanceMetrics.p99 + 'ms',
        },
      },
      queue: {
        pendingRequests: requestQueue.getPendingCount(),
        pendingKeys: requestQueue.getPendingKeys(),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching cache status:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while fetching cache status',
    });
  }
});

/**
 * GET /metrics
 * Get detailed performance metrics (Prometheus-style endpoint)
 */
app.get('/metrics', (_req: Request, res: Response) => {
  try {
    const metrics = performanceMonitor.getMetrics();
    const cacheStats = userCache.getStats();

    // Simple text format (Prometheus-compatible)
    const metricsText = `
# HELP api_requests_total Total number of API requests
# TYPE api_requests_total counter
api_requests_total ${metrics.totalRequests}

# HELP api_errors_total Total number of errors
# TYPE api_errors_total counter
api_errors_total ${metrics.errors}

# HELP api_response_time_avg Average response time in milliseconds
# TYPE api_response_time_avg gauge
api_response_time_avg ${metrics.averageResponseTime}

# HELP api_response_time_p50 50th percentile response time
# TYPE api_response_time_p50 gauge
api_response_time_p50 ${metrics.p50}

# HELP api_response_time_p95 95th percentile response time
# TYPE api_response_time_p95 gauge
api_response_time_p95 ${metrics.p95}

# HELP api_response_time_p99 99th percentile response time
# TYPE api_response_time_p99 gauge
api_response_time_p99 ${metrics.p99}

# HELP cache_hits_total Total number of cache hits
# TYPE cache_hits_total counter
cache_hits_total ${cacheStats.hits}

# HELP cache_misses_total Total number of cache misses
# TYPE cache_misses_total counter
cache_misses_total ${cacheStats.misses}

# HELP cache_size Current cache size
# TYPE cache_size gauge
cache_size ${cacheStats.size}

# HELP cache_hit_rate Cache hit rate percentage
# TYPE cache_hit_rate gauge
cache_hit_rate ${metrics.cacheHitRate}

# HELP api_uptime_seconds API uptime in seconds
# TYPE api_uptime_seconds counter
api_uptime_seconds ${Math.floor(metrics.uptime / 1000)}
    `.trim();

    res.setHeader('Content-Type', 'text/plain');
    res.status(200).send(metricsText);
  } catch (error) {
    console.error('Error fetching metrics:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while fetching metrics',
    });
  }
});

/**
 * GET /health
 * Health check endpoint
 */
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /
 * API information
 */
app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    name: 'User Data API',
    version: '1.0.0',
    description: 'Expert-level Express.js API with advanced caching, rate limiting, and asynchronous processing',
    endpoints: {
      'GET /users/:id': 'Retrieve user by ID',
      'POST /users': 'Create a new user',
      'DELETE /cache': 'Clear entire cache',
      'GET /cache-status': 'Get cache statistics and performance metrics',
      'GET /metrics': 'Get Prometheus-style metrics',
      'GET /health': 'Health check',
    },
    features: [
      'LRU Cache with 60-second TTL',
      'Rate limiting: 10 req/min with burst capacity of 5 req/10s',
      'Asynchronous request queue with deduplication',
      'Performance monitoring and metrics',
      'Automatic stale cache cleanup',
    ],
  });
});

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Error handler
 */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message || 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Utility function to format uptime
 */
function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d ${hours % 24}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

/**
 * Graceful shutdown
 */
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  userCache.stopBackgroundCleanup();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  userCache.stopBackgroundCleanup();
  process.exit(0);
});

/**
 * Start server
 */
app.listen(PORT, () => {
  console.log('='.repeat(60));
  console.log('🚀 User Data API Server Started');
  console.log('='.repeat(60));
  console.log(`📡 Server running on: http://localhost:${PORT}`);
  console.log(`⏰ Started at: ${new Date().toISOString()}`);
  console.log('='.repeat(60));
  console.log('📋 Available Endpoints:');
  console.log(`   GET    /users/:id      - Retrieve user by ID`);
  console.log(`   POST   /users          - Create a new user`);
  console.log(`   DELETE /cache          - Clear entire cache`);
  console.log(`   GET    /cache-status   - Get cache statistics`);
  console.log(`   GET    /metrics        - Get performance metrics`);
  console.log(`   GET    /health         - Health check`);
  console.log('='.repeat(60));
  console.log('⚙️  Configuration:');
  console.log(`   Cache TTL: 60 seconds`);
  console.log(`   Rate Limit: 10 requests/minute`);
  console.log(`   Burst Capacity: 5 requests/10 seconds`);
  console.log('='.repeat(60));
  console.log('\n✨ Ready to handle requests!\n');
});

export default app;

