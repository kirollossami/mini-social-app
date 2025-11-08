// src/pages/Feed.js
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import PostList from '../components/PostList';
import CreatePost from '../components/CreatePost';
import Chat from '../components/Chat';
import Notification from '../components/Notification';
import { useAuth } from '../context/AuthContext';
import { 
  Users, 
  TrendingUp, 
  MessageCircle, 
  Bell,
  Video,
  Store,
  Calendar,
  HelpCircle,
  Wifi,
  Server,
  Cpu
} from 'lucide-react';

const Feed = () => {
  const { notification, handleCloseNotification, user } = useAuth();
  const location = useLocation();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [highlightedPostId, setHighlightedPostId] = useState(null);
  const postsContainerRef = useRef(null);
  const [activeTab, setActiveTab] = useState('all');

  // function to fetch all posts from database
  const fetchAllPosts = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      
      const response = await fetch('http://localhost:5000/api/posts?limit=50&sort=newest', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch posts');
      }

      const data = await response.json();
      
      if (data.success) {
        setPosts(data.posts || []);
      } else {
        throw new Error(data.message || 'Failed to fetch posts');
      }
    } catch (err) {
      console.error('Error fetching posts:', err);
      setError('Failed to load posts. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (location.state?.highlightPostId && location.state?.scrollToPost) {
      const postId = location.state.highlightPostId;
      setHighlightedPostId(postId);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .highlighted-post {
        border-left: 4px solid #1877f2 !important;
        background-color: #f0f2f5 !important;
        transition: all 0.3s ease-in-out !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  useEffect(() => {
    fetchAllPosts();
  }, []);

  const refreshPosts = () => {
    fetchAllPosts();
  };

  const handlePostCreated = (newPost) => {
    setPosts(prev => [newPost, ...prev]);
  };

  const handlePostDeleted = (deletedPostId) => {
    setPosts(prev => prev.filter(post => post._id !== deletedPostId));
  };

  const quickStats = {
    totalPosts: posts.length,
    activeToday: posts.filter(post => {
      const postDate = new Date(post.createdAt);
      const today = new Date();
      return postDate.toDateString() === today.toDateString();
    }).length,
    totalInteractions: posts.reduce((total, post) => {
      return total + (post.likes?.length || 0) + (post.comments?.length || 0);
    }, 0)
  };

  const sidebarLinks = [
    { icon: Users, label: 'Friends', path: '/friends' },
    { icon: Video, label: 'Watch', path: '/watch' },
    { icon: Store, label: 'Marketplace', path: '/marketplace' },
    { icon: Calendar, label: 'Events', path: '/events' },
    { icon: HelpCircle, label: 'Help & Support', path: '/help' },
  ];

  return (
    <div className="min-h-screen bg-gray-100">
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4">
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white rounded-lg shadow-sm p-4">
              <div className="flex items-center space-x-3 mb-4">
                <img
                  src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name}&background=1877f2&color=fff&size=128`}
                  alt={user?.name}
                  className="w-12 h-12 rounded-full border-2 border-blue-100"
                />
                <div>
                  <h3 className="font-semibold text-gray-900">{user?.name}</h3>
                  <p className="text-sm text-gray-500">Welcome back!</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-center border-t pt-3">
                <div>
                  <div className="font-bold text-gray-900">{quickStats.totalPosts}</div>
                  <div className="text-xs text-gray-500">Posts</div>
                </div>
                <div>
                  <div className="font-bold text-gray-900">{quickStats.activeToday}</div>
                  <div className="text-xs text-gray-500">Today</div>
                </div>
                <div>
                  <div className="font-bold text-gray-900">{quickStats.totalInteractions}</div>
                  <div className="text-xs text-gray-500">Interactions</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Your Shortcuts</h3>
              <div className="space-y-2">
                {sidebarLinks.map((link, index) => {
                  const IconComponent = link.icon;
                  return (
                    <a
                      key={index}
                      href={link.path}
                      className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <IconComponent className="w-5 h-5 text-gray-600" />
                      <span className="text-sm text-gray-700">{link.label}</span>
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <Wifi className="w-4 h-4 mr-2 text-green-500" />
                System Status
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Database</span>
                  <span className="flex items-center text-green-600">
                    <Server className="w-3 h-3 mr-1" />
                    Online
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">API</span>
                  <span className="flex items-center text-green-600">
                    <Cpu className="w-3 h-3 mr-1" />
                    Active
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <CreatePost onPostCreated={handlePostCreated} />

            <div className="bg-white rounded-lg shadow-sm">
              <div className="flex border-b">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`flex-1 py-3 text-sm font-medium ${
                    activeTab === 'all'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  All Posts
                </button>
                <button
                  onClick={() => setActiveTab('popular')}
                  className={`flex-1 py-3 text-sm font-medium ${
                    activeTab === 'popular'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Most Popular
                </button>
                <button
                  onClick={() => setActiveTab('following')}
                  className={`flex-1 py-3 text-sm font-medium ${
                    activeTab === 'following'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Following
                </button>
              </div>
            </div>

            {highlightedPostId && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  <span className="text-sm text-blue-800">Showing post from your notification</span>
                </div>
                <button
                  onClick={() => setHighlightedPostId(null)}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Dismiss
                </button>
              </div>
            )}

            {loading ? (
              <div className="bg-white rounded-lg shadow-sm p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading posts...</p>
              </div>
            ) : error ? (
              <div className="bg-white rounded-lg shadow-sm p-6 text-center">
                <div className="text-red-600 mb-3">Failed to load posts</div>
                <button 
                  onClick={refreshPosts}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm"
                >
                  Try Again
                </button>
              </div>
            ) : (
              <PostList 
                posts={posts} 
                loading={loading}
                onPostUpdate={refreshPosts}
                onPostDeleted={handlePostDeleted}
                showAllPosts={false}
                highlightedPostId={highlightedPostId}
              />
            )}

            {!loading && !error && posts.length === 0 && (
              <div className="bg-white rounded-lg shadow-sm p-8 text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MessageCircle className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">No posts yet</h3>
                <p className="text-gray-600 mb-4">Be the first to share something with your community</p>
                <CreatePost compact={true} onPostCreated={handlePostCreated} />
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white rounded-lg shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Sponsored</h3>
              <div className="text-sm text-gray-500 text-center py-4">
                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <TrendingUp className="w-6 h-6 text-gray-400" />
                </div>
                <p>Promote your business</p>
                <button className="text-blue-600 hover:text-blue-800 text-xs mt-1">
                  Create Ad
                </button>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm">
              <div className="p-4 border-b">
                <h3 className="font-semibold text-gray-900 flex items-center">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Contacts
                </h3>
              </div>
              <div className="max-h-80 overflow-y-auto">
                <Chat compact={true} />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Community Info</h3>
              <div className="space-y-3 text-sm text-gray-600">
                <div className="flex items-start space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-1.5"></div>
                  <span>All data stored securely</span>
                </div>
                <div className="flex items-start space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-1.5"></div>
                  <span>Real-time updates active</span>
                </div>
                <div className="flex items-start space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-1.5"></div>
                  <span>Secure authentication</span>
                </div>
              </div>
            </div>

            <div className="text-xs text-gray-500 space-y-1">
              <div className="flex flex-wrap gap-2">
                <a href="#" className="hover:underline">Privacy</a>
                <a href="#" className="hover:underline">Terms</a>
                <a href="#" className="hover:underline">Advertising</a>
                <a href="#" className="hover:underline">Cookies</a>
              </div>
              <div>MiniSocial © 2024</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Feed;