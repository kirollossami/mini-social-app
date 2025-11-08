// routes/explore.js
import express from 'express';
import Post from '../models/Post.js';
import User from '../models/User.js';
import { AuthMiddleware } from '../middleware/auth.js';

const router = express.Router();

// @desc    Get users for explore page
// @route   GET /api/explore/users
// @access  Private
router.get('/users', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const users = await User.find({ 
      _id: { $ne: req.user._id }, 
      isActive: true 
    })
    .select('name avatar bio title skills followersCount postsCount')
    .sort({ followersCount: -1, postsCount: -1 })
    .limit(20)
    .lean();

    res.json({
      success: true,
      users: users.map(user => ({
        ...user,
        followersCount: user.followersCount || 0,
        postsCount: user.postsCount || 0
      }))
    });
  } catch (error) {
    console.error('Get explore users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching users'
    });
  }
});

// @desc    Get posts for explore page
// @route   GET /api/explore/posts
// @access  Private
router.get('/posts', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const posts = await Post.find({ 
      isActive: true,
      privacy: 'public'
    })
    .populate('author', 'name avatar')
    .select('content image tags likes comments shares createdAt location category')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

    const postsWithCounts = posts.map(post => ({
      ...post,
      likesCount: post.likes?.length || 0,
      commentsCount: post.comments?.length || 0,
      sharesCount: post.shares?.length || 0
    }));

    res.json({
      success: true,
      posts: postsWithCounts
    });
  } catch (error) {
    console.error('Get explore posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching posts'
    });
  }
});

// @desc    Get trending posts
// @route   GET /api/explore/trending
// @access  Private
router.get('/trending', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const posts = await Post.find({
      isActive: true,
      privacy: 'public',
      createdAt: { $gte: weekAgo }
    })
    .populate('author', 'name avatar')
    .select('content likes comments shares createdAt')
    .lean();

    // Calculate engagement score (likes + comments + shares)
    const postsWithEngagement = posts.map(post => ({
      ...post,
      engagement: (post.likes?.length || 0) + (post.comments?.length || 0) * 2 + (post.shares?.length || 0) * 3,
      likesCount: post.likes?.length || 0
    }));

    // Sort by engagement and get top 10
    const trendingPosts = postsWithEngagement
      .sort((a, b) => b.engagement - a.engagement)
      .slice(0, 10);

    res.json({
      success: true,
      posts: trendingPosts
    });
  } catch (error) {
    console.error('Get trending posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching trending posts'
    });
  }
});

export default router;