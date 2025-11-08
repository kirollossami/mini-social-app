/* eslint-disable no-undef */
import { connect, getStatus, connection, getStats, listCollections, isConnected } from './database';
import { connection as _connection } from 'mongoose';

class DBHelper {
  // Database connection with retry logic
  static async initializeWithRetry(maxRetries = 3, retryDelay = 5000) {
    let retries = 0;
    
    while (retries < maxRetries) {
      try {
        await connect();
        console.log(`Database connected successfully on attempt ${retries + 1}`);
        return true;
      } catch (error) {
        retries++;
        console.error(`❌ Connection attempt ${retries}/${maxRetries} failed:`, error.message);
        
        if (retries < maxRetries) {
          console.log(`Retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        } else {
          console.error('Failed to connect to MongoDB after all retries');
          throw error;
        }
      }
    }
  }

  // Check if database connection is healthy
  static async healthCheck() {
    try {
      const status = getStatus();
      
      if (!status.isConnected) {
        return {
          healthy: false,
          message: 'Database not connected',
          status: status
        };
      }

      // Execute a simple ping command to verify connection
      const db = connection.connection.db;
      await db.command({ ping: 1 });
      
      return {
        healthy: true,
        message: 'Database connection is healthy',
        status: status
      };
    } catch (error) {
      return {
        healthy: false,
        message: 'Database health check failed',
        error: error.message,
        status: getStatus()
      };
    }
  }

  // Get database information
  static async getInfo() {
    try {
      const status = getStatus();
      const stats = await getStats();
      const collections = await listCollections();

      return {
        status: status,
        stats: stats,
        collections: collections,
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error getting database info:', error);
      throw error;
    }
  }

  // Clear all data from collections
  static async clearDatabase() {
    if (!isConnected) {
      throw new Error('Database not connected');
    }

    try {
      const collections = await listCollections();
      
      for (const collectionName of collections) {
        const collection = _connection.db.collection(collectionName);
        await collection.deleteMany({});
        console.log(`Cleared collection: ${collectionName}`);
      }
      
      console.log('Database cleared successfully');
      return true;
    } catch (error) {
      console.error('Error clearing database:', error);
      throw error;
    }
  }

  // Create indexes for better performance
  static async createIndexes() {
    if (!isConnected) {
      throw new Error('Database not connected');
    }

    try {
      // User indexes
      await _connection.db.collection('users').createIndexes([
        { 
          key: { email: 1 }, 
          unique: true,
          name: 'email_unique'
        },
        { 
          key: { name: 'text' },
          name: 'name_text'
        }
      ]);
      
      // Post indexes
      await _connection.db.collection('posts').createIndexes([
        { 
          key: { author: 1, createdAt: -1 },
          name: 'author_createdAt'
        },
        { 
          key: { content: 'text' },
          name: 'content_text'
        },
        { 
          key: { likes: -1 },
          name: 'likes_desc'
        }
      ]);
      
      // Comment indexes
      await _connection.db.collection('comments').createIndexes([
        { 
          key: { post: 1, createdAt: -1 },
          name: 'post_createdAt'
        },
        { 
          key: { author: 1 },
          name: 'author'
        }
      ]);
      
      console.log('Database indexes created successfully');
      return true;
    } catch (error) {
      console.error('Error creating indexes:', error);
      throw error;
    }
  }

  // Get collection statistics
  static async getCollectionStats(collectionName) {
    if (!isConnected) {
      throw new Error('Database not connected');
    }

    try {
      const collection = _connection.db.collection(collectionName);
      const stats = await collection.stats();
      const count = await collection.countDocuments();
      
      return {
        name: collectionName,
        count: count,
        size: stats.size,
        storageSize: stats.storageSize,
        indexes: stats.nindexes
      };
    } catch (error) {
      console.error(`Error getting stats for collection ${collectionName}:`, error);
      return null;
    }
  }
}

export default DBHelper;