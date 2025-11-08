import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AvatarUpload from './AvatarUpload';
import useSocket from '../hooks/useSocket';
import Notification from "./Notification";
import { 
  Home, 
  Search, 
  Bell, 
  MessageCircle, 
  User, 
  Settings, 
  LogOut,
  Menu,
  X,
  Image
} from 'lucide-react';

const Navbar = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const [showAvatarUpload, setShowAvatarUpload] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [notification, setNotification] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    console.log('Navbar User Data:', user);
    console.log('User ID:', user?.id || user?._id);
  }, [user]);

  const shouldHideNavbar = () => {
    const hiddenRoutes = ['/login', '/signup', '/register'];
    return hiddenRoutes.includes(location.pathname) || !isAuthenticated;
  };

  const fetchUnreadCount = async () => {
    if (!isAuthenticated || !user) return;

    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        console.error('No token found');
        return;
      }

      const response = await fetch('http://localhost:5000/api/notifications/unread-count', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  const fetchUnreadMessagesCount = async () => {
    if (!isAuthenticated || !user) return;

    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        console.error('No token found');
        return;
      }

      const response = await fetch('http://localhost:5000/api/messages/unread-count', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Fetched unread messages count:', data.unreadCount);
        setUnreadMessagesCount(data.unreadCount || 0);
      } else {
        console.error('❌ Failed to fetch unread messages count');
      }
    } catch (error) {
      console.error('❌ Error fetching unread messages count:', error);
    }
  };

  useEffect(() => {
    if (socket && isConnected && user && isAuthenticated) {
      const userId = user.id || user._id;
      if (userId) {
        socket.emit('join_user', userId);
        console.log('✅ Joined user room:', userId);
      }
    }
  }, [socket, isConnected, user, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !user || !socket || !isConnected) return;

    const handleNewNotification = (data) => {
      const userId = user.id || user._id;
      if (data.userId === userId) {
        setUnreadCount(prev => prev + 1);
        setNotification({
          message: data.message,
          type: "info",
          postId: data.postId || null,
        });
      }
    };

    const handleNotificationsRead = (data) => {
      const userId = user.id || user._id;
      if (data.userId === userId) {
        setUnreadCount(0);
      }
    };

    const handleNewMessage = (data) => {
      console.log('📨 New message received in navbar:', data);
      const userId = user.id || user._id;
      
      const senderId = data.message.sender?._id || data.message.sender?.id || data.message.sender;
      if (senderId && senderId !== userId) {
        console.log('🔄 Updating unread messages count...');
        setUnreadMessagesCount(prev => {
          const newCount = prev + 1;
          console.log('✅ Unread messages count updated to:', newCount);
          return newCount;
        });
        
        if (location.pathname !== '/messages') {
          setNotification({
            message: `New message from ${data.message.sender?.name || 'Unknown'}`,
            type: "message",
            conversationId: data.conversation,
          });
        }
      }
    };

    const handleMessagesRead = (data) => {
      const userId = user.id || user._id;
      if (data.userId === userId) {
        console.log('✅ All messages marked as read');
        setUnreadMessagesCount(0);
      }
    };

    const handleUnreadMessagesUpdate = (data) => {
      const userId = user.id || user._id;
      if (data.userId === userId) {
        console.log('🔄 Unread messages count updated via socket:', data.unreadCount);
        setUnreadMessagesCount(data.unreadCount || 0);
      }
    };

    socket.on('new_notification', handleNewNotification);
    socket.on('notifications_read', handleNotificationsRead);
    socket.on('new_message', handleNewMessage);
    socket.on('messages_read', handleMessagesRead);
    socket.on('unread_messages_update', handleUnreadMessagesUpdate);

    return () => {
      socket.off('new_notification', handleNewNotification);
      socket.off('notifications_read', handleNotificationsRead);
      socket.off('new_message', handleNewMessage);
      socket.off('messages_read', handleMessagesRead);
      socket.off('unread_messages_update', handleUnreadMessagesUpdate);
    };
  }, [socket, isConnected, user, isAuthenticated, location.pathname]);

  useEffect(() => {
    if (isAuthenticated && user) {
      console.log('🔄 Fetching initial counts...');
      fetchUnreadCount();
      fetchUnreadMessagesCount();
    }
  }, [user, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && user) {
      console.log('🔄 Refetching messages count on route change...');
      fetchUnreadMessagesCount();
    }
  }, [location.pathname, isAuthenticated, user]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAvatarUpdate = (newAvatar) => {
    console.log('Avatar updated:', newAvatar);
    setShowAvatarUpload(false);
    setShowUserMenu(false);
  };

  const handleAvatarUploadClick = () => {
    console.log('Update Avatar clicked');
    setShowAvatarUpload(true);
    setShowUserMenu(false);
    setShowMobileMenu(false);
  };

  const handleProfileClick = () => {
    const userId = user?.id || user?._id;
    console.log('Profile clicked, User ID:', userId);
    if (userId) {
      navigate(`/profile/${userId}`);
    } else {
      console.error('No user ID found');
      navigate('/profile');
    }
    setShowUserMenu(false);
    setShowMobileMenu(false);
  };

  const handleMessagesClick = () => {
    console.log('📨 Messages clicked, resetting count from:', unreadMessagesCount);
    setUnreadMessagesCount(0);
    
    if (socket && isConnected && user) {
      const userId = user.id || user._id;
      socket.emit('mark_messages_read', { userId });
    }
    
    navigate('/messages');
    setShowMobileMenu(false);
  };

  const handleLogout = () => {
    console.log('Logging out...');
    logout();
    setShowUserMenu(false);
    setShowMobileMenu(false);
    navigate('/login');
  };

  const handleViewPost = (postId) => {
    navigate(`/posts/${postId}`);
    setNotification(null);
  };

  const handleViewConversation = (conversationId) => {
    setUnreadMessagesCount(0);
    navigate(`/messages?conversation=${conversationId}`);
    setNotification(null);
  };

  const isActiveRoute = (path) => {
    return location.pathname === path;
  };

  if (shouldHideNavbar()) {
    return null;
  }

  const navLinks = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/feed', label: 'Feed', icon: Home },
    { path: '/explore', label: 'Explore', icon: Search },
    { 
      path: '/notifications', 
      label: 'Notifications', 
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : null
    },
    { 
      path: '/messages', 
      label: 'Messages', 
      icon: MessageCircle,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : null,
      onClick: handleMessagesClick 
    },
  ];

  return (
    <>
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">M</span>
              </div>
              <span className="font-bold text-xl text-gray-900 hidden sm:block">
                MiniSocial
              </span>
            </Link>

            <div className="hidden md:flex items-center space-x-1">
              {navLinks.map((link) => {
                const IconComponent = link.icon;
                const isActive = isActiveRoute(link.path);
                return (
                  <button
                    key={link.path}
                    onClick={link.onClick ? link.onClick : () => navigate(link.path)}
                    className={`relative flex items-center space-x-1 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'text-blue-600 border-b-2 border-blue-600'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    <IconComponent className="w-5 h-5" />
                    <span>{link.label}</span>
                    
                    {link.badge && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                        {link.badge > 99 ? '99+' : link.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center space-x-3" ref={dropdownRef}>
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                {showMobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>

              <div className="relative hidden md:block">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center space-x-3 p-1 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="relative">
                    <img
                      src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=3B82F6&color=fff&size=128`}
                      alt={user?.name || 'User'}
                      className="w-8 h-8 rounded-full border-2 border-gray-200"
                      onError={(e) => {
                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=3B82F6&color=fff&size=128`;
                      }}
                    />
                    {(unreadCount > 0 || unreadMessagesCount > 0) && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center border-2 border-white text-[10px] animate-pulse">
                        {(unreadCount + unreadMessagesCount) > 99 ? '99+' : (unreadCount + unreadMessagesCount)}
                      </span>
                    )}
                  </div>
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                    <div className="px-4 py-3 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <img
                          src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=3B82F6&color=fff&size=128`}
                          alt={user?.name || 'User'}
                          className="w-10 h-10 rounded-full"
                          onError={(e) => {
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=3B82F6&color=fff&size=128`;
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{user?.name || 'User'}</p>
                          <p className="text-sm text-gray-500 truncate">{user?.email || 'No email'}</p>
                        </div>
                      </div>
                    </div>

                    <div className="py-2">
                      <button
                        onClick={handleProfileClick}
                        className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
                      >
                        <User className="w-4 h-4" />
                        <span>Your Profile</span>
                      </button>
                      
                      <button
                        onClick={handleAvatarUploadClick}
                        className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
                      >
                        <Image className="w-4 h-4" />
                        <span>Update Avatar</span>
                      </button>

                      <Link
                        to="/settings"
                        className="flex items-center space-x-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <Settings className="w-4 h-4" />
                        <span>Settings</span>
                      </Link>
                    </div>

                    <div className="border-t border-gray-100 pt-2">
                      <button
                        onClick={handleLogout}
                        className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {showMobileMenu && (
          <div className="md:hidden border-t border-gray-200 bg-white" ref={mobileMenuRef}>
            <div className="px-4 py-2 space-y-1">
              {navLinks.map((link) => {
                const IconComponent = link.icon;
                const isActive = isActiveRoute(link.path);
                return (
                  <button
                    key={link.path}
                    onClick={link.onClick ? link.onClick : () => {
                      navigate(link.path);
                      setShowMobileMenu(false);
                    }}
                    className={`flex items-center space-x-3 w-full px-3 py-3 rounded-lg text-sm font-medium transition-colors text-left ${
                      isActive
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <IconComponent className="w-5 h-5" />
                    <span>{link.label}</span>
                    {link.badge && (
                      <span className="ml-auto bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                        {link.badge > 99 ? '99+' : link.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              
              <div className="border-t border-gray-200 pt-2">
                <button
                  onClick={handleProfileClick}
                  className="flex items-center space-x-3 w-full px-3 py-3 text-sm text-gray-700 hover:bg-gray-50 rounded-lg text-left"
                >
                  <User className="w-5 h-5" />
                  <span>Your Profile</span>
                </button>
                
                <button
                  onClick={handleAvatarUploadClick}
                  className="flex items-center space-x-3 w-full px-3 py-3 text-sm text-gray-700 hover:bg-gray-50 rounded-lg text-left"
                >
                  <Image className="w-5 h-5" />
                  <span>Update Avatar</span>
                </button>

                <Link
                  to="/settings"
                  className="flex items-center space-x-3 px-3 py-3 text-sm text-gray-700 hover:bg-gray-50 rounded-lg"
                  onClick={() => setShowMobileMenu(false)}
                >
                  <Settings className="w-5 h-5" />
                  <span>Settings</span>
                </Link>
                
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-3 w-full px-3 py-3 text-sm text-red-600 hover:bg-red-50 rounded-lg text-left"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {showAvatarUpload && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Update Your Avatar</h3>
              <button
                onClick={() => setShowAvatarUpload(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <AvatarUpload
                currentAvatar={user?.avatar}
                onAvatarUpdate={handleAvatarUpdate}
                size="large"
              />
            </div>
          </div>
        </div>
      )}

      {isAuthenticated && (
        <Notification
          message={notification?.message}
          type={notification?.type}
          postId={notification?.postId}
          conversationId={notification?.conversationId}
          onClose={() => setNotification(null)}
          onView={notification?.type === 'message' ? handleViewConversation : handleViewPost}
        />
      )}
    </>
  );
};

export default Navbar;