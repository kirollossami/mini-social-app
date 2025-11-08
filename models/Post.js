/* eslint-disable no-undef */
import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const postSchema = new Schema({
  content: {
    type: String,
    required: [true, 'Post content is required'],
    maxlength: [280, 'Post cannot be more than 280 characters'],
    minlength: [1, 'Post content cannot be empty'],
    trim: true
  },
  author: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  shares: [{
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    sharedContent: {
      type: String,
      maxlength: [280, 'Shared content cannot be more than 280 characters'],
      trim: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],

  originalPost: {
    type: Schema.Types.ObjectId,
    ref: 'Post'
  },
  isShare: {
    type: Boolean,
    default: false
  },
  likes: [{
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  comments: [{
    text: {
      type: String,
      required: true,
      maxlength: [280, 'Comment cannot be more than 280 characters'],
      minlength: [1, 'Comment cannot be empty'],
      trim: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    likes: [{
      user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },
      createdAt: {
        type: Date,
        default: Date.now
      }
    }],
    replies: [{
      text: {
        type: String,
        required: true,
        maxlength: [280, 'Reply cannot be more than 280 characters'],
        trim: true
      },
      author: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },
      likes: [{
        user: {
          type: Schema.Types.ObjectId,
          ref: 'User',
          required: true
        },
        createdAt: {
          type: Date,
          default: Date.now
        }
      }],
      createdAt: {
        type: Date,
        default: Date.now
      },
      updatedAt: {
        type: Date,
        default: Date.now
      },
      isEdited: {
        type: Boolean,
        default: false
      }
    }],
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    },
    isEdited: {
      type: Boolean,
      default: false
    }
  }],
  image: {
    url: { type: String, default: '' },
    thumbnail: { type: String, default: '' },
    small: { type: String, default: '' },
    medium: { type: String, default: '' },
    large: { type: String, default: '' }
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  privacy: {
    type: String,
    enum: ['public', 'private', 'followers'],
    default: 'public'
  },
  isEdited: {
    type: Boolean,
    default: false
  },
  editHistory: [{
    content: String,
    editedAt: {
      type: Date,
      default: Date.now
    }
  }],
  stats: {
    views: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    engagement: { type: Number, default: 0 }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ 'likes.user': 1 });
postSchema.index({ tags: 1 });
postSchema.index({ content: 'text' });
postSchema.index({ privacy: 1 });
postSchema.index({ 'stats.engagement': -1 });
postSchema.index({ originalPost: 1 });
postSchema.index({ 'shares.user': 1 });

postSchema.virtual('likesCount').get(function() {
  return Array.isArray(this.likes) ? this.likes.length : 0;
});

postSchema.virtual('commentsCount').get(function() {
  return Array.isArray(this.comments) ? this.comments.length : 0;
});

postSchema.virtual('sharesCount').get(function() {
  return Array.isArray(this.shares) ? this.shares.length : 0;
});

postSchema.virtual('engagementRate').get(function() {
  const likes = Array.isArray(this.likes) ? this.likes.length : 0;
  const comments = Array.isArray(this.comments) ? this.comments.length : 0;
  const shares = Array.isArray(this.shares) ? this.shares.length : 0;
  const totalInteractions = likes + comments + shares;
  const views = this.stats?.views || 0;
  return views > 0 ? (totalInteractions / views) * 100 : 0;
});
// Instance methods
postSchema.methods.addLike = function(userId) {
  const existingLike = this.likes.find(like => like.user.equals(userId));
  if (existingLike) {
    throw new Error('Post already liked');
  }
  
  this.likes.push({ user: userId });
  this.stats.engagement += 1;
  return this.save();
};

postSchema.methods.removeLike = function(userId) {
  const likeIndex = this.likes.findIndex(like => like.user.equals(userId));
  if (likeIndex === -1) {
    throw new Error('Post not liked');
  }
  
  this.likes.splice(likeIndex, 1);
  this.stats.engagement = Math.max(0, this.stats.engagement - 1);
  return this.save();
};

postSchema.methods.addComment = function(text, authorId) {
  const comment = {
    text: text.trim(),
    author: authorId,
    _id: new mongoose.Types.ObjectId()
  };
  
  this.comments.push(comment);
  this.stats.engagement += 2;
  return this.save();
};

postSchema.methods.editContent = function(newContent, saveHistory = true) {
  if (saveHistory) {
    this.editHistory.push({
      content: this.content,
      editedAt: new Date()
    });
  }
  
  this.content = newContent.trim();
  this.isEdited = true;
  this.updatedAt = new Date();
  return this.save();
};

//Share Posts
postSchema.methods.sharePost = function(userId, sharedContent = '') {
  const existingShare = this.shares.find(share => share.user.equals(userId));
  if (existingShare) {
    throw new Error('Post already shared');
  }
  
  this.shares.push({
    user: userId,
    sharedContent: sharedContent.trim(),
    createdAt: new Date()
  });
  
  this.stats.shares += 1;
  this.stats.engagement += 1;
  return this.save();
};

// Share delete
postSchema.methods.removeShare = function(userId) {
  const shareIndex = this.shares.findIndex(share => share.user.equals(userId));
  if (shareIndex === -1) {
    throw new Error('Post not shared');
  }
  
  this.shares.splice(shareIndex, 1);
  this.stats.shares = Math.max(0, this.stats.shares - 1);
  this.stats.engagement = Math.max(0, this.stats.engagement - 1);
  return this.save();
};

// Comments Handling 

postSchema.methods.likeComment = function(commentId, userId) {
  const comment = this.comments.id(commentId);
  if (!comment) {
    throw new Error('Comment not found');
  }
  
  const alreadyLiked = comment.likes.some(like => like.user.equals(userId));
  if (alreadyLiked) {
    throw new Error('Comment already liked');
  }
  
  comment.likes.push({ user: userId });
  this.stats.engagement += 1;
  return this.save();
};

postSchema.methods.unlikeComment = function(commentId, userId) {
  const comment = this.comments.id(commentId);
  if (!comment) {
    throw new Error('Comment not found');
  }
  
  const likeIndex = comment.likes.findIndex(like => like.user.equals(userId));
  if (likeIndex === -1) {
    throw new Error('Comment not liked');
  }
  
  comment.likes.splice(likeIndex, 1);
  this.stats.engagement = Math.max(0, this.stats.engagement - 1);
  return this.save();
};

postSchema.methods.addReply = async function(commentId, text, authorId) {
  const comment = this.comments.id(commentId);
  if (!comment) {
    throw new Error('Comment not found');
  }
  
  const reply = {
    text: text.trim(),
    author: authorId,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  comment.replies.push(reply);
  this.stats.engagement += 2;
  
  await this.save();
  
  const savedPost = await this.model('Post').findById(this._id)
    .populate('comments.replies.author', 'name avatar');
  
  const updatedComment = savedPost.comments.id(commentId);
  const newReply = updatedComment.replies[updatedComment.replies.length - 1];
  
  return newReply;
};

postSchema.methods.editComment = function(commentId, newText, userId) {
  const comment = this.comments.id(commentId);
  if (!comment) {
    throw new Error('Comment not found');
  }
  
  if (!comment.author.equals(userId)) {
    throw new Error('Not authorized to edit this comment');
  }
  
  comment.text = newText.trim();
  comment.isEdited = true;
  comment.updatedAt = new Date();
  return this.save();
};

postSchema.methods.deleteComment = function(commentId, userId, userRole = 'user') {
  const comment = this.comments.id(commentId);
  if (!comment) {
    throw new Error('Comment not found');
  }
  
  const isAuthor = comment.author.equals(userId);
  const isAdmin = userRole === 'admin' || userRole === 'moderator';
  
  if (!isAuthor && !isAdmin) {
    throw new Error('Not authorized to delete this comment');
  }
  
  this.comments.pull(commentId);
  this.stats.engagement = Math.max(0, this.stats.engagement - 2);
  return this.save();
};

postSchema.methods.canView = function(viewerId, viewerIsFollowing = false) {
  if (this.privacy === 'public') return true;
  if (this.privacy === 'private') return this.author.equals(viewerId);
  if (this.privacy === 'followers') {
    return this.author.equals(viewerId) || viewerIsFollowing;
  }
  return false;
};

postSchema.methods.incrementViews = function() {
  this.stats.views += 1;
  return this.save({ validateBeforeSave: false });
};

// Static methods
postSchema.statics.getFeed = function(userId, followingIds, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  const authorIds = [...followingIds, userId];
  
  return this.find({
    author: { $in: authorIds },
    isActive: true,
    privacy: { $in: ['public', 'followers'] }
  })
  .populate('author', 'name avatar bio')
  .populate('comments.author', 'name avatar')
  .populate('comments.replies.author', 'name avatar')
  .populate('likes.user', 'name avatar')
  .populate('originalPost')
  .populate({
    path: 'originalPost',
    populate: {
      path: 'author',
      select: 'name avatar'
    }
  })
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit);
};

postSchema.statics.searchPosts = function(query, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  
  return this.find({
    $text: { $search: query },
    isActive: true,
    privacy: 'public'
  })
  .populate('author', 'name avatar')
  .populate('comments.author', 'name avatar')
  .populate('comments.replies.author', 'name avatar') 
  .populate('originalPost')
  .sort({ score: { $meta: 'textScore' } })
  .skip(skip)
  .limit(limit);
};

postSchema.statics.getPopularPosts = function(days = 7, limit = 10) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  
  return this.find({
    createdAt: { $gte: date },
    isActive: true,
    privacy: 'public'
  })
  .populate('author', 'name avatar')
  .populate('comments.author', 'name avatar')
  .populate('comments.replies.author', 'name avatar')
  .populate('originalPost')
  .sort({ 'stats.engagement': -1, 'stats.views': -1 })
  .limit(limit);
};

postSchema.statics.getByTag = function(tag, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  
  return this.find({
    tags: tag.toLowerCase(),
    isActive: true,
    privacy: 'public'
  })
  .populate('author', 'name avatar')
  .populate('comments.author', 'name avatar')
  .populate('comments.replies.author', 'name avatar') 
  .populate('originalPost')
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit);
};

// Middleware
postSchema.pre('save', function(next) {
  // Update comment updatedAt when text changes
  this.comments.forEach(comment => {
    if (comment.isModified('text')) {
      comment.updatedAt = new Date();
    }
    
    // Update reply updatedAt when text changes
    comment.replies.forEach(reply => {
      if (reply.isModified('text')) {
        reply.updatedAt = new Date();
      }
    });
  });
  next();
});

postSchema.pre(/^find/, function(next) {
  this.where({ isActive: true });
  next();
});

export default model('Post', postSchema);
