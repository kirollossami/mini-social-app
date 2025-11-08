/* eslint-disable react-hooks/exhaustive-deps */
// src/components/Profile.js
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AvatarUpload from './AvatarUpload';
import Notification from './Notification';

const Profile = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    bio: '',
    location: '',
    website: ''
  });
  const [notification, setNotification] = useState({
    message: '',
    type: 'info',
    show: false
  });

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const showNotification = (message, type = 'info') => {
    setNotification({
      message,
      type,
      show: true
    });
  };

  const handleCloseNotification = () => {
    setNotification(prev => ({
      ...prev,
      show: false
    }));
  };

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/users/profile');
      setUser(response.data.user);
      setEditForm({
        name: response.data.user.name || '',
        bio: response.data.user.bio || '',
        location: response.data.user.location || '',
        website: response.data.user.website || ''
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
      showNotification('Failed to load profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpdate = (newAvatar) => {
    setUser(prev => ({
      ...prev,
      avatar: newAvatar
    }));
    showNotification('Profile picture updated successfully!', 'success');
  };

  const handleEditToggle = () => {
    setIsEditing(!isEditing);
    if (isEditing) {
      setEditForm({
        name: user?.name || '',
        bio: user?.bio || '',
        location: user?.location || '',
        website: user?.website || ''
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveProfile = async () => {
    if (!editForm.name.trim()) {
      showNotification('Name is required', 'warning');
      return;
    }

    setUpdating(true);
    try {
      const response = await axios.put('/api/users/profile', editForm);
      setUser(response.data.user);
      setIsEditing(false);
      showNotification('Profile updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating profile:', error);
      showNotification('Failed to update profile', 'error');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <Notification
          message={notification.show ? notification.message : ''}
          type={notification.type}
          onClose={handleCloseNotification}
        />
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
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
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="flex justify-between items-start mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
            <button
              onClick={handleEditToggle}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                isEditing 
                  ? 'bg-gray-500 text-white hover:bg-gray-600' 
                  : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
            >
              {isEditing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-start space-y-8 md:space-y-0 md:space-x-8">
            <div className="flex-shrink-0">
              <AvatarUpload
                currentAvatar={user?.avatar}
                onAvatarUpdate={handleAvatarUpdate}
                size="large"
                disabled={updating}
              />
            </div>

            <div className="flex-1 space-y-6">
              {isEditing ? (
                /* Edit Mode */
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={editForm.name}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter your name"
                      maxLength="50"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Bio
                    </label>
                    <textarea
                      name="bio"
                      value={editForm.bio}
                      onChange={handleInputChange}
                      rows="3"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Tell us about yourself..."
                      maxLength="160"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      name="location"
                      value={editForm.location}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Where are you from?"
                      maxLength="30"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Website
                    </label>
                    <input
                      type="url"
                      name="website"
                      value={editForm.website}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="https://example.com"
                    />
                  </div>

                  <button
                    onClick={handleSaveProfile}
                    disabled={updating || !editForm.name.trim()}
                    className="px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    {updating ? (
                      <div className="flex items-center space-x-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        <span>Saving...</span>
                      </div>
                    ) : (
                      'Save Changes'
                    )}
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                      {user?.name}
                    </h1>
                    <p className="text-gray-600 mb-4">
                      {user?.bio || 'No bio yet'}
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900">
                        {user?.postsCount || 0}
                      </div>
                      <div className="text-gray-500 text-sm">Posts</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900">
                        {user?.followers?.length || 0}
                      </div>
                      <div className="text-gray-500 text-sm">Followers</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900">
                        {user?.following?.length || 0}
                      </div>
                      <div className="text-gray-500 text-sm">Following</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900">
                        {user?.likesCount || 0}
                      </div>
                      <div className="text-gray-500 text-sm">Likes</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {user?.email && (
                      <div className="flex items-center text-gray-600">
                        <span className="mr-3 text-lg">📧</span>
                        <span>{user.email}</span>
                      </div>
                    )}
                    {user?.location && (
                      <div className="flex items-center text-gray-600">
                        <span className="mr-3 text-lg">📍</span>
                        <span>{user.location}</span>
                      </div>
                    )}
                    {user?.website && (
                      <div className="flex items-center text-gray-600">
                        <span className="mr-3 text-lg">🌐</span>
                        <a 
                          href={user.website} 
                          className="text-blue-500 hover:underline break-all"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {user.website}
                        </a>
                      </div>
                    )}
                    <div className="flex items-center text-gray-600">
                      <span className="mr-3 text-lg">📅</span>
                      <span>Joined {new Date(user?.createdAt).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;