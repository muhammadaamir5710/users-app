import { User } from '../types';

/**
 * Mock user database
 */
const mockUsers: Record<number, User> = {
  1: { id: 1, name: "John Doe", email: "john@example.com" },
  2: { id: 2, name: "Jane Smith", email: "jane@example.com" },
  3: { id: 3, name: "Alice Johnson", email: "alice@example.com" }
};

/**
 * User Service - Simulates database operations
 */
export class UserService {
  private users: Record<number, User>;
  private nextId: number;

  constructor() {
    this.users = { ...mockUsers };
    this.nextId = Math.max(...Object.keys(this.users).map(Number)) + 1;
  }

  /**
   * Simulate database fetch with delay
   */
  async getUserById(id: number): Promise<User | null> {
    // Simulate database latency
    await this.simulateDelay(200);

    const user = this.users[id];
    return user ? { ...user } : null;
  }

  /**
   * Create a new user
   */
  async createUser(name: string, email: string): Promise<User> {
    // Simulate database latency
    await this.simulateDelay(200);

    const newUser: User = {
      id: this.nextId++,
      name,
      email,
    };

    this.users[newUser.id] = newUser;
    return { ...newUser };
  }

  /**
   * Get all users
   */
  async getAllUsers(): Promise<User[]> {
    await this.simulateDelay(200);
    return Object.values(this.users).map(user => ({ ...user }));
  }

  /**
   * Check if user exists
   */
  userExists(id: number): boolean {
    return id in this.users;
  }

  /**
   * Simulate database delay
   */
  private simulateDelay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get total number of users
   */
  getUserCount(): number {
    return Object.keys(this.users).length;
  }
}

