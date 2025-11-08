/* eslint-disable no-unused-vars */
/* eslint-disable no-undef */
import express from 'express';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { AuthMiddleware } from '../middleware/auth.js';
import { uploadAndProcess } from '../middleware/upload.js';
import mongoose from 'mongoose';

const router = express.Router();

const createNotification = async (req, userId, type, fromUser, postId, message, commentId = null) => {
  try {
    const notification = new Notification({
      userId,
      type,
      fromUser,
      postId,
      commentId,
      message
    });
    
    await notification.save();
    
    const populatedNotification = await Notification.findById(notification._id)
      .populate('fromUser', 'name avatar')
      .populate('postId', 'content');
    
    const io = req.app.get('socketio');
    if (io && populatedNotification) {
      io.to(userId.toString()).emit('new_notification', populatedNotification);
      console.log('🔔 Notification sent via socket.io');
    }
    
    return populatedNotification;
  } catch (error) {
    console.error('❌ Create notification error:', error);
    return null;
  }
};

router.post('/:id/like', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate('author', 'name avatar');
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const alreadyLiked = post.likes.some(like => 
      like.user.toString() === req.user._id.toString()
    );

    let updatedPost;
    if (alreadyLiked) {
      updatedPost = await post.removeLike(req.user._id);
    } else {
      updatedPost = await post.addLike(req.user._id);
      
      if (post.author._id.toString() !== req.user._id.toString()) {
        await createNotification(
          req,
          post.author._id,
          'like',
          req.user._id,
          post._id,
          `${req.user.name} liked your post`
        );
      }
    }

    await updatedPost.populate('author', 'name avatar bio');
    await updatedPost.populate('likes.user', 'name avatar');
    await updatedPost.populate('comments.author', 'name avatar');
    await updatedPost.populate('comments.replies.author', 'name avatar');

    res.json({
      success: true,
      message: alreadyLiked ? 'Post unliked' : 'Post liked',
      post: updatedPost
    });
  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while liking post: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

router.post('/:id/comments', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { text } = req.body;

    console.log('Adding comment to post:', req.params.id);
    console.log('Comment text:', text);
    console.log('User:', req.user._id);

    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required',
        code: 'COMMENT_TEXT_REQUIRED'
      });
    }

    if (text.length > 280) {
      return res.status(400).json({
        success: false,
        message: 'Comment cannot exceed 280 characters',
        code: 'COMMENT_TOO_LONG'
      });
    }

    const post = await Post.findById(req.params.id)
      .populate('author', 'name avatar');
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    await post.addComment(text, req.user._id);

    const updatedPost = await Post.findById(req.params.id)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    const addedComment = updatedPost.comments[updatedPost.comments.length - 1];

    console.log('Comment added successfully:', addedComment);

    if (post.author._id.toString() !== req.user._id.toString()) {
      await createNotification(
        req,
        post.author._id,
        'comment',
        req.user._id,
        post._id,
        `${req.user.name} commented on your post: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`,
        addedComment._id
      );
    }

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      comment: addedComment,
      post: updatedPost
    });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding comment: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

router.post('/:id/share', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { sharedContent = '' } = req.body;
    const originalPost = await Post.findById(req.params.id)
      .populate('author', 'name avatar');
    
    if (!originalPost) {
      return res.status(404).json({
        success: false,
        message: 'Original post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    if (originalPost.privacy === 'private' && originalPost.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Cannot share private posts',
        code: 'CANNOT_SHARE_PRIVATE'
      });
    }

    const existingShare = originalPost.shares.find(share => 
      share.user.toString() === req.user._id.toString()
    );

    if (existingShare) {
      return res.status(400).json({
        success: false,
        message: 'You have already shared this post',
        code: 'ALREADY_SHARED'
      });
    }

    const sharePost = new Post({
      content: sharedContent,
      author: req.user._id,
      originalPost: originalPost._id,
      isShare: true,
      privacy: 'public'
    });

    await sharePost.save();
    await originalPost.sharePost(req.user._id, sharedContent);

    if (originalPost.author._id.toString() !== req.user._id.toString()) {
      await createNotification(
        req,
        originalPost.author._id,
        'share',
        req.user._id,
        originalPost._id,
        `${req.user.name} shared your post`
      );
    }

    await sharePost.populate('author', 'name avatar bio');
    await sharePost.populate('originalPost');
    await sharePost.populate({
      path: 'originalPost',
      populate: {
        path: 'author',
        select: 'name avatar'
      }
    });

    res.status(201).json({
      success: true,
      message: 'Post shared successfully',
      post: sharePost,
      originalPost: originalPost
    });
  } catch (error) {
    console.error('Share post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sharing post: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Get all posts with advanced filtering
// @route   GET /api/posts
// @access  Private
router.get('/', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = 'newest',
      author,
      tags,
      search
    } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = { isActive: true };
    
    if (author) query.author = author;

    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      query.tags = { $in: tagArray.map(tag => tag.toLowerCase()) };
    }

    if (search) {
      query.$or = [
        { content: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    let sortOptions = {};
    switch (sort) {
      case 'popular':
        sortOptions = { 'stats.engagement': -1, createdAt: -1 };
        break;
      case 'most_liked':
        sortOptions = { likesCount: -1, createdAt: -1 };
        break;
      case 'most_commented':
        sortOptions = { commentsCount: -1, createdAt: -1 };
        break;
      case 'oldest':
        sortOptions = { createdAt: 1 };
        break;
      default:
        sortOptions = { createdAt: -1 };
    }

    const posts = await Post.find(query)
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
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Post.countDocuments(query);

    const postsWithVirtuals = posts.map(post => ({
      ...post,
      likesCount: post.likes ? post.likes.length : 0,
      commentsCount: post.comments ? post.comments.length : 0,
      sharesCount: post.shares ? post.shares.length : 0
    }));

    res.json({
      success: true,
      posts: postsWithVirtuals,
      pagination: {
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        total,
        hasMore: pageNum < Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching posts',
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Get user feed
router.get('/feed', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const currentUser = await User.findById(req.user._id);
    const followingIds = currentUser.following;

    const posts = await Post.getFeed(req.user._id, followingIds, pageNum, limitNum);

    const total = await Post.countDocuments({
      author: { $in: [...followingIds, req.user._id] },
      isActive: true,
      privacy: { $in: ['public', 'followers'] }
    });

    res.json({
      success: true,
      posts,
      pagination: {
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        total,
        hasMore: pageNum < Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching feed',
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Get single post
router.get('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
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
      });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const author = await User.findById(post.author);
    const canView = post.canView(req.user._id, author.followers.includes(req.user._id));
    
    if (!canView) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this post',
        code: 'VIEW_NOT_AUTHORIZED'
      });
    }

    await post.incrementViews();

    res.json({
      success: true,
      post
    });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching post',
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Create a post
router.post('/', AuthMiddleware.authenticate, uploadAndProcess('image'), async (req, res) => {
  try {
    const { content, tags, privacy = 'public' } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Post content is required',
        code: 'CONTENT_REQUIRED'
      });
    }

    if (content.length > 280) {
      return res.status(400).json({
        success: false,
        message: 'Post content cannot exceed 280 characters',
        code: 'CONTENT_TOO_LONG'
      });
    }

    const postData = {
      content: content.trim(),
      author: req.user._id,
      privacy,
      tags: tags ? tags.split(',').map(tag => tag.trim().toLowerCase()) : []
    };

    if (req.fileInfo) {
      postData.image = {
        url: req.fileInfo.urls.original,
        thumbnail: req.fileInfo.urls.thumbnail,
        small: req.fileInfo.urls.small,
        medium: req.fileInfo.urls.medium,
        large: req.fileInfo.urls.large
      };
    }

    const post = new Post(postData);
    await post.save();
    await post.populate('author', 'name avatar bio');

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      post
    });
  } catch (error) {
    console.error('Create post error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map(e => e.message).join(', '),
        code: 'VALIDATION_ERROR'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while creating post',
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Update a post
router.put('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { content, tags, privacy } = req.body;
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this post',
        code: 'UPDATE_NOT_AUTHORIZED'
      });
    }

    const updateData = {};
    if (content) updateData.content = content.trim();
    if (tags) updateData.tags = tags.split(',').map(tag => tag.trim().toLowerCase());
    if (privacy) updateData.privacy = privacy;

    const updatedPost = await Post.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    )
    .populate('author', 'name avatar bio')
    .populate('comments.author', 'name avatar')
    .populate('comments.replies.author', 'name avatar')
    .populate('likes.user', 'name avatar')
    .populate('originalPost');

    res.json({
      success: true,
      message: 'Post updated successfully',
      post: updatedPost
    });
  } catch (error) {
    console.error('Update post error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map(e => e.message).join(', '),
        code: 'VALIDATION_ERROR'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while updating post',
      code: 'SERVER_ERROR'
    });
  }
});


router.delete('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const isAuthor = post.author.toString() === req.user._id.toString();
    
    if (!isAuthor) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this post. You can only delete your own posts.',
        code: 'DELETE_NOT_AUTHORIZED'
      });
    }

    // delete post
    await Post.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Post deleted successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting post: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Unshare a post
router.delete('/:id/share', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    await post.removeShare(req.user._id);

    await Post.findOneAndDelete({
      originalPost: post._id,
      author: req.user._id,
      isShare: true
    });

    res.json({
      success: true,
      message: 'Post unshared successfully'
    });
  } catch (error) {
    console.error('Unshare post error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while unsharing post: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

router.post('/:postId/comments/:commentId/like', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const post = await Post.findById(postId)
      .populate('author', 'name avatar')
      .populate('comments.author', 'name avatar');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
        code: 'COMMENT_NOT_FOUND'
      });
    }

    const alreadyLiked = comment.likes.some(
      like => like.user.toString() === req.user._id.toString()
    );

    let updatedPost;
    if (alreadyLiked) {
      updatedPost = await post.unlikeComment(commentId, req.user._id);
    } else {
      updatedPost = await post.likeComment(commentId, req.user._id);

      if (comment.author._id.toString() !== req.user._id.toString()) {
        await createNotification(
          req,
          comment.author._id,
          'like_comment',
          req.user._id,
          post._id,
          `${req.user.name} liked your comment: "${comment.text.substring(0, 50)}${comment.text.length > 50 ? '...' : ''}"`,
          commentId
        );
      }
    }

    await updatedPost.populate('author', 'name avatar bio');
    await updatedPost.populate('comments.author', 'name avatar');
    await updatedPost.populate('comments.replies.author', 'name avatar');
    await updatedPost.populate('likes.user', 'name avatar');

    res.json({
      success: true,
      message: alreadyLiked ? 'Comment unliked' : 'Comment liked',
      post: updatedPost
    });
  } catch (error) {
    console.error('Like comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while liking comment: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});


router.post('/:postId/comments/:commentId/replies', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Reply text is required',
        code: 'REPLY_TEXT_REQUIRED'
      });
    }

    const post = await Post.findById(postId)
      .populate('author', 'name avatar')
      .populate('comments.author', 'name avatar');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
        code: 'COMMENT_NOT_FOUND'
      });
    }

    const newReply = await post.addReply(commentId, text, req.user._id);

    if (comment.author._id.toString() !== req.user._id.toString()) {
      await createNotification(
        req,
        comment.author._id,
        'reply',
        req.user._id,
        post._id,
        `${req.user.name} replied to your comment: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`,
        commentId
      );
    }

    const updatedPost = await Post.findById(postId)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    res.status(201).json({
      success: true,
      message: 'Reply added successfully',
      reply: newReply,
      post: updatedPost
    });
  } catch (error) {
    console.error('Add reply error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding reply: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});


// @desc    Edit comment
router.put('/:postId/comments/:commentId', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required',
        code: 'COMMENT_TEXT_REQUIRED'
      });
    }

    const post = await Post.findById(postId);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    await post.editComment(commentId, text, req.user._id);

    const updatedPost = await Post.findById(postId)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    res.json({
      success: true,
      message: 'Comment updated successfully',
      post: updatedPost
    });
  } catch (error) {
    console.error('Edit comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while editing comment: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Delete comment
router.delete('/:postId/comments/:commentId', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const post = await Post.findById(postId);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    await post.deleteComment(commentId, req.user._id, req.user.role);

    const updatedPost = await Post.findById(postId)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    res.json({
      success: true,
      message: 'Comment deleted successfully',
      post: updatedPost
    });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting comment: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

// @desc    Get post comments
router.get('/:id/comments', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    const post = await Post.findById(req.params.id)
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .select('comments');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const sortedComments = post.comments.sort((a, b) => 
      new Date(b.createdAt) - new Date(a.createdAt)
    );

    // pagination 
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedComments = sortedComments.slice(startIndex, endIndex);

    res.json({
      success: true,
      comments: paginatedComments,
      pagination: {
        page: parseInt(page),
        pages: Math.ceil(sortedComments.length / limit),
        total: sortedComments.length,
        hasMore: endIndex < sortedComments.length
      }
    });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching comments',
      code: 'SERVER_ERROR'
    });
  }
});

// reply for comment
router.get('/:postId/comments/:commentId/replies', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    
    const post = await Post.findById(postId)
      .populate('comments.replies.author', 'name avatar');
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
        code: 'COMMENT_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      replies: comment.replies || []
    });
  } catch (error) {
    console.error('Get replies error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching replies',
      code: 'SERVER_ERROR'
    });
  }
});

//search post
router.get('/search', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { q: query, page = 1, limit = 10 } = req.query;
    
    if (!query || query.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long',
        code: 'QUERY_TOO_SHORT'
      });
    }

    const posts = await Post.searchPosts(query.trim(), parseInt(page), parseInt(limit));

    res.json({
      success: true,
      posts,
      query
    });
  } catch (error) {
    console.error('Search posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while searching posts',
      code: 'SERVER_ERROR'
    });
  }
});

//Get posts by tag
router.get('/tag/:tag', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const posts = await Post.getByTag(req.params.tag, parseInt(page), parseInt(limit));

    res.json({
      success: true,
      posts,
      tag: req.params.tag
    });
  } catch (error) {
    console.error('Get posts by tag error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching posts by tag',
      code: 'SERVER_ERROR'
    });
  }
});

router.post('/:postId/comments/:commentId/replies', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Reply text is required',
        code: 'REPLY_TEXT_REQUIRED'
      });
    }

    const post = await Post.findById(postId)
      .populate('author', 'name avatar')
      .populate('comments.author', 'name avatar');
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND'
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
        code: 'COMMENT_NOT_FOUND'
      });
    }

    const newReply = await post.addReply(commentId, text, req.user._id);

    const updatedPost = await Post.findById(postId)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('comments.replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    if (comment.author._id.toString() !== req.user._id.toString()) {
      await createNotification(
        req,
        comment.author._id,
        'reply',
        req.user._id,
        post._id,
        `${req.user.name} replied to your comment: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`,
        commentId 
      );
    }

    res.status(201).json({
      success: true,
      message: 'Reply added successfully',
      reply: newReply,
      post: updatedPost
    });
  } catch (error) {
    console.error('Add reply error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding reply: ' + error.message,
      code: 'SERVER_ERROR'
    });
  }
});

export default router;