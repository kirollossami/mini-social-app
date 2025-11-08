// src/pages/Notifications.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import useSocket from '../hooks/useSocket';
import Notification from '../components/Notification';
import { useNavigate } from 'react-router-dom';

const Notifications = () => {
  const navigate = useNavigate();
  const { user, notification, handleCloseNotification } = useAuth();
  const { socket, isConnected, on, off } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const [processingAction, setProcessingAction] = useState(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await fetch('http://localhost:5000/api/notifications', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setNotifications(data.notifications || []);
        }
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptConnection = async (notificationId) => {
    try {
      setProcessingAction(notificationId);
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/connects/notification/${notificationId}/accept`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setNotifications(prev => 
            prev.map(notif => 
              notif._id === notificationId 
                ? { ...notif, read: true, status: 'accepted' }
                : notif
            )
          );
          
          alert('Connection request accepted! You can now message this user.');
        }
      }
    } catch (error) {
      console.error('Error accepting connection:', error);
      alert('Error accepting connection request');
    } finally {
      setProcessingAction(null);
    }
  };

  const handleRejectConnection = async (notificationId) => {
    try {
      setProcessingAction(notificationId);
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/connects/notification/${notificationId}/reject`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setNotifications(prev => 
            prev.map(notif => 
              notif._id === notificationId 
                ? { ...notif, read: true, status: 'rejected' }
                : notif
            )
          );
          
          alert('Connection request rejected');
        }
      }
    } catch (error) {
      console.error('Error rejecting connection:', error);
      alert('Error rejecting connection request');
    } finally {
      setProcessingAction(null);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        setNotifications(prev => 
          prev.map(notif => 
            notif._id === notificationId 
              ? { ...notif, read: true }
              : notif
          )
        );
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch('http://localhost:5000/api/notifications/read-all', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        setNotifications(prev => 
          prev.map(notif => ({ ...notif, read: true }))
        );
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        setNotifications(prev => 
          prev.filter(notif => notif._id !== notificationId)
        );
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const handleViewPost = (postId, notificationId) => {
    if (notificationId) {
      markAsRead(notificationId);
    }
    
    const actualPostId = postId?._id || postId;
    console.log('Navigating to post:', actualPostId);
    
    if (actualPostId) {
      navigate('/feed', { 
        state: { 
          highlightPostId: actualPostId,
          scrollToPost: true,
          fromNotification: true
        } 
      });
    } else {
      console.error('No post ID found for notification');
      navigate('/feed');
    }
  };

  useEffect(() => {
    if (socket && isConnected) {
      const handleNewNotification = (data, type) => {
        const notificationMap = {
          post_liked: {
            condition: data.postAuthorId === user?._id && data.userId !== user?._id,
            create: () => ({
              _id: Date.now().toString(),
              type: 'like',
              fromUser: data.user,
              postId: data.postId,
              message: `${data.user.name} liked your post`,
              read: false,
              createdAt: new Date().toISOString()
            })
          },
          comment_added: {
            condition: data.postAuthorId === user?._id && data.comment.author._id !== user?._id,
            create: () => ({
              _id: Date.now().toString(),
              type: 'comment',
              fromUser: data.comment.author,
              postId: data.postId,
              commentId: data.comment._id,
              message: `${data.comment.author.name} commented on your post`,
              read: false,
              createdAt: new Date().toISOString()
            })
          },
          reply_added: {
            condition: data.commentAuthorId === user?._id && data.reply.author._id !== user?._id,
            create: () => ({
              _id: Date.now().toString(),
              type: 'reply',
              fromUser: data.reply.author,
              postId: data.postId,
              commentId: data.commentId,
              message: `${data.reply.author.name} replied to your comment`,
              read: false,
              createdAt: new Date().toISOString()
            })
          },
          user_followed: {
            condition: data.followedUserId === user?._id && data.followerId !== user?._id,
            create: () => ({
              _id: Date.now().toString(),
              type: 'follow',
              fromUser: data.follower,
              message: `${data.follower.name} started following you`,
              read: false,
              createdAt: new Date().toISOString()
            })
          },

          new_notification: {
            condition: data.userId === user?._id,
            create: () => ({
              _id: data._id || Date.now().toString(),
              type: data.type,
              fromUser: data.fromUser,
              connectionId: data.connectionId,
              message: data.message,
              read: data.read || false,
              createdAt: data.createdAt || new Date().toISOString(),
              metadata: data.metadata
            })
          }
        };

        const config = notificationMap[type];
        if (config && config.condition) {
          const newNotification = config.create();
          setNotifications(prev => [newNotification, ...prev]);
        }
      };

      on('post_liked', (data) => handleNewNotification(data, 'post_liked'));
      on('comment_added', (data) => handleNewNotification(data, 'comment_added'));
      on('reply_added', (data) => handleNewNotification(data, 'reply_added'));
      on('user_followed', (data) => handleNewNotification(data, 'user_followed'));
      on('new_notification', (data) => handleNewNotification(data, 'new_notification'));

      return () => {
        off('post_liked');
        off('comment_added');
        off('reply_added');
        off('user_followed');
        off('new_notification');
      };
    }
  }, [socket, isConnected, user, on, off]);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const filteredNotifications = notifications.filter(notif => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'unread') return !notif.read;
    return notif.type === activeFilter;
  });

  const unreadCount = notifications.filter(notif => !notif.read).length;

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getNotificationConfig = (type) => {
    const configs = {
      like: { icon: '❤️', color: 'text-red-600 bg-red-50', label: 'Likes' },
      comment: { icon: '💬', color: 'text-blue-600 bg-blue-50', label: 'Comments' },
      reply: { icon: '↩️', color: 'text-green-600 bg-green-50', label: 'Replies' },
      follow: { icon: '👤', color: 'text-purple-600 bg-purple-50', label: 'Follows' },
      share: { icon: '🔄', color: 'text-orange-600 bg-orange-50', label: 'Shares' },
      connect_request: { icon: '🤝', color: 'text-indigo-600 bg-indigo-50', label: 'Connection Requests' },
      connect_accepted: { icon: '✅', color: 'text-green-600 bg-green-50', label: 'Connections' }
    };
    return configs[type] || { icon: '🔔', color: 'text-gray-600 bg-gray-50', label: 'Other' };
  };

  const NotificationItem = ({ notification }) => {
    const config = getNotificationConfig(notification.type);
    const isConnectRequest = notification.type === 'connect_request';
    const isProcessing = processingAction === notification._id;
    
    return (
      <div 
        className={`p-4 border-b border-gray-100 transition-colors duration-200 ${
          !notification.read ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            <img
              src={notification.fromUser?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(notification.fromUser?.name || 'User')}&background=6366F1&color=fff`}
              alt={notification.fromUser?.name}
              className="w-10 h-10 rounded-full object-cover border border-gray-200"
            />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm ${config.color}`}>
                    {config.icon}
                  </span>
                  <p className="text-gray-900 text-sm leading-relaxed">
                    {notification.message}
                  </p>
                </div>
                
                <p className="text-xs text-gray-500 font-medium">
                  {formatDate(notification.createdAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {!notification.read && !isConnectRequest && (
                  <button
                    onClick={() => markAsRead(notification._id)}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors px-2 py-1 rounded hover:bg-blue-50"
                  >
                    Mark read
                  </button>
                )}
                
                {isConnectRequest && !notification.read && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAcceptConnection(notification._id)}
                      disabled={isProcessing}
                      className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-green-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? '...' : 'Accept'}
                    </button>
                    <button
                      onClick={() => handleRejectConnection(notification._id)}
                      disabled={isProcessing}
                      className="bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? '...' : 'Reject'}
                    </button>
                  </div>
                )}
                
                <button
                  onClick={() => deleteNotification(notification._id)}
                  className="text-xs text-gray-500 hover:text-red-600 transition-colors p-1 rounded hover:bg-gray-100"
                  title="Delete notification"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {(notification.type === 'like' || notification.type === 'comment' || notification.type === 'reply') && notification.postId && (
              <div className="mt-3 p-3 bg-white border border-gray-200 rounded-lg flex justify-between items-center">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="text-gray-400">📝</span>
                  <span>Post activity</span>
                </div>
                <button
                  onClick={() => handleViewPost(notification.postId, notification._id)}
                  className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors shadow-sm"
                >
                  View Post
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const filters = [
    { id: 'all', label: 'All', count: notifications.length },
    { id: 'unread', label: 'Unread', count: unreadCount },
    { id: 'like', label: 'Likes', count: notifications.filter(n => n.type === 'like').length },
    { id: 'comment', label: 'Comments', count: notifications.filter(n => n.type === 'comment').length },
    { id: 'follow', label: 'Follows', count: notifications.filter(n => n.type === 'follow').length },
    { id: 'connect_request', label: 'Connections', count: notifications.filter(n => n.type.includes('connect')).length }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-center items-center py-20">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600 font-medium">Loading notifications...</p>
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

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Notifications</h1>
              <p className="text-gray-600 text-sm sm:text-base">
                Stay updated with recent activities
              </p>
            </div>
            
            {unreadCount > 0 && (
              <div className="flex items-center gap-3">
                <span className="bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
                  {unreadCount} unread
                </span>
                <button
                  onClick={markAllAsRead}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium shadow-sm"
                >
                  Mark all as read
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-700 font-medium mr-2">Filter:</span>
            {filters.map(filter => (
              <button
                key={filter.id}
                onClick={() => setActiveFilter(filter.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeFilter === filter.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {filter.label}
                {filter.count > 0 && (
                  <span className={`ml-2 px-1.5 py-0.5 rounded-full text-xs font-medium ${
                    activeFilter === filter.id
                      ? 'bg-white text-blue-600'
                      : 'bg-gray-300 text-gray-700'
                  }`}>
                    {filter.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="text-5xl mb-4 text-gray-300">🔔</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {activeFilter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              </h3>
              <p className="text-gray-500 text-sm mb-6 max-w-md mx-auto">
                {activeFilter === 'unread' 
                  ? "You're all caught up! New notifications will appear here."
                  : "When someone interacts with your content, you'll see it here."
                }
              </p>
              {activeFilter !== 'all' && (
                <button
                  onClick={() => setActiveFilter('all')}
                  className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium shadow-sm"
                >
                  View all notifications
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredNotifications.map(notification => (
                <NotificationItem 
                  key={notification._id} 
                  notification={notification} 
                />
              ))}
            </div>
          )}
        </div>

        <div className={`mt-6 p-4 rounded-xl border text-sm font-medium ${
          isConnected 
            ? 'bg-green-50 text-green-700 border-green-200' 
            : 'bg-yellow-50 text-yellow-700 border-yellow-200'
        }`}>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'
            }`}></div>
            {isConnected 
              ? 'Real-time notifications enabled' 
              : 'Connecting to real-time service...'
            }
          </div>
        </div>
      </div>
    </div>
  );
};

export default Notifications;