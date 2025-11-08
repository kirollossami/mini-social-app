/* eslint-disable no-undef */
/* eslint-disable no-unused-vars */
import bcrypt from 'bcryptjs';
import { sign } from 'jsonwebtoken';
import { PubSub } from 'graphql-subscriptions';

import User, { findById, find, findOne, findByIdAndUpdate } from '../models/User';
import Post, { find as _find, findById as _findById, findByIdAndDelete } from '../models/Post';
import Comment from '../models/Comment';

// Create PubSub instance for subscriptions
const pubsub = new PubSub();

// Subscription events
const EVENTS = {
  POST: {
    ADDED: 'POST_ADDED',
    UPDATED: 'POST_UPDATED',
    DELETED: 'POST_DELETED'
  },
  LIKE: {
    ADDED: 'LIKE_ADDED',
    REMOVED: 'LIKE_REMOVED'
  },
  COMMENT: {
    ADDED: 'COMMENT_ADDED',
    UPDATED: 'COMMENT_UPDATED',
    DELETED: 'COMMENT_DELETED'
  },
  MESSAGE: {
    SENT: 'MESSAGE_SENT'
  }
};

const resolvers = {
  Query: {
    // Get all posts with pagination
    getPosts: async (_, { limit = 10, page = 1 }, context) => {
      try {
        const skip = (page - 1) * limit;
        const posts = await _find()
          .populate('author', 'name avatar')
          .populate({
            path: 'comments.author',
            select: 'name avatar'
          })
          .populate({
            path: 'likes.user',
            select: 'name avatar'
          })
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit);
        
        return posts;
      } catch (error) {
        console.error('Error fetching posts:', error);
        throw new Error('Failed to fetch posts');
      }
    },

    // Get single post
    getPost: async (_, { id }, context) => {
      try {
        if (!id) {
          throw new Error('Post ID is required');
        }

        const post = await _findById(id)
          .populate('author', 'name avatar bio')
          .populate({
            path: 'comments.author',
            select: 'name avatar'
          })
          .populate({
            path: 'likes.user',
            select: 'name avatar'
          });
        
        if (!post) {
          throw new Error('Post not found');
        }
        
        return post;
      } catch (error) {
        console.error('Error fetching post:', error);
        throw new Error('Failed to fetch post');
      }
    },

    // Get current user
    getCurrentUser: async (_, __, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }
        
        const user = await findById(context.user._id)
          .select('-password')
          .populate('followers', 'name avatar')
          .populate('following', 'name avatar');
        
        if (!user) {
          throw new Error('User not found');
        }
        
        return user;
      } catch (error) {
        console.error('Error fetching current user:', error);
        throw new Error('Failed to fetch user data');
      }
    },

    // Get all users
    getUsers: async (_, { limit = 20, page = 1 }, context) => {
      try {
        const skip = (page - 1) * limit;
        const users = await find()
          .select('-password')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 });
        
        return users;
      } catch (error) {
        console.error('Error fetching users:', error);
        throw new Error('Failed to fetch users');
      }
    },

    // Get user by ID
    getUser: async (_, { id }, context) => {
      try {
        if (!id) {
          throw new Error('User ID is required');
        }

        const user = await findById(id)
          .select('-password')
          .populate('followers', 'name avatar')
          .populate('following', 'name avatar');
        
        if (!user) {
          throw new Error('User not found');
        }
        
        return user;
      } catch (error) {
        console.error('Error fetching user:', error);
        throw new Error('Failed to fetch user');
      }
    },

    // Get all user posts
    getUserPosts: async (_, { userId }, context) => {
      try {
        if (!userId) {
          throw new Error('User ID is required');
        }

        const posts = await _find({ author: userId })
          .populate('author', 'name avatar')
          .populate({
            path: 'comments.author',
            select: 'name avatar'
          })
          .sort({ createdAt: -1 });
        
        return posts;
      } catch (error) {
        console.error('Error fetching user posts:', error);
        throw new Error('Failed to fetch user posts');
      }
    },

    // Search posts
    searchPosts: async (_, { query }, context) => {
      try {
        if (!query || query.trim().length < 2) {
          throw new Error('Search query must be at least 2 characters long');
        }

        const posts = await _find({
          $or: [
            { content: { $regex: query, $options: 'i' } },
            { tags: { $in: [new RegExp(query, 'i')] } }
          ]
        })
        .populate('author', 'name avatar')
        .sort({ createdAt: -1 })
        .limit(20);
        
        return posts;
      } catch (error) {
        console.error('Error searching posts:', error);
        throw new Error('Failed to search posts');
      }
    },

    // Search users
    searchUsers: async (_, { query }, context) => {
      try {
        if (!query || query.trim().length < 2) {
          throw new Error('Search query must be at least 2 characters long');
        }

        const users = await find({
          $or: [
            { name: { $regex: query, $options: 'i' } },
            { email: { $regex: query, $options: 'i' } }
          ]
        })
        .select('-password')
        .limit(20);
        
        return users;
      } catch (error) {
        console.error('Error searching users:', error);
        throw new Error('Failed to search users');
      }
    },

    // Get user feed (posts from followed users)
    getFeed: async (_, { limit = 10, page = 1 }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        const currentUser = await findById(context.user._id);
        const skip = (page - 1) * limit;

        const posts = await _find({
          author: { $in: currentUser.following }
        })
        .populate('author', 'name avatar')
        .populate({
          path: 'comments.author',
          select: 'name avatar'
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
        
        return posts;
      } catch (error) {
        console.error('Error fetching feed:', error);
        throw new Error('Failed to fetch feed');
      }
    }
  },

  Mutation: {
    // User registration
    register: async (_, { name, email, password }) => {
      try {
        // Validate input
        if (!name || !email || !password) {
          throw new Error('All fields are required');
        }

        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long');
        }

        // Check if user exists
        const existingUser = await findOne({ email });
        if (existingUser) {
          throw new Error('User already exists with this email');
        }

        // Create new user
        const user = new User({ 
          name: name.trim(),
          email: email.toLowerCase().trim(),
          password 
        });
        await user.save();

        // Generate token
        const token = sign(
          { userId: user._id },
          process.env.JWT_SECRET || 'fallback_secret',
          { expiresIn: '7d' }
        );

        return {
          token,
          user: {
            ...user._doc,
            password: undefined
          }
        };
      } catch (error) {
        console.error('Registration error:', error);
        throw new Error(error.message);
      }
    },

    // User login
    login: async (_, { email, password }) => {
      try {
        if (!email || !password) {
          throw new Error('Email and password are required');
        }

        // Find user
        const user = await findOne({ email: email.toLowerCase().trim() });
        if (!user) {
          throw new Error('Invalid credentials');
        }

        // Check password
        const isValid = await user.comparePassword(password);
        if (!isValid) {
          throw new Error('Invalid credentials');
        }

        // Generate token
        const token = sign(
          { userId: user._id },
          process.env.JWT_SECRET || 'fallback_secret',
          { expiresIn: '7d' }
        );

        return {
          token,
          user: {
            ...user._doc,
            password: undefined
          }
        };
      } catch (error) {
        console.error('Login error:', error);
        throw new Error(error.message);
      }
    },

    // Create post
    createPost: async (_, { content, image, tags }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        if (!content || content.trim().length === 0) {
          throw new Error('Post content is required');
        }
        
        const post = new Post({
          content: content.trim(),
          author: context.user._id,
          image: image || '',
          tags: tags || []
        });

        await post.save();
        await post.populate('author', 'name avatar');
        
        // Publish subscription event
        pubsub.publish(EVENTS.POST.ADDED, {
          postAdded: post
        });
        
        return post;
      } catch (error) {
        console.error('Error creating post:', error);
        throw new Error('Failed to create post');
      }
    },

    // Update post
    updatePost: async (_, { id, content }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        if (!content || content.trim().length === 0) {
          throw new Error('Post content is required');
        }

        const post = await _findById(id);
        if (!post) {
          throw new Error('Post not found');
        }

        // Check ownership
        if (post.author.toString() !== context.user._id.toString()) {
          throw new Error('Not authorized to update this post');
        }

        post.content = content.trim();
        post.updatedAt = new Date();
        await post.save();

        await post.populate('author', 'name avatar');
        
        pubsub.publish(EVENTS.POST.UPDATED, {
          postUpdated: post
        });

        return post;
      } catch (error) {
        console.error('Error updating post:', error);
        throw new Error('Failed to update post');
      }
    },

    // Delete post
    deletePost: async (_, { id }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        const post = await _findById(id);
        if (!post) {
          throw new Error('Post not found');
        }

        // Check ownership
        if (post.author.toString() !== context.user._id.toString()) {
          throw new Error('Not authorized to delete this post');
        }

        await findByIdAndDelete(id);
        
        pubsub.publish(EVENTS.POST.DELETED, {
          postDeleted: id
        });

        return true;
      } catch (error) {
        console.error('Error deleting post:', error);
        throw new Error('Failed to delete post');
      }
    },

    // Like post
    likePost: async (_, { postId }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }
        
        const post = await _findById(postId);
        if (!post) {
          throw new Error('Post not found');
        }

        // Check if already liked
        const alreadyLiked = post.likes.some(like => 
          like.user.toString() === context.user._id.toString()
        );

        if (alreadyLiked) {
          throw new Error('Post already liked');
        }

        // Add like
        post.likes.push({ user: context.user._id });
        await post.save();

        await post.populate('author', 'name avatar');
        await post.populate('likes.user', 'name avatar');

        const newLike = post.likes[post.likes.length - 1];

        // Publish subscription event
        pubsub.publish(EVENTS.LIKE.ADDED, {
          postLiked: newLike
        });
        
        return post;
      } catch (error) {
        console.error('Error liking post:', error);
        throw new Error('Failed to like post');
      }
    },

    // Unlike post
    unlikePost: async (_, { postId }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }
        
        const post = await _findById(postId);
        if (!post) {
          throw new Error('Post not found');
        }

        // remove like
        post.likes = post.likes.filter(
          like => like.user.toString() !== context.user._id.toString()
        );
        await post.save();

        pubsub.publish(EVENTS.LIKE.REMOVED, {
          postUnliked: { postId, userId: context.user._id }
        });

        return post;
      } catch (error) {
        console.error('Error unliking post:', error);
        throw new Error('Failed to unlike post');
      }
    },

    // add comment
    addComment: async (_, { postId, text }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        if (!text || text.trim().length === 0) {
          throw new Error('Comment text is required');
        }
        
        const post = await _findById(postId);
        if (!post) {
          throw new Error('Post not found');
        }

        const comment = {
          text: text.trim(),
          author: context.user._id
        };

        post.comments.push(comment);
        await post.save();
        
        await post.populate('author', 'name avatar');
        await post.populate('comments.author', 'name avatar');
        
        const newComment = post.comments[post.comments.length - 1];

        // Publish subscription event
        pubsub.publish(EVENTS.COMMENT.ADDED, {
          commentAdded: newComment
        });

        return newComment;
      } catch (error) {
        console.error('Error adding comment:', error);
        throw new Error('Failed to add comment');
      }
    },

    // Update user profile
    updateProfile: async (_, { name, bio, avatar }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        const updateData = {};
        if (name && name.trim()) updateData.name = name.trim();
        if (bio !== undefined) updateData.bio = bio;
        if (avatar) updateData.avatar = avatar;

        if (Object.keys(updateData).length === 0) {
          throw new Error('No fields to update');
        }

        const user = await findByIdAndUpdate(
          context.user._id,
          updateData,
          { new: true, runValidators: true }
        ).select('-password');

        return user;
      } catch (error) {
        console.error('Error updating profile:', error);
        throw new Error('Failed to update profile');
      }
    },

    // Follow user
    followUser: async (_, { userId }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        if (userId === context.user._id.toString()) {
          throw new Error('Cannot follow yourself');
        }

        const userToFollow = await findById(userId);
        const currentUser = await findById(context.user._id);

        if (!userToFollow) {
          throw new Error('User not found');
        }

        // Check if already following
        const isFollowing = currentUser.following.includes(userId);
        if (isFollowing) {
          throw new Error('Already following this user');
        }

        // Add to following list
        currentUser.following.push(userId);
        await currentUser.save();

        // Add to followers list
        userToFollow.followers.push(context.user._id);
        await userToFollow.save();

        return userToFollow;
      } catch (error) {
        console.error('Error following user:', error);
        throw new Error('Failed to follow user');
      }
    },

    // Unfollow user
    unfollowUser: async (_, { userId }, context) => {
      try {
        if (!context.user) {
          throw new Error('Authentication required');
        }

        const currentUser = await findById(context.user._id);
        const userToUnfollow = await findById(userId);

        if (!userToUnfollow) {
          throw new Error('User not found');
        }

        // Remove from following list
        currentUser.following = currentUser.following.filter(
          id => id.toString() !== userId
        );
        await currentUser.save();

        // Remove from followers list
        userToUnfollow.followers = userToUnfollow.followers.filter(
          id => id.toString() !== context.user._id.toString()
        );
        await userToUnfollow.save();

        return userToUnfollow;
      } catch (error) {
        console.error('Error unfollowing user:', error);
        throw new Error('Failed to unfollow user');
      }
    }
  },

  Subscription: {
    // Post subscriptions
    postAdded: {
      subscribe: () => pubsub.asyncIterator([EVENTS.POST.ADDED])
    },
    
    postUpdated: {
      subscribe: () => pubsub.asyncIterator([EVENTS.POST.UPDATED])
    },

    postDeleted: {
      subscribe: () => pubsub.asyncIterator([EVENTS.POST.DELETED])
    },
    
    postLiked: {
      subscribe: () => pubsub.asyncIterator([EVENTS.LIKE.ADDED])
    },

    postUnliked: {
      subscribe: () => pubsub.asyncIterator([EVENTS.LIKE.REMOVED])
    },
    
    commentAdded: {
      subscribe: () => pubsub.asyncIterator([EVENTS.COMMENT.ADDED])
    }
  },

  // Field resolvers
  Post: {
    likesCount: (post) => post.likes.length,
    commentsCount: (post) => post.comments.length
  },

  User: {
    posts: async (user) => {
      try {
        return await _find({ author: user._id })
          .populate('author', 'name avatar')
          .populate({
            path: 'comments.author',
            select: 'name avatar'
          })
          .sort({ createdAt: -1 });
      } catch (error) {
        console.error('Error fetching user posts:', error);
        return [];
      }
    },

    followersCount: (user) => user.followers.length,
    followingCount: (user) => user.following.length
  },

  Comment: {
    author: async (comment) => {
      try {
        return await findById(comment.author).select('name avatar');
      } catch (error) {
        console.error('Error fetching comment author:', error);
        return null;
      }
    }
  }
};

export default resolvers;