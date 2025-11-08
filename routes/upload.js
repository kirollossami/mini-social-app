// routes/upload.js
import express from 'express';
import uploadMiddleware from '../middleware/upload.js';
import { AuthMiddleware } from '../middleware/auth.js';
import User from '../models/User.js';

const router = express.Router();

// @route   POST /api/upload/avatar
// @desc    Upload user avatar
// @access  Private
router.post('/avatar', AuthMiddleware.authenticate, uploadMiddleware.uploadSingle('avatar'), async (req, res) => {
  try {
    console.log('📤 Uploading avatar...', req.file);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
        code: 'NO_FILE'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }
    // Avatar update
    const avatarUrl = `/uploads/${req.file.filename}`;
    user.avatar = avatarUrl;
    await user.save();

    console.log('Avatar uploaded successfully:', avatarUrl);

    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      avatar: avatarUrl,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio
      }
    });

  } catch (error) {
    console.error('Error! Upload avatar error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while uploading avatar',
      code: 'SERVER_ERROR'
    });
  }
});

// @route   POST /api/upload/post-image
// @desc    Upload post image
// @access  Private
router.post('/post-image', AuthMiddleware.authenticate, uploadMiddleware.uploadSingle('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
        code: 'NO_FILE'
      });
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      image: imageUrl,
      fileInfo: {
        filename: req.file.filename,
        originalname: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });

  } catch (error) {
    console.error('Upload image error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while uploading image',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;