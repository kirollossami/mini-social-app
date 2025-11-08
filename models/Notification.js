// models/Notification.js
import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: [
      'like', 
      'comment', 
      'reply', 
      'reply_comment',
      'like_comment',
      'follow', 
      'share', 
      'mention',
      'connect_request',  
      'connect_accepted', 
      'connect_rejected',  
      'new_connection'          
    ],
    required: true
  },
  fromUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post'
  },
  commentId: {
    type: mongoose.Schema.Types.ObjectId
  },

  connectionRequestId: {
    type: mongoose.Schema.Types.ObjectId
  },
  connectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Connect'  
  },

  message: {
    type: String,
    required: true
  },
  read: {
    type: Boolean,
    default: false
  },

  postContent: {
    type: String
  },

  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Index 
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, read: 1 });
notificationSchema.index({ type: 1 });

// Static methods for creating different types of notifications
notificationSchema.statics.createConnectionRequest = async function(fromUserId, toUserId, requestId) {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');
  
  return await this.create({
    userId: toUserId,
    type: 'connection_request',
    fromUser: fromUserId,
    connectionRequestId: requestId,
    message: `${fromUser.name} sent you a connection request`,
    metadata: {
      requestId: requestId
    }
  });
};

notificationSchema.statics.createConnectionAccepted = async function(fromUserId, toUserId) {
  const toUser = await mongoose.model('User').findById(toUserId).select('name avatar');
  
  return await this.create({
    userId: fromUserId,
    type: 'connection_accepted',
    fromUser: toUserId,
    message: `${toUser.name} accepted your connection request`,
    metadata: {
      acceptedAt: new Date()
    }
  });
};

notificationSchema.statics.createConnectionRejected = async function(fromUserId, toUserId) {
  const toUser = await mongoose.model('User').findById(toUserId).select('name avatar');
  
  return await this.create({
    userId: fromUserId,
    type: 'connection_rejected',
    fromUser: toUserId,
    message: `${toUser.name} declined your connection request`
  });
};

notificationSchema.statics.createNewConnection = async function(userId, connectedUserId) {
  const connectedUser = await mongoose.model('User').findById(connectedUserId).select('name avatar');
  
  return await this.create({
    userId: userId,
    type: 'new_connection',
    fromUser: connectedUserId,
    message: `You are now connected with ${connectedUser.name}`,
    metadata: {
      connectedAt: new Date()
    }
  });
};

notificationSchema.statics.createFollowNotification = async function(fromUserId, toUserId) {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');
  
  return await this.create({
    userId: toUserId,
    type: 'follow',
    fromUser: fromUserId,
    message: `${fromUser.name} started following you`
  });
};

notificationSchema.statics.createLikeNotification = async function(fromUserId, toUserId, postId, postContent = '') {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');
  
  return await this.create({
    userId: toUserId,
    type: 'like',
    fromUser: fromUserId,
    postId: postId,
    message: `${fromUser.name} liked your post`,
    postContent: postContent.substring(0, 100)
  });
};

notificationSchema.statics.createCommentNotification = async function(fromUserId, toUserId, postId, postContent = '') {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');
  
  return await this.create({
    userId: toUserId,
    type: 'comment',
    fromUser: fromUserId,
    postId: postId,
    message: `${fromUser.name} commented on your post`,
    postContent: postContent.substring(0, 100)
  });
};


// Instance methods
notificationSchema.methods.markAsRead = function() {
  this.read = true;
  return this.save();
};

notificationSchema.methods.markAsUnread = function() {
  this.read = false;
  return this.save();
};

// Virtual for formatted date
notificationSchema.virtual('formattedDate').get(function() {
  const now = new Date();
  const diffInMs = now - this.createdAt;
  const diffInMins = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInMins < 1) return 'Just now';
  if (diffInMins < 60) return `${diffInMins}m ago`;
  if (diffInHours < 24) return `${diffInHours}h ago`;
  if (diffInDays < 7) return `${diffInDays}d ago`;
  
  return this.createdAt.toLocaleDateString();
});

notificationSchema.statics.createCommentLikeNotification = async function(fromUserId, toUserId, postId, commentId, commentText = '') {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');

  return await this.create({
    userId: toUserId,
    type: 'like',
    fromUser: fromUserId,
    postId: postId,
    commentId: commentId,
    message: `${fromUser.name} liked your comment: "${commentText.substring(0, 50)}"`,
    postContent: commentText.substring(0, 100)
  });
};


notificationSchema.statics.createReplyNotification = async function(fromUserId, toUserId, postId, commentId, replyText = '') {
  const fromUser = await mongoose.model('User').findById(fromUserId).select('name avatar');

  return await this.create({
    userId: toUserId,
    type: 'reply',
    fromUser: fromUserId,
    postId: postId,
    commentId: commentId,
    message: `${fromUser.name} replied to your comment: "${replyText.substring(0, 50)}"`,
    postContent: replyText.substring(0, 100)
  });
};


// Ensure virtual fields are serialized
notificationSchema.set('toJSON', { virtuals: true });

notificationSchema.statics.getUnreadCount = async function (userId) {
  return await this.countDocuments({ userId, read: false });
};

notificationSchema.statics.markAllAsRead = async function (userId) {
  await this.updateMany({ userId, read: false }, { $set: { read: true } });
};

export default mongoose.model('Notification', notificationSchema);