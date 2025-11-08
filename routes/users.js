// routes/users.js
import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import { AuthMiddleware } from '../middleware/auth.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/avatars';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'avatar-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit maximum
  }
});

// Apply authentication to all routes
router.use(AuthMiddleware.authenticate);

/**
 * @route   POST /api/users/upload-avatar
 * @desc    Upload user avatar
 * @access  Private
 */
router.post('/upload-avatar', upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No avatar file provided',
        code: 'NO_FILE_PROVIDED'
      });
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  
    const currentUser = await User.findById(req.user._id);
    
    if (currentUser.avatar && currentUser.avatar.startsWith('/uploads/avatars/')) {
      const oldAvatarPath = path.join(process.cwd(), currentUser.avatar);
      if (fs.existsSync(oldAvatarPath)) {
        fs.unlinkSync(oldAvatarPath);
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: avatarUrl },
      { new: true }
    ).select('-password')
     .populate('followers', 'name avatar bio')
     .populate('following', 'name avatar bio');

    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      avatar: avatarUrl,
      user: updatedUser
    });
  } catch (error) {
    console.error('Upload avatar error:', error);
    
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File size too large. Maximum size is 5MB.',
          code: 'FILE_TOO_LARGE'
        });
      }
    }

    res.status(500).json({
      success: false,
      message: 'Server error while uploading avatar',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   DELETE /api/users/avatar
 * @desc    Remove user avatar
 * @access  Private
 */
router.delete('/avatar', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    if (!user.avatar) {
      return res.status(400).json({
        success: false,
        message: 'No avatar to remove',
        code: 'NO_AVATAR'
      });
    }

    if (user.avatar.startsWith('/uploads/avatars/')) {
      const avatarPath = path.join(process.cwd(), user.avatar);
      if (fs.existsSync(avatarPath)) {
        fs.unlinkSync(avatarPath);
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: '' },
      { new: true }
    ).select('-password')
     .populate('followers', 'name avatar bio')
     .populate('following', 'name avatar bio');

    res.json({
      success: true,
      message: 'Avatar removed successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Remove avatar error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while removing avatar',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('followers', 'name avatar bio')
      .populate('following', 'name avatar bio')
      .populate('connections.user', 'name avatar bio')
      .populate('connectionRequests.from', 'name avatar bio');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      user: user
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching profile',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private
 */
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password')
      .populate('followers', 'name avatar bio')
      .populate('following', 'name avatar bio')
      .populate('connections.user', 'name avatar bio');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      user: user
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   PUT /api/users/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', async (req, res) => {
  try {
    const { name, bio, website, location } = req.body;
    
    const updateData = {};
    if (name) updateData.name = name.trim();
    if (bio !== undefined) updateData.bio = bio;
    if (website) updateData.website = website.trim();
    if (location) updateData.location = location.trim();

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { 
        new: true, 
        runValidators: true 
      }
    ).select('-password')
     .populate('followers', 'name avatar bio')
     .populate('following', 'name avatar bio')
     .populate('connections.user', 'name avatar bio');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: user
    });
  } catch (error) {
    console.error('Update profile error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map(e => e.message).join(', '),
        code: 'VALIDATION_ERROR'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while updating profile',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   POST /api/users/follow/:id
 * @desc    Follow a user
 * @access  Private
 */
router.post('/follow/:id', async (req, res) => {
  try {
    const userToFollowId = req.params.id;
    
    if (userToFollowId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot follow yourself',
        code: 'CANNOT_FOLLOW_SELF'
      });
    }

    const userToFollow = await User.findById(userToFollowId);
    const currentUser = await User.findById(req.user._id);

    if (!userToFollow) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const isFollowing = currentUser.following.includes(userToFollowId);
    if (isFollowing) {
      return res.status(400).json({
        success: false,
        message: 'Already following this user',
        code: 'ALREADY_FOLLOWING'
      });
    }

    currentUser.following.push(userToFollowId);
    await currentUser.save();

    userToFollow.followers.push(req.user._id);
    await userToFollow.save();

    await Notification.createFollowNotification(req.user._id, userToFollowId);

    await currentUser.populate('following', 'name avatar bio');
    await userToFollow.populate('followers', 'name avatar bio');

    res.json({
      success: true,
      message: `You are now following ${userToFollow.name}`,
      following: currentUser.following,
      user: userToFollow
    });
  } catch (error) {
    console.error('Follow user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while following user',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   POST /api/users/unfollow/:id
 * @desc    Unfollow a user
 * @access  Private
 */
router.post('/unfollow/:id', async (req, res) => {
  try {
    const userToUnfollowId = req.params.id;

    const userToUnfollow = await User.findById(userToUnfollowId);
    const currentUser = await User.findById(req.user._id);

    if (!userToUnfollow) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }
    const isFollowing = currentUser.following.includes(userToUnfollowId);
    if (!isFollowing) {
      return res.status(400).json({
        success: false,
        message: 'Not following this user',
        code: 'NOT_FOLLOWING'
      });
    }

    currentUser.following = currentUser.following.filter(
      id => id.toString() !== userToUnfollowId
    );
    await currentUser.save();

    userToUnfollow.followers = userToUnfollow.followers.filter(
      id => id.toString() !== req.user._id.toString()
    );
    await userToUnfollow.save();

    await currentUser.populate('following', 'name avatar bio');
    await userToUnfollow.populate('followers', 'name avatar bio');

    res.json({
      success: true,
      message: `You have unfollowed ${userToUnfollow.name}`,
      following: currentUser.following,
      user: userToUnfollow
    });
  } catch (error) {
    console.error('Unfollow user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while unfollowing user',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   POST /api/users/connection-request/:id
 * @desc    Send connection request to user
 * @access  Private
 */
router.post('/connection-request/:id', async (req, res) => {
  try {
    const targetUserId = req.params.id;
    
    if (targetUserId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot send connection request to yourself',
        code: 'CANNOT_CONNECT_SELF'
      });
    }

    const currentUser = await User.findById(req.user._id);
    const targetUser = await User.findById(targetUserId);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // check if already connected
    if (currentUser.connections.some(conn => conn.user.equals(targetUserId))) {
      return res.status(400).json({
        success: false,
        message: 'Already connected with this user',
        code: 'ALREADY_CONNECTED'
      });
    }

    // check if request already sent
    const existingRequest = targetUser.connectionRequests.find(
      req => req.from.equals(currentUser._id) && req.status === 'pending'
    );
    
    if (existingRequest) {
      return res.status(400).json({
        success: false,
        message: 'Connection request already sent',
        code: 'REQUEST_ALREADY_SENT'
      });
    }

    // send connection request
    targetUser.connectionRequests.push({
      from: currentUser._id,
      status: 'pending'
    });

    await targetUser.save();

    const lastRequest = targetUser.connectionRequests[targetUser.connectionRequests.length - 1];
    
    // Create notification
    await Notification.createConnectionRequest(req.user._id, targetUserId, lastRequest._id);

    res.json({
      success: true,
      message: 'Connection request sent successfully',
      requestId: lastRequest._id
    });
  } catch (error) {
    console.error('Send connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending connection request',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   POST /api/users/connection-request/:requestId/accept
 * @desc    Accept connection request
 * @access  Private
 */
router.post('/connection-request/:requestId/accept', async (req, res) => {
  try {
    const { requestId } = req.params;
    const currentUser = await User.findById(req.user._id);
    
    // Find the request
    const request = currentUser.connectionRequests.id(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Connection request not found',
        code: 'REQUEST_NOT_FOUND'
      });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Connection request already processed',
        code: 'REQUEST_ALREADY_PROCESSED'
      });
    }

    const fromUser = await User.findById(request.from);
    if (!fromUser) {
      return res.status(404).json({
        success: false,
        message: 'User who sent the request not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // add to connections for both users
    currentUser.connections.push({ user: request.from });
    fromUser.connections.push({ user: currentUser._id });

    // update request status
    request.status = 'accepted';

    await currentUser.save();
    await fromUser.save();

    // create notifications
    await Notification.createConnectionAccepted(request.from, req.user._id);
    await Notification.createNewConnection(req.user._id, request.from);
    await Notification.createNewConnection(request.from, req.user._id);

    // populate user data for response
    await currentUser.populate('connections.user', 'name avatar bio');
    await fromUser.populate('connections.user', 'name avatar bio');

    res.json({
      success: true,
      message: 'Connection request accepted successfully',
      connection: currentUser.connections.find(conn => conn.user._id.equals(request.from))
    });
  } catch (error) {
    console.error('Accept connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while accepting connection request',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   POST /api/users/connection-request/:requestId/reject
 * @desc    Reject connection request
 * @access  Private
 */
router.post('/connection-request/:requestId/reject', async (req, res) => {
  try {
    const { requestId } = req.params;
    const currentUser = await User.findById(req.user._id);
    
    // Find the request
    const request = currentUser.connectionRequests.id(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Connection request not found',
        code: 'REQUEST_NOT_FOUND'
      });
    }

    // update request status
    request.status = 'rejected';
    await currentUser.save();

    // create rejection notification
    await Notification.createConnectionRejected(request.from, req.user._id);

    res.json({
      success: true,
      message: 'Connection request rejected successfully'
    });
  } catch (error) {
    console.error('Reject connection request error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while rejecting connection request',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   DELETE /api/users/connection/:userId
 * @desc    Remove connection
 * @access  Private
 */
router.delete('/connection/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUser = await User.findById(req.user._id);
    
    // remove connection from current user
    currentUser.connections = currentUser.connections.filter(
      conn => !conn.user.equals(userId)
    );
    await currentUser.save();

    // remove connection from the other user
    const otherUser = await User.findById(userId);
    if (otherUser) {
      otherUser.connections = otherUser.connections.filter(
        conn => !conn.user.equals(req.user._id)
      );
      await otherUser.save();
    }

    res.json({
      success: true,
      message: 'Connection removed successfully'
    });
  } catch (error) {
    console.error('Remove connection error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while removing connection',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/connection-requests/pending
 * @desc    Get pending connection requests
 * @access  Private
 */
router.get('/connection-requests/pending', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.user._id)
      .populate({
        path: 'connectionRequests.from',
        select: 'name avatar bio',
        match: { 
          isActive: true 
        }
      })
      .select('connectionRequests');

    const pendingRequests = user.connectionRequests
      .filter(req => req.status === 'pending' && req.from)
      .slice(skip, skip + limit);

    const total = user.connectionRequests.filter(req => req.status === 'pending').length;

    res.json({
      success: true,
      connectionRequests: pendingRequests,
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get connection requests error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching connection requests',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/connections
 * @desc    Get user connections
 * @access  Private
 */
router.get('/connections', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.user._id)
      .populate({
        path: 'connections.user',
        select: 'name avatar bio',
        options: {
          skip: skip,
          limit: limit,
          sort: { name: 1 }
        }
      })
      .select('connections');

    const total = user.connections.length;

    res.json({
      success: true,
      connections: user.connections,
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get connections error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching connections',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/connections/suggestions
 * @desc    Get connection suggestions
 * @access  Private
 */
router.get('/connections/suggestions', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    const suggestions = await User.getConnectionSuggestions(req.user._id, limit);

    res.json({
      success: true,
      suggestions: suggestions,
      count: suggestions.length
    });
  } catch (error) {
    console.error('Get connection suggestions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching connection suggestions',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id/connections
 * @desc    Get user connections by user ID
 * @access  Private
 */
router.get('/:id/connections', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id)
      .populate({
        path: 'connections.user',
        select: 'name avatar bio',
        options: {
          skip: skip,
          limit: limit,
          sort: { name: 1 }
        }
      })
      .select('connections name avatar');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const total = user.connections.length;

    res.json({
      success: true,
      connections: user.connections,
      user: {
        name: user.name,
        avatar: user.avatar
      },
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get user connections error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user connections',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id/followers
 * @desc    Get user's followers
 * @access  Private
 */
router.get('/:id/followers', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id)
      .populate({
        path: 'followers',
        select: 'name avatar bio',
        options: {
          skip: skip,
          limit: limit,
          sort: { name: 1 }
        }
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const total = user.followers.length;

    res.json({
      success: true,
      followers: user.followers,
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get followers error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching followers',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id/following
 * @desc    Get users that the user is following
 * @access  Private
 */
router.get('/:id/following', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id)
      .populate({
        path: 'following',
        select: 'name avatar bio',
        options: {
          skip: skip,
          limit: limit,
          sort: { name: 1 }
        }
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const total = user.following.length;

    res.json({
      success: true,
      following: user.following,
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get following error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching following',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id/posts
 * @desc    Get user's posts
 * @access  Private
 */
router.get('/:id/posts', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const query = { author: req.params.id };

    const posts = await Post.find(query)
      .populate('author', 'name avatar bio')
      .populate('comments.author', 'name avatar')
      .populate('likes.user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments(query);

    res.json({
      success: true,
      posts: posts,
      pagination: {
        page,
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user posts',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/search
 * @desc    Search users
 * @access  Private
 */
router.get('/search', async (req, res) => {
  try {
    const { q: query, page = 1, limit = 20 } = req.query;
    
    if (!query || query.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long',
        code: 'QUERY_TOO_SHORT'
      });
    }

    const users = await User.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } }
      ]
    })
    .select('name avatar bio')
    .limit(parseInt(limit));

    res.json({
      success: true,
      users: users,
      query: query,
      count: users.length
    });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while searching users',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/:id/stats
 * @desc    Get user statistics
 * @access  Private
 */
router.get('/:id/stats', async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const [
      totalPosts,
      totalLikesReceived,
      totalCommentsReceived
    ] = await Promise.all([
      Post.countDocuments({ author: userId }),
      Post.aggregate([
        { $match: { author: new mongoose.Types.ObjectId(userId) } },
        { $project: { likesCount: { $size: '$likes' } } },
        { $group: { _id: null, total: { $sum: '$likesCount' } } }
      ]),
      Post.aggregate([
        { $match: { author: new mongoose.Types.ObjectId(userId) } },
        { $project: { commentsCount: { $size: '$comments' } } },
        { $group: { _id: null, total: { $sum: '$commentsCount' } } }
      ])
    ]);

    const stats = {
      totalPosts: totalPosts,
      totalLikesReceived: totalLikesReceived[0]?.total || 0,
      totalCommentsReceived: totalCommentsReceived[0]?.total || 0,
      totalFollowers: user.followers.length,
      totalFollowing: user.following.length,
      totalConnections: user.connections.length,
      pendingConnectionRequests: user.connectionRequests.filter(req => req.status === 'pending').length
    };

    res.json({
      success: true,
      stats: stats
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user statistics',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   GET /api/users/suggestions
 * @desc    Get user suggestions (people to follow)
 * @access  Private
 */
router.get('/suggestions', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    const suggestions = await User.find({
      _id: { $ne: req.user._id },
      followers: { $ne: req.user._id }
    })
    .select('name avatar bio followers')
    .limit(limit);

    res.json({
      success: true,
      suggestions: suggestions,
      count: suggestions.length
    });
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching suggestions',
      code: 'SERVER_ERROR'
    });
  }
});

/**
 * @route   DELETE /api/users/profile
 * @desc    Delete user account
 * @access  Private
 */
router.delete('/profile', async (req, res) => {
  try {
    const { confirmation } = req.body;
    
    if (confirmation !== 'DELETE MY ACCOUNT') {
      return res.status(400).json({
        success: false,
        message: 'Confirmation text is required to delete account',
        code: 'CONFIRMATION_REQUIRED'
      });
    }

    const userId = req.user._id;

    // delete user's posts
    await Post.deleteMany({ author: userId });

    // remove user from followers/following lists of other users
    await User.updateMany(
      { followers: userId },
      { $pull: { followers: userId } }
    );

    await User.updateMany(
      { following: userId },
      { $pull: { following: userId } }
    );

    // remove user from connections and connection requests
    await User.updateMany(
      { 
        $or: [
          { 'connections.user': userId },
          { 'connectionRequests.from': userId }
        ]
      },
      {
        $pull: {
          connections: { user: userId },
          connectionRequests: { from: userId }
        }
      }
    );

    // delete user's comments from posts
    await Post.updateMany(
      {},
      { $pull: { comments: { author: userId } } }
    );

    // delete user's likes from posts
    await Post.updateMany(
      {},
      { $pull: { likes: { user: userId } } }
    );

    // delete user's notifications
    await Notification.deleteMany({ 
      $or: [
        { userId: userId },
        { fromUser: userId }
      ]
    });

    // finally delete the user
    await User.findByIdAndDelete(userId);

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting account',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;