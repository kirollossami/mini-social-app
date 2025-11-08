import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Notification from '../components/Notification';
import { Search, Users, TrendingUp, MapPin, Calendar, Filter, MessageCircle, UserPlus, UserCheck, Clock } from 'lucide-react';

const Explore = () => {
  const { user: currentUser, notification, handleCloseNotification } = useAuth();
  const [activeTab, setActiveTab] = useState('people');
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    category: 'all',
    sortBy: 'newest',
    location: ''
  });
  const [connectionStatus, setConnectionStatus] = useState({});
  const [actionLoading, setActionLoading] = useState({});

  useEffect(() => {
    if (users.length > 0) {
      fetchConnectionStatuses(users);
    }
  }, [activeTab, searchQuery]);

  // Fetch explore data from database
  const fetchExploreData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const [usersRes, postsRes, trendingRes] = await Promise.all([
        fetch('http://localhost:5000/api/users?limit=100', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('http://localhost:5000/api/posts?limit=50', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('http://localhost:5000/api/posts?sort=popular&limit=10', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        const filteredUsers = usersData.users?.filter(user => user._id !== currentUser?._id) || [];
        setUsers(filteredUsers);
        
        fetchConnectionStatuses(filteredUsers);
      }

      if (postsRes.ok) {
        const postsData = await postsRes.json();
        setPosts(postsData.posts || []);
      }

      if (trendingRes.ok) {
        const trendingData = await trendingRes.json();
        setTrendingPosts(trendingData.posts || []);
      }

    } catch (error) {
      console.error('Error fetching explore data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConnectionStatuses = async (usersList) => {
    try {
      const token = localStorage.getItem('token');
      const statuses = {};

      for (const user of usersList) {
        if (user._id === currentUser?._id) continue;
        
        const response = await fetch(`http://localhost:5000/api/connects/status/${user._id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
          const data = await response.json();
          statuses[user._id] = data.status;
        } else {
          statuses[user._id] = 'not_connected';
        }
      }

      setConnectionStatus(statuses);
    } catch (error) {
      console.error('Error fetching connection statuses:', error);

      const defaultStatuses = {};
      usersList.forEach(user => {
        if (user._id !== currentUser?._id) {
          defaultStatuses[user._id] = 'not_connected';
        }
      });
      setConnectionStatus(defaultStatuses);
    }
  };

  const handleConnectionRequest = async (targetUserId) => {
  const currentStatus = connectionStatus[targetUserId];

  if (currentStatus === 'accepted' || currentStatus === 'pending') {
    console.warn('Already connected or pending');
    return;
  }

  try {
    setActionLoading(prev => ({ ...prev, [targetUserId]: true }));
    const token = localStorage.getItem('token');

    setConnectionStatus(prev => ({
      ...prev,
      [targetUserId]: 'pending'
    }));

    const response = await fetch('http://localhost:5000/api/connects/request', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        recipientId: targetUserId,
        message: `Hi, I'd like to connect with you!`
      })
    });

    const data = await response.json();

    if (!data.success) {
      setConnectionStatus(prev => ({
        ...prev,
        [targetUserId]: 'not_connected'
      }));
      console.error('Failed to send connection request:', data.message);
    }

  } catch (error) {
    console.error('Error sending connection request:', error);

    setConnectionStatus(prev => ({
      ...prev,
      [targetUserId]: 'not_connected'
    }));
  } finally {
    setActionLoading(prev => ({ ...prev, [targetUserId]: false }));
  }
};

  const handleAcceptConnection = async (connectId) => {
    try {
      setActionLoading(prev => ({ ...prev, [connectId]: true }));
      const token = localStorage.getItem('token');

      const response = await fetch(`http://localhost:5000/api/connects/${connectId}/accept`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (data.success) {

        const targetUserId = data.connect.requester._id;
        setConnectionStatus(prev => ({
          ...prev,
          [targetUserId]: 'accepted'
        }));
      }
    } catch (error) {
      console.error('Error accepting connection:', error);
    } finally {
      setActionLoading(prev => ({ ...prev, [connectId]: false }));
    }
  };

 const handleRemoveConnection = async (targetUserId) => {
    try {
      setActionLoading(prev => ({ ...prev, [targetUserId]: true }));
      const token = localStorage.getItem('token');

      setConnectionStatus(prev => ({
        ...prev,
        [targetUserId]: 'not_connected'
      }));

      const statusResponse = await fetch(`http://localhost:5000/api/connects/status/${targetUserId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        
        if (statusData.connection) {
          const response = await fetch(`http://localhost:5000/api/connects/${statusData.connection._id}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });

          const data = await response.json();

          if (!data.success) {
            setConnectionStatus(prev => ({
              ...prev,
              [targetUserId]: 'accepted'
            }));
          }
        }
      }
    } catch (error) {
      console.error('Error removing connection:', error);
      setConnectionStatus(prev => ({
        ...prev,
        [targetUserId]: 'accepted'
      }));
    } finally {
      setActionLoading(prev => ({ ...prev, [targetUserId]: false }));
    }
  };

  useEffect(() => {
    fetchExploreData();
  }, []);

  const filteredUsers = users
    .filter(user => 
      user._id !== currentUser?._id && // Exclude current user
      (user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.bio?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.profession?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.skills?.some(skill => skill.toLowerCase().includes(searchQuery.toLowerCase())))
    )
    .sort((a, b) => {
      if (filters.sortBy === 'popular') {
        return (b.stats?.connectionsCount || 0) - (a.stats?.connectionsCount || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const filteredPosts = posts
    .filter(post =>
      post.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    .sort((a, b) => {
      if (filters.sortBy === 'popular') {
        return (b.likesCount || 0) - (a.likesCount || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const diffHours = Math.ceil(diffTime / (1000 * 60 * 60));
    const diffMinutes = Math.ceil(diffTime / (1000 * 60));
    
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffDays < 30) return `${Math.ceil(diffDays / 7)}w ago`;
    return date.toLocaleDateString();
  };

  const getConnectionButton = (targetUser) => {
    const status = connectionStatus[targetUser._id] || 'not_connected';
    const isLoading = actionLoading[targetUser._id];

    switch (status) {
      case 'accepted':
        return (
          <button
            onClick={() => handleRemoveConnection(targetUser._id)}
            disabled={isLoading}
            className="flex items-center space-x-2 bg-green-50 text-green-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UserCheck className="w-4 h-4" />
            <span>{isLoading ? '...' : 'Connected'}</span>
          </button>
        );
      
      case 'pending':
        return (
          <button
            disabled={true}
            className="flex items-center space-x-2 bg-yellow-50 text-yellow-700 px-4 py-2 rounded-lg text-sm font-medium opacity-50 cursor-not-allowed"
          >
            <Clock className="w-4 h-4" />
            <span>Request Sent</span>
          </button>
        );
      
      default:
        return (
          <button
            onClick={() => handleConnectionRequest(targetUser._id)}
            disabled={isLoading}
            className="flex items-center space-x-2 bg-indigo-50 text-indigo-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isLoading ? '...' : 'Connect'}</span>
          </button>
        );
    }
  };

  const UserCard = ({ user }) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-all duration-300">
      <div className="flex items-start space-x-4">
        <div className="relative">
          <img
            src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=6366F1&color=fff&size=128`}
            alt={user.name}
            className="w-16 h-16 rounded-full object-cover border-2 border-indigo-100"
          />
          {user.isOnline && (
            <div className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold text-gray-900 text-lg hover:text-indigo-600 cursor-pointer transition-colors">
                {user.name}
              </h3>
              <p className="text-gray-500 text-sm mt-1">
                {user.profession || 'Community Member'}
                {user.company && ` at ${user.company}`}
              </p>
              {user.location && (
                <div className="flex items-center space-x-1 text-gray-400 text-xs mt-1">
                  <MapPin className="w-3 h-3" />
                  <span>{user.location}</span>
                </div>
              )}
            </div>
            {getConnectionButton(user)}
          </div>
          
          <p className="text-gray-600 text-sm mt-3 line-clamp-2">
            {user.bio || 'Passionate about sharing knowledge and connecting with others.'}
          </p>
          
          <div className="flex items-center space-x-4 mt-4 text-sm text-gray-500">
            <div className="flex items-center space-x-1">
              <Users className="w-4 h-4" />
              <span>{user.stats?.connectionsCount || 0} connections</span>
            </div>
            <div className="flex items-center space-x-1">
              <TrendingUp className="w-4 h-4" />
              <span>{user.stats?.postsCount || 0} posts</span>
            </div>
            <div className="flex items-center space-x-1">
              <MessageCircle className="w-4 h-4" />
              <span>{user.stats?.followersCount || 0} followers</span>
            </div>
          </div>

          {user.skills && user.skills.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {user.skills.slice(0, 4).map((skill, index) => (
                <span
                  key={index}
                  className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium"
                >
                  {skill}
                </span>
              ))}
              {user.skills.length > 4 && (
                <span className="text-gray-500 text-xs">+{user.skills.length - 4} more</span>
              )}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-gray-100">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Recent Activity</h4>
            <div className="space-y-2">
              {posts
                .filter(post => post.author?._id === user._id)
                .slice(0, 2)
                .map(post => (
                  <div key={post._id} className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                    <p className="line-clamp-2">{post.content}</p>
                    <div className="flex items-center space-x-2 mt-1 text-xs text-gray-400">
                      <span>{post.likesCount || 0} likes</span>
                      <span>•</span>
                      <span>{formatDate(post.createdAt)}</span>
                    </div>
                  </div>
                ))}
            </div>
            {posts.filter(post => post.author?._id === user._id).length === 0 && (
              <p className="text-sm text-gray-500 italic">No recent posts</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const PostCard = ({ post }) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-300">
      {/* Post Header */}
      <div className="p-6 pb-4">
        <div className="flex items-center space-x-3">
          <img
            src={post.author?.avatar || `https://ui-avatars.com/api/?name=${post.author?.name}&background=6366F1&color=fff`}
            alt={post.author?.name}
            className="w-10 h-10 rounded-full object-cover"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <h4 className="font-semibold text-gray-900 hover:text-indigo-600 cursor-pointer transition-colors">
                {post.author?.name}
              </h4>
              {connectionStatus[post.author?._id] === 'accepted' && (
                <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full">
                  Connected
                </span>
              )}
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              <span>{formatDate(post.createdAt)}</span>
            </div>
          </div>
          {post.author?._id !== currentUser?._id && (
            <div className="flex space-x-2">
              {getConnectionButton(post.author)}
            </div>
          )}
        </div>
      </div>

      <div className="px-6 pb-4">
        <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{post.content}</p>
        
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {post.tags.map((tag, index) => (
              <span
                key={index}
                className="bg-indigo-50 text-indigo-600 px-2 py-1 rounded-full text-xs font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {post.image && (
        <div className="px-6 pb-4">
          <img
            src={post.image.url || post.image}
            alt="Post content"
            className="w-full h-64 object-cover rounded-lg"
          />
        </div>
      )}

      <div className="px-6 py-4 border-t border-gray-100">
        <div className="flex items-center justify-between text-sm text-gray-500">
          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-red-400 rounded-full"></span>
              <span>{post.likesCount || post.likes?.length || 0} likes</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
              <span>{post.commentsCount || post.comments?.length || 0} comments</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-green-400 rounded-full"></span>
              <span>{post.sharesCount || post.shares?.length || 0} shares</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  const TrendingSidebar = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
          <TrendingUp className="w-5 h-5 mr-2 text-indigo-600" />
          Trending Posts
        </h3>
        <div className="space-y-4">
          {trendingPosts.slice(0, 5).map((post, index) => (
            <div key={post._id} className="flex items-start space-x-3 group cursor-pointer">
              <span className="flex-shrink-0 w-6 h-6 bg-indigo-100 text-indigo-600 rounded-full text-xs font-bold flex items-center justify-center mt-1">
                {index + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-800 group-hover:text-indigo-600 transition-colors line-clamp-2">
                  {post.content}
                </p>
                <div className="flex items-center space-x-2 mt-1 text-xs text-gray-500">
                  <span>by {post.author?.name}</span>
                  <span>•</span>
                  <span>{post.likesCount || 0} likes</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
          <Users className="w-5 h-5 mr-2 text-green-600" />
          Top Contributors
        </h3>
        <div className="space-y-3">
          {users
            .filter(u => u._id !== currentUser?._id)
            .sort((a, b) => (b.stats?.postsCount || 0) - (a.stats?.postsCount || 0))
            .slice(0, 5)
            .map((user, index) => (
            <div key={user._id} className="flex items-center space-x-3 group cursor-pointer">
              <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full text-xs font-bold flex items-center justify-center">
                {index + 1}
              </span>
              <img
                src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=10B981&color=fff`}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 group-hover:text-green-600 transition-colors">
                  {user.name}
                </p>
                <p className="text-xs text-gray-500">{user.stats?.postsCount || 0} posts</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Your Network</h3>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Connections</span>
            <span className="font-semibold text-indigo-600">
              {users.filter(u => connectionStatus[u._id] === 'accepted').length}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Pending Requests</span>
            <span className="font-semibold text-yellow-600">
              {users.filter(u => connectionStatus[u._id] === 'pending').length}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Total Users</span>
            <span className="font-semibold text-gray-600">
              {users.filter(u => u._id !== currentUser?._id).length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-center items-center py-20">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading amazing content...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Explore Community</h1>
          <p className="text-gray-600">
            Discover amazing people, trending posts, and inspiring content from our community
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Search people, posts, or topics..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>

                <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
                  {[
                    { id: 'people', label: 'People', icon: Users },
                    { id: 'posts', label: 'Posts', icon: TrendingUp }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                        activeTab === tab.id
                          ? 'bg-white text-indigo-600 shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-gray-200">
                <div className="flex items-center space-x-2">
                  <Filter className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Filter by:</span>
                </div>
                
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value }))}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="newest">Newest First</option>
                  <option value="popular">Most Popular</option>
                </select>
              </div>
            </div>

            {activeTab === 'people' ? (
              <div className="grid grid-cols-1 gap-6">
                {filteredUsers.map(user => (
                  <UserCard key={user._id} user={user} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredPosts.map(post => (
                  <PostCard key={post._id} post={post} />
                ))}
              </div>
            )}

            {(activeTab === 'people' && filteredUsers.length === 0) || 
             (activeTab === 'posts' && filteredPosts.length === 0) ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No results found</h3>
                <p className="text-gray-600 mb-6">
                  {searchQuery 
                    ? `No ${activeTab} found for "${searchQuery}". Try different keywords.`
                    : `No ${activeTab} available at the moment.`
                  }
                </p>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    Clear Search
                  </button>
                )}
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-1">
            <TrendingSidebar />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Explore;