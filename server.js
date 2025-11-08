import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';


// Import routes
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import userRoutes from './routes/users.js';
import notificationRoutes from './routes/notifications.js';
import messageRoutes from './routes/messages.js';
import connectsRoutes from './routes/connects.js';

// load environment variables
dotenv.config();

const app = express();
const server = createServer(app);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Socket.io configuration
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.set('socketio', io);

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(join(__dirname, 'uploads')));

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(join(__dirname, '../client/build')));
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/connects', connectsRoutes);

// Basic health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    service: 'Mini Social Media API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Seed demo data endpoint
app.get('/api/seed', async (req, res) => {
  try {
    // Clear existing data
    await mongoose.connection.db.dropDatabase();
    
    // Create demo users
    const User = mongoose.model('User');
    const Post = mongoose.model('Post');
    
    const demoUsers = await User.insertMany([
      {
        name: "Demo User",
        email: "demo@minisocial.com",
        password: "$2a$10$8GQ5H5jH5H5H5H5H5H5H5.H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5", // demopass123
        avatar: "https://ui-avatars.com/api/?name=Demo+User&background=random",
        createdAt: new Date()
      },
      {
        name: "Demo Admin",
        email: "admin@minisocial.com",
        password: "$2a$10$8GQ5H5jH5H5H5H5H5H5.H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5H5", // adminpass123
        avatar: "https://ui-avatars.com/api/?name=Demo+Admin&background=random",
        role: "admin",
        createdAt: new Date()
      }
    ]);

    // Create demo posts
    const demoPosts = await Post.insertMany([
      {
        userId: demoUsers[0]._id,
        content: "Hello everyone! This is the first post in our app 🎉",
        image: "",
        likes: 5,
        comments: 2,
        createdAt: new Date()
      },
      {
        userId: demoUsers[1]._id,
        content: "Welcome! Try the app and let me know what you think 👋",
        image: "",
        likes: 3,
        comments: 1,
        createdAt: new Date()
      }
    ]);

    res.json({ 
      message: "Demo data created successfully",
      users: demoUsers.length,
      posts: demoPosts.length
    });
  } catch (error) {
    console.error('Error seeding data:', error);
    res.status(500).json({ error: error.message });
  }
});

// Serve React app in production
app.get('*', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    res.sendFile(join(__dirname, '../client/build', 'index.html'));
  } else {
    res.json({ 
      message: 'Mini Social Media API',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development'
    });
  }
});

// Socket.io Connection with enhanced notifications and messaging
io.on('connection', (socket) => {
  console.log('👤 User connected:', socket.id);
  
  socket.on('join_user', (userId) => {
    socket.join(userId);
    console.log(`🔗 User ${userId} joined their room`);
  });

  socket.on('join_conversation', (conversationId) => {
    socket.join(conversationId);
    console.log(`💬 User joined conversation: ${conversationId}`);
  });

  socket.on('user_typing', (data) => {
    socket.to(data.conversationId).emit('user_typing', {
      ...data,
      userId: socket.userId
    });
    console.log(`⌨️ User typing in conversation: ${data.conversationId}`);
  });

  socket.on('user_stop_typing', (data) => {
    socket.to(data.conversationId).emit('user_stop_typing', {
      ...data,
      userId: socket.userId
    });
    console.log(`⏹️ User stopped typing in conversation: ${data.conversationId}`);
  });


  socket.on('new_message', (data) => {
    socket.to(data.conversationId).emit('new_message', data);
    console.log(`📨 New message in conversation: ${data.conversationId}`);
  });

  socket.on('message_updated', (data) => {
    socket.to(data.conversationId).emit('message_updated', data);
    console.log(`✏️ Message updated in conversation: ${data.conversationId}`);
  });

  socket.on('message_deleted', (data) => {
    if (data.deleteForEveryone) {
      socket.to(data.conversationId).emit('message_deleted', data);
    } else {
      socket.to(data.userId).emit('message_deleted', data);
    }
    console.log(`🗑️ Message deleted in conversation: ${data.conversationId}`);
  });

  socket.on('message_reacted', (data) => {
    socket.to(data.conversationId).emit('message_reacted', data);
    console.log(`👍 Reaction added to message in conversation: ${data.conversationId}`);
  });

  socket.on('conversation_updated', (data) => {
    data.participants.forEach(participantId => {
      if (participantId !== socket.userId) {
        socket.to(participantId).emit('conversation_updated', data);
      }
    });
    console.log(`🔄 Conversation updated: ${data.conversationId}`);
  });

  socket.on('messages_read', (data) => {
    socket.to(data.conversationId).emit('messages_read', data);
    console.log(`📖 Messages read in conversation: ${data.conversationId}`);
  });


  socket.on('new_post', (post) => {
    socket.broadcast.emit('post_added', post);
    console.log('📝 New post created');
  });

  socket.on('post_liked', (data) => {
    if (data.postAuthorId && data.postAuthorId !== data.userId) {
      io.to(data.postAuthorId).emit('new_notification', {
        userId: data.postAuthorId,
        type: 'like',
        fromUser: data.user,
        postId: data.postId,
        message: `${data.user.name} liked your post`,
        createdAt: new Date().toISOString()
      });
    }
    socket.broadcast.emit('post_updated', data);
    console.log('❤️ Post liked - Notification sent');
  });

  socket.on('comment_liked', (data) => {
    if (data.commentAuthorId && data.commentAuthorId !== data.user._id) {
      io.to(data.commentAuthorId).emit('new_notification', {
        userId: data.commentAuthorId,
        type: 'like_comment',
        fromUser: data.user,
        postId: data.postId,
        commentId: data.commentId,
        message: `${data.user.name} liked your comment: "${data.commentText.substring(0, 50)}${data.commentText.length > 50 ? '...' : ''}"`,
        createdAt: new Date().toISOString()
      });
    }
    console.log('👍 Comment liked - Notification sent');
  });

  socket.on('comment_added', (data) => {
    if (data.postAuthorId && data.postAuthorId !== data.comment.author._id) {
      io.to(data.postAuthorId).emit('new_notification', {
        userId: data.postAuthorId,
        type: 'comment',
        fromUser: data.comment.author,
        postId: data.postId,
        commentId: data.comment._id,
        message: `${data.comment.author.name} commented on your post: "${data.comment.text.substring(0, 50)}${data.comment.text.length > 50 ? '...' : ''}"`,
        createdAt: new Date().toISOString()
      });
    }
    socket.broadcast.emit('post_updated', data);
    console.log('💬 New comment added - Notification sent');
  });

  socket.on('reply_added', (data) => {
    if (data.commentAuthorId && data.commentAuthorId !== data.reply.author._id) {
      io.to(data.commentAuthorId).emit('new_notification', {
        userId: data.commentAuthorId,
        type: 'reply_comment',
        fromUser: data.reply.author,
        postId: data.postId,
        commentId: data.commentId,
        replyId: data.reply._id,
        message: `${data.reply.author.name} replied to your comment: "${data.reply.text.substring(0, 50)}${data.reply.text.length > 50 ? '...' : ''}"`,
        createdAt: new Date().toISOString()
      });
    }
    console.log('↩️ Reply on comment - Notification sent');
  });

  socket.on('user_followed', (data) => {
    if (data.followedUserId && data.followedUserId !== data.followerId) {
      io.to(data.followedUserId).emit('new_notification', {
        userId: data.followedUserId,
        type: 'follow',
        fromUser: data.follower,
        message: `${data.follower.name} started following you`,
        createdAt: new Date().toISOString()
      });
    }
    console.log('👥 User followed - Notification sent');
  });

  socket.on('post_shared', (data) => {
    if (data.originalPostAuthorId && data.originalPostAuthorId !== data.userId) {
      io.to(data.originalPostAuthorId).emit('new_notification', {
        userId: data.originalPostAuthorId,
        type: 'share',
        fromUser: data.user,
        postId: data.originalPostId,
        message: `${data.user.name} shared your post`,
        createdAt: new Date().toISOString()
      });
    }
    console.log('🔄 Post shared - Notification sent');
  });

  socket.on('user_mentioned', (data) => {
    if (data.mentionedUserId && data.mentionedUserId !== data.userId) {
      io.to(data.mentionedUserId).emit('new_notification', {
        userId: data.mentionedUserId,
        type: 'mention',
        fromUser: data.user,
        postId: data.postId,
        message: `${data.user.name} mentioned you in a post`,
        createdAt: new Date().toISOString()
      });
    }
    console.log('📍 User mentioned - Notification sent');
  });

  socket.on('notifications_read', (data) => {
    if (data.userId) {
      io.to(data.userId).emit('notifications_read', data);
    }
    console.log('📖 Notifications marked as read');
  });

  socket.on('notification_created', (data) => {
    if (data.userId) {
      io.to(data.userId).emit('new_notification', data);
    }
    console.log('🔔 New notification created and sent');
  });

  socket.on('send_message', (message) => {
    if (message.receiverId) {
      io.to(message.receiverId).emit('new_message', message);
      io.to(message.receiverId).emit('conversation_updated', {
        conversationId: message.conversationId,
        lastMessage: message
      });
    }
    console.log('📨 New message sent (legacy)');
  });

  socket.on('typing', (data) => {
    if (data.receiverId) {
      socket.to(data.receiverId).emit('user_typing', data);
    }
  });

  socket.on('stop_typing', (data) => {
    if (data.receiverId) {
      socket.to(data.receiverId).emit('user_stopped_typing', data);
    }
  });

  socket.on('user_online', (data) => {
    if (data.friends) {
      data.friends.forEach(friendId => {
        socket.to(friendId).emit('friend_online', {
          userId: data.userId,
          user: data.user
        });
      });
    }
    console.log(`User ${data.userId} is online`);
  });

  socket.on('user_offline', (data) => {
    if (data.friends) {
      data.friends.forEach(friendId => {
        socket.to(friendId).emit('friend_offline', {
          userId: data.userId
        });
      });
    }
    console.log(`User ${data.userId} is offline`);
  });

  socket.on('disconnect', (reason) => {
    console.log('User disconnected:', socket.id, 'Reason:', reason);
  });

  socket.on('error', (error) => {
    console.error('🚨 Socket error:', error);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('🚨 Error:', err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'production' ? {} : err.message,
    code: 'SERVER_ERROR'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.path,
    code: 'ROUTE_NOT_FOUND'
  });
});

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/mini-social';

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ MongoDB connected successfully');
})
.catch(err => {
  console.log('❌ MongoDB connection error:', err);
  process.exit(1);
});

// MongoDB connection events
mongoose.connection.on('connected', () => {
  console.log('🗄️  MongoDB connected to:', MONGODB_URI);
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️  MongoDB disconnected');
});

// Graceful shutdown
const gracefulShutdown = async (signal) => {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  
  try {
    // Close HTTP server
    server.close(() => {
      console.log('✅ HTTP server closed');
    });

    // Close MongoDB connection
    await mongoose.connection.close();
    console.log('✅ MongoDB connection closed');

    // Close Socket.IO
    io.close(() => {
      console.log('✅ Socket.IO server closed');
    });

    console.log('✅ Server shut down successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
};

// Listen for shutdown signals
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGUSR2', () => gracefulShutdown('SIGUSR2')); 
// Unhandled promise rejection handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Promise Rejection at:', promise, 'reason:', reason);
});

// Uncaught exception handler
process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught Exception:', error);
  process.exit(1);
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`🎯 Server running on port ${PORT}`);
  console.log(`🌐 Frontend URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
  console.log(`🗄️  Database: ${MONGODB_URI}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('🚀 Mini Social Media API is ready!');
  console.log('\n📝 Available endpoints:');
  console.log('   GET  /health');
  console.log('   GET  /api/seed (for demo data)');
  console.log('   POST /api/auth/register');
  console.log('   POST /api/auth/login');
  console.log('   GET  /api/auth/me');
  console.log('   GET  /api/posts');
  console.log('   POST /api/posts');
  console.log('   POST /api/posts/:id/like');
  console.log('   POST /api/posts/:id/comment');
  console.log('   GET  /api/users/profile');
  console.log('   PUT  /api/users/profile');
  console.log('   GET  /api/notifications');
  console.log('   PUT  /api/notifications/:id/read');
  console.log('   PUT  /api/notifications/read-all');
  console.log('   GET  /api/notifications/unread-count');
  
  console.log('\n💬 Messaging endpoints:');
  console.log('   GET  /api/messages/conversations');
  console.log('   POST /api/messages/conversations');
  console.log('   GET  /api/messages/conversations/:conversationId/messages');
  console.log('   POST /api/messages/conversations/:conversationId/messages');
  console.log('   PUT  /api/messages/messages/:messageId');
  console.log('   DELETE /api/messages/messages/:messageId');
  console.log('   POST /api/messages/messages/:messageId/reactions');
  console.log('   DELETE /api/messages/messages/:messageId/reactions');
  console.log('   PUT  /api/messages/conversations/:conversationId/read');
  console.log('   POST /api/messages/conversations/:conversationId/typing');
  
  console.log('   GET  /api/connects');
  console.log('   POST /api/connects/:userId/follow');
  console.log('   DELETE /api/connects/:userId/unfollow');
  
  console.log('\n🔔 Real-time features:');
  console.log('   • Notifications for likes, comments, shares, follows');
  console.log('   • Real-time messaging with reactions and editing');
  console.log('   • Online/offline status');
  console.log('   • Typing indicators');
  console.log('   • Message reactions and editing');
  console.log('   • Conversation updates in real-time');
  console.log('   • Delete messages for everyone or for me only');
  console.log('   • Reply to messages');
  console.log('   • Read receipts');
});