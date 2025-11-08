/* eslint-disable no-unused-vars */
/* eslint-disable no-undef */
import jwt from 'jsonwebtoken';
const { verify, sign } = jwt;
import User from '../models/User.js';

// make auth functions
const auth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided, authorization denied',
        code: 'NO_TOKEN'
      });
    }

    const decoded = verifyToken(token);
    const user = await findUser(decoded.userId);
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token is not valid',
        code: 'INVALID_TOKEN'
      });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    const errorResponse = handleAuthError(error);
    return res.status(errorResponse.status).json({
      success: false,
      message: errorResponse.message,
      code: errorResponse.code
    });
  }
};

// assistance functions
const extractToken = (req) => {
  const authHeader = req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.replace('Bearer ', '');
  }
  return req.query.token || req.body.token || null;
};

const verifyToken = (token) => {
  return verify(token, process.env.JWT_SECRET || 'fallback_secret');
};

const findUser = async (userId) => {
  return await User.findById(userId)
    .select('-password')
    .populate('followers', 'name avatar')
    .populate('following', 'name avatar');
};

const handleAuthError = (error) => {
  switch (error.name) {
    case 'JsonWebTokenError':
      return { status: 401, message: 'Invalid token', code: 'INVALID_TOKEN' };
    case 'TokenExpiredError':
      return { status: 401, message: 'Token has expired', code: 'TOKEN_EXPIRED' };
    default:
      return { status: 401, message: 'Authentication failed', code: 'AUTH_FAILED' };
  }
};

// Adding Middleware
const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = verifyToken(token);
      const user = await findUser(decoded.userId);
      req.user = user;
      req.token = token;
    }
    next();
  } catch {
    next();
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      code: 'AUTH_REQUIRED'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required',
      code: 'ADMIN_REQUIRED'
    });
  }

  next();
};

const requireOwnership = (paramName = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    const resourceUserId = req.params[paramName];
    
    if (req.user._id.toString() !== resourceUserId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this resource',
        code: 'OWNERSHIP_REQUIRED'
      });
    }

    next();
  };
};

const createRateLimiter = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const attempts = new Map();

  return (req, res, next) => {
    const ip = req.ip;
    const now = Date.now();
    
    if (!attempts.has(ip)) {
      attempts.set(ip, { count: 1, firstAttempt: now });
      return next();
    }

    const userAttempts = attempts.get(ip);
    
    if (now - userAttempts.firstAttempt > windowMs) {
      attempts.set(ip, { count: 1, firstAttempt: now });
      return next();
    }

    userAttempts.count++;

    if (userAttempts.count > maxAttempts) {
      return res.status(429).json({
        success: false,
        message: 'Too many authentication attempts. Please try again later.',
        code: 'RATE_LIMITED'
      });
    }

    next();
  };
};

// Generate Token 
const generateToken = (userId, expiresIn = '7d') => {
  return sign({ userId }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn });
};

const verifyTokenSafe = (token) => {
  try {
    return verify(token, process.env.JWT_SECRET || 'fallback_secret');
  } catch {
    return null;
  }
};

// Auth-midddleware
const AuthMiddleware = {
  authenticate: auth,
  optionalAuth,
  requireAdmin,
  requireOwnership,
  createRateLimiter,
  extractToken,
  verifyToken,
  findUser,
  handleAuthError,
  generateToken,
  verifyTokenSafe
};

export {
  AuthMiddleware,
  auth,
  optionalAuth,
  requireAdmin,
  requireOwnership,
  createRateLimiter,
  generateToken,
  verifyTokenSafe
};

export default auth;