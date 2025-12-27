/**
 * Asynchronous Request Queue for managing database operations
 * Handles concurrent requests efficiently and prevents duplicate fetches
 */
export class RequestQueue<T> {
  private pendingRequests: Map<string, Promise<T>>;
  private processingQueue: Map<string, Array<(value: T) => void>>;

  constructor() {
    this.pendingRequests = new Map();
    this.processingQueue = new Map();
  }

  /**
   * Process a request with deduplication
   * If a request for the same key is already in progress, wait for it
   * Otherwise, execute the fetcher function
   */
  async process(key: string, fetcher: () => Promise<T>): Promise<T> {
    // Check if request is already pending
    const existingRequest = this.pendingRequests.get(key);
    if (existingRequest) {
      console.log(`[Queue] Request for key "${key}" already in progress, waiting...`);
      return existingRequest;
    }

    // Create new request promise
    const requestPromise = this.executeRequest(key, fetcher);
    this.pendingRequests.set(key, requestPromise);

    try {
      const result = await requestPromise;
      return result;
    } finally {
      // Clean up after request completes
      this.pendingRequests.delete(key);
    }
  }

  /**
   * Execute the actual request
   */
  private async executeRequest(key: string, fetcher: () => Promise<T>): Promise<T> {
    try {
      console.log(`[Queue] Processing request for key "${key}"`);
      const result = await fetcher();
      console.log(`[Queue] Request for key "${key}" completed successfully`);
      return result;
    } catch (error) {
      console.error(`[Queue] Request for key "${key}" failed:`, error);
      throw error;
    }
  }

  /**
   * Check if a request is currently being processed
   */
  isProcessing(key: string): boolean {
    return this.pendingRequests.has(key);
  }

  /**
   * Get number of pending requests
   */
  getPendingCount(): number {
    return this.pendingRequests.size;
  }

  /**
   * Get all pending request keys
   */
  getPendingKeys(): string[] {
    return Array.from(this.pendingRequests.keys());
  }

  /**
   * Clear all pending requests (for testing/cleanup)
   */
  clear(): void {
    this.pendingRequests.clear();
    this.processingQueue.clear();
  }
}

