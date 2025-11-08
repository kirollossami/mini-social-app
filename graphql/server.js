/* eslint-disable react-hooks/rules-of-hooks */
/* eslint-disable no-unused-vars */
/* eslint-disable no-undef */
import { ApolloServer } from 'apollo-server-express';
import { ApolloServerPluginDrainHttpServer } from 'apollo-server-core';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/lib/use/ws';
import { createServer } from 'http';

import typeDefs from './schema';
import resolvers from './resolvers';
import { findById } from '../models/User';

class GraphQLServer {
  constructor(app) {
    this.app = app;
    this.httpServer = createServer(app);
    this.schema = makeExecutableSchema({ typeDefs, resolvers });
    this.apolloServer = null;
    this.wsServer = null;
  }

  async createContext({ req, connection }) {
    if (connection) {
      return connection.context;
    }

    const context = {
      user: null,
      token: null
    };

    try {
      const token = req.headers.authorization || '';
      context.token = token;

      if (token) {
        const user = await this.authenticateToken(token);
        context.user = user;
      }
    } catch (error) {
      console.log('GraphQL context error:', error.message);
    }

    return context;
  }

  async authenticateToken(token) {
    try {
      const jwt = require('jsonwebtoken');
      const cleanToken = token.replace('Bearer ', '');
      
      if (!cleanToken) {
        return null;
      }

      const decoded = jwt.verify(cleanToken, process.env.JWT_SECRET || 'fallback_secret');
      const user = await findById(decoded.userId).select('-password');
      
      return user;
    } catch (error) {
      console.error('Token verification failed:', error.message);
      return null;
    }
  }

  setupWebSocketServer() {
    try {
      this.wsServer = new WebSocketServer({
        server: this.httpServer,
        path: '/graphql',
      });

      const serverCleanup = useServer(
        {
          schema: this.schema,
          context: async (ctx) => {
            try {
              const token = ctx.connectionParams?.authorization || '';
              let user = null;

              if (token) {
                user = await this.authenticateToken(token);
              }

              return { user, token };
            } catch (error) {
              console.error('WebSocket context error:', error);
              return { user: null, token: null };
            }
          },
          onConnect: async (ctx) => {
            console.log('✅ GraphQL WebSocket connected');
          },
          onDisconnect: (ctx) => {
            console.log('🔌 GraphQL WebSocket disconnected');
          },
          onError: (ctx, error) => {
            console.error('❌ GraphQL WebSocket error:', error);
          }
        },
        this.wsServer
      );

      return serverCleanup;
    } catch (error) {
      console.error('Failed to setup WebSocket server:', error);
      throw error;
    }
  }

  createApolloServer(serverCleanup) {
    return new ApolloServer({
      schema: this.schema,
      context: this.createContext.bind(this),
      plugins: [
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),
        {
          async serverWillStart() {
            return {
              async drainServer() {
                if (serverCleanup) {
                  await serverCleanup.dispose();
                }
              },
            };
          },
        },
        this.requestLoggerPlugin(),
        this.errorHandlingPlugin(),
      ],
      introspection: process.env.NODE_ENV !== 'production',
      playground: process.env.NODE_ENV !== 'production',
      formatError: (error) => {
        console.error('GraphQL Error:', {
          message: error.message,
          path: error.path,
          code: error.extensions?.code,
          stack: process.env.NODE_ENV !== 'production' ? error.stack : undefined
        });

        // Don't expose internal errors in production
        if (process.env.NODE_ENV === 'production') {
          if (error.extensions?.code === 'INTERNAL_SERVER_ERROR') {
            return {
              message: 'Internal server error',
              code: 'INTERNAL_ERROR'
            };
          }
        }

        return {
          message: error.message,
          code: error.extensions?.code || 'INTERNAL_ERROR',
          path: error.path
        };
      },
      formatResponse: (response, context) => {
        if (context.request && context.request.query) {
          const operationName = context.request.operationName || 'Anonymous Operation';
          console.log(`📊 GraphQL ${operationName} executed successfully`);
        }
        return response;
      }
    });
  }

  requestLoggerPlugin() {
    return {
      requestDidStart(requestContext) {
        const startTime = Date.now();
        const operation = requestContext.request.operationName || 'Anonymous Operation';
        
        console.log(`🚀 GraphQL ${operation} started`);

        return {
          willSendResponse(responseContext) {
            const duration = Date.now() - startTime;
            console.log(`✅ GraphQL ${operation} completed in ${duration}ms`);
          },
          didEncounterErrors(errorContext) {
            const duration = Date.now() - startTime;
            console.error(`❌ GraphQL ${operation} failed after ${duration}ms`);
          }
        };
      }
    };
  }

  errorHandlingPlugin() {
    const self = this;
    return {
      requestDidStart() {
        return {
          didResolveOperation(requestContext) {
            const requiresAuth = self.requiresAuth(requestContext.operation);
            if (requiresAuth && !requestContext.context.user) {
              throw new Error('Authentication required');
            }
          }
        };
      }
    };
  }

  requiresAuth(operation) {
    if (!operation || !operation.selectionSet) return false;

    const protectedFields = [
      'createPost', 'updatePost', 'deletePost', 
      'likePost', 'unlikePost', 'addComment', 
      'updateProfile', 'followUser', 'unfollowUser',
      'getCurrentUser', 'getFeed'
    ];

    const checkSelections = (selections) => {
      for (const selection of selections) {
        if (selection.kind === 'Field') {
          if (protectedFields.includes(selection.name.value)) {
            return true;
          }
          if (selection.selectionSet) {
            if (checkSelections(selection.selectionSet.selections)) {
              return true;
            }
          }
        }
      }
      return false;
    };

    return checkSelections(operation.selectionSet.selections);
  }

  async start(port = 5000) {
    try {
      console.log('Starting GraphQL server...');

      const serverCleanup = this.setupWebSocketServer();
      this.apolloServer = this.createApolloServer(serverCleanup);

      await this.apolloServer.start();

      this.apolloServer.applyMiddleware({ 
        app: this.app, 
        path: '/graphql',
        cors: {
          origin: process.env.CLIENT_URL || 'http://localhost:3000',
          credentials: true
        }
      });

      this.httpServer.listen(port, () => {
        console.log(`GraphQL Server ready at http://localhost:${port}${this.apolloServer.graphqlPath}`);
        console.log(`GraphQL Subscriptions ready at ws://localhost:${port}${this.apolloServer.graphqlPath}`);
        
        if (process.env.NODE_ENV !== 'production') {
          console.log(`GraphQL Playground: http://localhost:${port}${this.apolloServer.graphqlPath}`);
        }
      });

      this.setupGracefulShutdown();

      return this.httpServer;
    } catch (error) {
      console.error('Failed to start GraphQL server:', error);
      throw error;
    }
  }

  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      
      if (this.apolloServer) {
        await this.apolloServer.stop();
      }
      if (this.httpServer) {
        this.httpServer.close(() => {
          console.log('HTTP server closed');
          process.exit(0);
        });
      }
      
      // Force close after 10 seconds
      setTimeout(() => {
        console.log('Forcing shutdown...');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  }

  async stop() {
    try {
      if (this.apolloServer) {
        await this.apolloServer.stop();
      }
      if (this.httpServer) {
        this.httpServer.close();
      }
      console.log('GraphQL server stopped');
    } catch (error) {
      console.error('Error stopping server:', error);
    }
  }

  getStatus() {
    return {
      running: !!this.apolloServer,
      graphqlPath: this.apolloServer?.graphqlPath || '/graphql',
      subscriptions: !!this.wsServer,
      environment: process.env.NODE_ENV || 'development'
    };
  }
}

export default GraphQLServer;