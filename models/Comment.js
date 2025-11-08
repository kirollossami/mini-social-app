/* eslint-disable no-undef */
import mongoose from 'mongoose';
const { Schema } = mongoose;

const commentSchema = new Schema({
  text: {
    type: String,
    required: [true, 'Comment text is required'],
    maxlength: [280, 'Comment cannot be more than 280 characters'],
    minlength: [1, 'Comment cannot be empty'],
    trim: true
  },
  author: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  post: {
    type: Schema.Types.ObjectId,
    ref: 'Post',
    required: true,
    index: true
  },
  parentComment: {
    type: Schema.Types.ObjectId,
    ref: 'Comment',
    default: null
  },
  replies: [{
    type: Schema.Types.ObjectId,
    ref: 'Comment'
  }],
  likes: [{
    type: Schema.Types.ObjectId,
    ref: 'User'
  }],
  isEdited: {
    type: Boolean,
    default: false
  },
  editHistory: [{
    text: String,
    editedAt: {
      type: Date,
      default: Date.now
    }
  }],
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
commentSchema.index({ post: 1, createdAt: -1 });
commentSchema.index({ author: 1, createdAt: -1 });
commentSchema.index({ parentComment: 1 });
commentSchema.index({ createdAt: -1 });

// Virtual fields
commentSchema.virtual('likesCount').get(function() {
  return this.likes.length;
});

commentSchema.virtual('repliesCount').get(function() {
  return this.replies.length;
});

commentSchema.virtual('isReply').get(function() {
  return !!this.parentComment;
});

// Instance methods
commentSchema.methods.addLike = function(userId) {
  if (this.likes.includes(userId)) {
    throw new Error('Comment already liked');
  }
  
  this.likes.push(userId);
  return this.save();
};

commentSchema.methods.removeLike = function(userId) {
  const likeIndex = this.likes.indexOf(userId);
  if (likeIndex === -1) {
    throw new Error('Comment not liked');
  }
  
  this.likes.splice(likeIndex, 1);
  return this.save();
};

commentSchema.methods.editText = function(newText, saveHistory = true) {
  if (saveHistory) {
    this.editHistory.push({
      text: this.text,
      editedAt: new Date()
    });
  }
  
  this.text = newText.trim();
  this.isEdited = true;
  return this.save();
};

commentSchema.methods.addReply = async function(replyText, authorId) {
  const Comment = mongoose.model('Comment');
  
  const reply = new Comment({
    text: replyText.trim(),
    author: authorId,
    post: this.post,
    parentComment: this._id
  });
  
  await reply.save();
  this.replies.push(reply._id);
  await this.save();
  
  return reply;
};

commentSchema.methods.canEdit = function(userId) {
  return this.author.equals(userId);
};

commentSchema.methods.canDelete = function(userId, userRole = 'user') {
  return this.author.equals(userId) || userRole === 'admin' || userRole === 'moderator';
};

// Static methods
commentSchema.statics.getByPost = function(postId, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  
  return this.find({
    post: postId,
    parentComment: null,
    isActive: true
  })
  .populate('author', 'name avatar')
  .populate('replies')
  .populate({
    path: 'replies',
    populate: {
      path: 'author',
      select: 'name avatar'
    }
  })
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit);
};

commentSchema.statics.getReplies = function(commentId, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  
  return this.find({
    parentComment: commentId,
    isActive: true
  })
  .populate('author', 'name avatar')
  .sort({ createdAt: 1 }) // oldest first for replies 
  .limit(limit);
};

commentSchema.statics.getUserComments = function(userId, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  
  return this.find({
    author: userId,
    isActive: true
  })
  .populate('post', 'content author')
  .populate({
    path: 'post',
    populate: {
      path: 'author',
      select: 'name avatar'
    }
  })
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit);
};

// Middleware
commentSchema.pre('save', function(next) {
  if (this.isModified('text') && !this.isNew) {
    this.isEdited = true;
  }
  next();
});

commentSchema.pre(/^find/, function(next) {
  this.where({ isActive: true });
  next();
});

commentSchema.pre('deleteOne', { document: true, query: false }, async function(next) {
  try {
    // Remove all replies when a comment is deleted
    await mongoose.model('Comment').deleteMany({ parentComment: this._id });
    
    // Remove comment from post's comments array
    await mongoose.model('Post').updateOne(
      { _id: this.post },
      { $pull: { comments: this._id } }
    );
    
    next();
  } catch (error) {
    next(error);
  }
});

export default mongoose.model('Comment', commentSchema);