// src/components/PostList.js
import React, { useState, useEffect } from 'react';
import useSocket from '../hooks/useSocket';
import { useAuth } from '../context/AuthContext';
import CreatePost from './CreatePost';
import Post from './Post';

const PostList = ({ 
  posts: externalPosts, 
  loading: externalLoading, 
  onPostUpdate, 
  showAllPosts = true,
  highlightedPostId = null 
}) => {
  const [internalPosts, setInternalPosts] = useState([]);
  const [internalLoading, setInternalLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('newest');
  
  const { socket, isConnected, emit, on, off } = useSocket();
  const { user } = useAuth();

  // use external posts if provided, otherwise use internal state
  const posts = externalPosts !== undefined ? externalPosts : internalPosts;
  const loading = externalLoading !== undefined ? externalLoading : internalLoading;

  useEffect(() => {
    if (externalPosts === undefined) {
      fetchPosts();
    }
  }, [sortBy, externalPosts]);

  // handle highlighted post scroll effect
  useEffect(() => {
    if (highlightedPostId) {
      console.log('Highlighted post ID received:', highlightedPostId);
      
      const timer = setTimeout(() => {
        const postElement = document.querySelector(`[data-post-id="${highlightedPostId}"]`);
        if (postElement) {
          console.log('📍 Found highlighted post element, scrolling...');
          postElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          
          // add highlight effect
          postElement.classList.add('ring-4', 'ring-blue-400', 'bg-blue-50');
          setTimeout(() => {
            postElement.classList.remove('ring-4', 'ring-blue-400', 'bg-blue-50');
          }, 4000);
        } else {
          console.log('Highlighted post element not found');
        }
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [highlightedPostId, posts]);

  // Listen to socket events
  useEffect(() => {
    if (socket && isConnected) {
      console.log('Setting up socket listeners in PostList');

      // Use safe on from useSocket
      on('post_added', (newPost) => {
        console.log('📝 New post from ALL USERS received:', newPost);
        if (externalPosts === undefined) {
          setInternalPosts(prev => [newPost, ...prev]);
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('post_updated', (updatedPost) => {
        console.log('🔄 Post updated from ALL USERS:', updatedPost);
        if (externalPosts === undefined) {
          setInternalPosts(prev => prev.map(post => 
            post._id === updatedPost._id ? updatedPost : post
          ));
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('post_liked', (data) => {
        console.log('❤️ Post liked from ALL USERS:', data);
        if (externalPosts === undefined) {
          setInternalPosts(prev => prev.map(post => 
            post._id === data.postId ? { ...post, likes: data.likes } : post
          ));
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('post_shared', (data) => {
        console.log('🔄 Post shared from ALL USERS:', data);
        if (externalPosts === undefined) {
          setInternalPosts(prev => [data.newPost, ...prev]);
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('comment_added', (data) => {
        console.log('💬 Comment added from ALL USERS:', data);
        if (externalPosts === undefined) {
          setInternalPosts(prev => prev.map(post => 
            post._id === data.postId 
              ? { 
                  ...post, 
                  comments: [...(post.comments || []), data.comment] 
                } 
              : post
          ));
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('reply_added', (data) => {
        console.log('💬 Reply added from ALL USERS:', data);
        if (externalPosts === undefined) {
          setInternalPosts(prev => prev.map(post => 
            post._id === data.postId 
              ? {
                  ...post,
                  comments: post.comments?.map(comment =>
                    comment._id === data.commentId
                      ? { ...comment, replies: [...(comment.replies || []), data.reply] }
                      : comment
                  )
                }
              : post
          ));
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      on('post_deleted', (deletedPostId) => {
        console.log('🗑️ Post deleted from ALL USERS:', deletedPostId);
        if (externalPosts === undefined) {
          setInternalPosts(prev => prev.filter(post => post._id !== deletedPostId));
        } else if (onPostUpdate) {
          onPostUpdate();
        }
      });

      return () => {
        console.log('🧹 Cleaning up PostList socket listeners');
        off('post_added');
        off('post_updated');
        off('post_liked');
        off('post_shared');
        off('comment_added');
        off('reply_added');
        off('post_deleted');
      };
    }
  }, [socket, isConnected, externalPosts, onPostUpdate, on, off]);

  const fetchPosts = async () => {
    try {
      setInternalLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      
      const url = `http://localhost:5000/api/posts?sort=${sortBy}&limit=50`;
      
      console.log('📡 Fetching ALL posts from:', url);
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch posts');
      }

      const data = await response.json();
      
      if (data.success) {
        console.log(`Loaded ${data.posts.length} posts from ALL users`);
        setInternalPosts(data.posts || []);
      } else {
        throw new Error(data.message || 'Failed to fetch posts');
      }
    } catch (err) {
      console.error('Error fetching posts:', err);
      setError(err.message);
    } finally {
      setInternalLoading(false);
    }
  };

  const handlePostCreated = (newPost) => {
    console.log('New post created:', newPost);
    if (externalPosts === undefined) {
      setInternalPosts(prev => [newPost, ...prev]);
    } else if (onPostUpdate) {
      onPostUpdate();
    }
  };

  const handlePostUpdate = () => {
    console.log('Post updated, refreshing...');
    if (externalPosts === undefined) {
      fetchPosts();
    } else if (onPostUpdate) {
      onPostUpdate();
    }
  };

  const refreshPosts = () => {
    if (externalPosts === undefined) {
      fetchPosts();
    } else if (onPostUpdate) {
      onPostUpdate();
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading posts from ALL users...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md mx-auto">
          <div className="text-red-600 text-lg mb-2">❌ Error Loading Posts</div>
          <p className="text-red-500 mb-4">{error}</p>
          <button 
            onClick={refreshPosts}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center space-x-2"
          >
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {showAllPosts && (
        <CreatePost onPostCreated={handlePostCreated} />
      )}

      <div className={`p-3 rounded-lg text-sm ${
        isConnected 
          ? 'bg-green-100 text-green-800 border border-green-200' 
          : 'bg-yellow-100 text-yellow-800 border border-yellow-200'
      }`}>
        {isConnected ? '✅ Real-time updates enabled for ALL posts' : '🔌 Connecting to real-time service...'}
      </div>

      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Community Posts</h2>
          <p className="text-sm text-gray-600">Posts from ALL users in the community</p>
        </div>
        
        <div className="flex items-center space-x-4">
          <select 
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          >
            <option value="newest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="most_liked">Most Liked</option>
            <option value="most_commented">Most Comments</option>
            <option value="most_shared">Most Shared</option>
            <option value="oldest">Oldest First</option>
          </select>
          
          <button 
            onClick={refreshPosts}
            className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors flex items-center space-x-2 text-sm"
          >
            <span>🔄</span>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-blue-600 font-semibold">📊 Total Posts:</span>
            <span className="text-blue-800 font-bold">{posts.length}</span>
          </div>
          <div className="text-sm text-blue-600">
            Showing posts from ALL community members
          </div>
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="text-6xl mb-4">📝</div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Posts in Community Yet</h3>
          <p className="text-gray-600 mb-6">Be the first one to share something with the community!</p>
          <CreatePost compact={true} onPostCreated={handlePostCreated} />
        </div>
      ) : (
        posts.map((post) => (
          <div 
            key={post._id}
            data-post-id={post._id}
            className={`transition-all duration-300 ${
              highlightedPostId === post._id 
                ? 'ring-4 ring-blue-400 bg-blue-50 rounded-xl' 
                : ''
            }`}
          >
            <Post 
              post={post} 
              onUpdate={handlePostUpdate}
            />
          </div>
        ))
      )}

      {posts.length > 0 && (
        <div className="text-center">
          <button 
            onClick={refreshPosts}
            className="bg-white border border-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-50 transition-colors flex items-center space-x-2 mx-auto"
          >
            <span>Load New Posts</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default PostList;