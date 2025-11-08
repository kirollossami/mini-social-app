/* eslint-disable no-undef */
import { connect as _connect, connection } from 'mongoose';

class Database {
  constructor() {
    this.connection = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      const options = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        bufferCommands: false,
        maxPoolSize: 10,
        family: 4 
      };

      const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/mini-social';
      
      console.log('Connecting to MongoDB...');
      
      this.connection = await _connect(MONGODB_URI, options);
      this.isConnected = true;
      
      console.log('MongoDB connected successfully');
      this.setupEventListeners();
      
      return this.connection;
    } catch (error) {
      console.error('MongoDB connection error:', error.message);
      throw error;
    }
  }

  setupEventListeners() {
    connection.on('connected', () => {
      console.log('MongoDB connected');
      this.isConnected = true;
    });

    connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
      this.isConnected = false;
    });

    connection.on('disconnected', () => {
      console.log('MongoDB disconnected');
      this.isConnected = false;
    });

    connection.on('reconnected', () => {
      console.log('... MongoDB reconnected');
      this.isConnected = true;
    });

    // Handle application termination
    process.on('SIGINT', async () => {
      await this.close();
      process.exit(0);
    });
  }

  getStatus() {
    return {
      isConnected: this.isConnected,
      readyState: connection.readyState,
      host: connection.host,
      port: connection.port,
      name: connection.name
    };
  }

  async close() {
    if (this.connection) {
      await connection.close();
      console.log('MongoDB connection closed');
      this.isConnected = false;
    }
  }

  async dropDatabase() {
    if (this.isConnected) {
      await connection.db.dropDatabase();
      console.log('Database is dropped');
    }
  }

  async getStats() {
    if (this.isConnected) {
      try {
        const stats = await connection.db.stats();
        return stats;
      } catch (error) {
        console.error('Error getting database stats:', error);
        return null;
      }
    }
    return null;
  }

  async listCollections() {
    if (this.isConnected) {
      try {
        const collections = await connection.db.listCollections().toArray();
        return collections.map(col => col.name);
      } catch (error) {
        console.error('Error listing collections:', error);
        return [];
      }
    }
    return [];
  }
}

const database = new Database();

export default database;