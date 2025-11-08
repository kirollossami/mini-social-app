// src/components/CreatePost.jsx
import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import useSocket from '../hooks/useSocket';
import Notification from './Notification';
import { 
  Image, 
  Globe, 
  Users, 
  Lock, 
  Send,
  X,
  Hash
} from 'lucide-react';

const CreatePost = ({ onPostCreated, compact = false }) => {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [tags, setTags] = useState('');
  const [privacy, setPrivacy] = useState('public');
  const [notification, setNotification] = useState({
    message: '',
    type: 'info',
    show: false
  });
  
  const fileInputRef = useRef(null);
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Allow posts with only images or only text
    if (!content.trim() && !image) {
      showNotification('Please add some content or an image to create a post', 'warning');
      return;
    }

    if (content.length > 280) {
      showNotification('Post content cannot exceed 280 characters', 'warning');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      
      const formData = new FormData();
      formData.append('content', content.trim());
      formData.append('privacy', privacy);
      
      if (tags) {
        formData.append('tags', tags);
      }

      if (image) {
        formData.append('image', image);
      }

      const response = await fetch('http://localhost:5000/api/posts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to create post');
      }

      if (data.success) {
        showNotification('Post created successfully!', 'success');
        
        // Reset form
        setContent('');
        setImage(null);
        setImagePreview(null);
        setTags('');
        setPrivacy('public');
        
        // Emit socket event
        if (isConnected && socket) {
          socket.emit('post_added', data.post);
        }

        // Call callback if exists
        if (onPostCreated) {
          onPostCreated(data.post);
        }
      }
    } catch (error) {
      console.error('Error creating post:', error);
      showNotification(error.message || 'Failed to create post', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      showNotification('Please select a valid image file (JPEG, PNG, GIF, WebP)', 'warning');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showNotification('Image size should be less than 10MB', 'warning');
      return;
    }

    setImage(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target.result);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const characterCount = content.length;
  const isNearLimit = characterCount > 250;
  const isOverLimit = characterCount > 280;

  const getPrivacyIcon = (privacy) => {
    switch (privacy) {
      case 'public': return <Globe className="w-4 h-4" />;
      case 'followers': return <Users className="w-4 h-4" />;
      case 'private': return <Lock className="w-4 h-4" />;
      default: return <Globe className="w-4 h-4" />;
    }
  };

  const getPrivacyText = (privacy) => {
    switch (privacy) {
      case 'public': return 'Public';
      case 'followers': return 'Followers';
      case 'private': return 'Private';
      default: return 'Public';
    }
  };

  if (!user) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4 text-center">
        <p className="text-gray-600">Please log in to create posts</p>
      </div>
    );
  }

  if (compact) {
    return (
      <>
        <Notification
          message={notification.show ? notification.message : ''}
          type={notification.type}
          onClose={handleCloseNotification}
          duration={4000}
        />

        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
          <div className="flex items-start space-x-3">
            <img
              src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=3B82F6&color=fff`}
              alt={user.name}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div className="flex-1">
              <form onSubmit={handleSubmit}>
                <input
                  type="text"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="What's on your mind?"
                  className="w-full px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  maxLength="280"
                  disabled={loading}
                />
          
                {content.length > 0 && (
                  <div className="flex justify-end mt-1">
                    <span className={`text-xs ${
                      isOverLimit ? 'text-red-500 font-semibold' : 
                      isNearLimit ? 'text-orange-500' : 'text-gray-500'
                    }`}>
                      {characterCount}/280
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center mt-2">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={triggerFileInput}
                      className="text-gray-500 hover:text-blue-500 transition-colors p-2 rounded-lg hover:bg-gray-50"
                      title="Add image"
                      disabled={loading}
                    >
                      <Image className="w-5 h-5" />
                    </button>
                    
                    <select
                      value={privacy}
                      onChange={(e) => setPrivacy(e.target.value)}
                      className="text-xs border border-gray-300 rounded-full px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                      disabled={loading}
                    >
                      <option value="public">Public</option>
                      <option value="followers">Followers</option>
                      <option value="private">Private</option>
                    </select>
                  </div>
                  
                  <button
                    type="submit"
                    disabled={(!content.trim() && !image) || loading || isOverLimit}
                    className="bg-blue-600 text-white px-4 py-1 rounded-full text-sm hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center space-x-1"
                  >
                    <Send className="w-3 h-3" />
                    <span>{loading ? '...' : 'Post'}</span>
                  </button>
                </div>
              </form>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                onChange={handleImageSelect}
                className="hidden"
              />

              {imagePreview && (
                <div className="mt-3 relative">
                  <img
                    src={imagePreview}
                    alt="Post preview"
                    className="w-full h-32 object-cover rounded-lg border border-gray-200"
                  />
                  <button
                    onClick={removeImage}
                    className="absolute top-2 right-2 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-opacity-70 transition-colors"
                    disabled={loading}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />

      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
        <div className="flex items-start space-x-4">
          <img
            src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=3B82F6&color=fff`}
            alt={user.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-gray-100"
          />
          <div className="flex-1">
            <form onSubmit={handleSubmit}>
              {/* Privacy Selector */}
              <div className="mb-4">
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value)}
                  className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  disabled={loading}
                >
                  <option value="public" className="flex items-center">
                    <Globe className="w-4 h-4 mr-2" />
                    Public - Visible to everyone
                  </option>
                  <option value="followers">
                    <Users className="w-4 h-4 mr-2" />
                    Followers Only - Visible to your followers
                  </option>
                  <option value="private">
                    <Lock className="w-4 h-4 mr-2" />
                    Private - Only visible to you
                  </option>
                </select>
              </div>

              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What's on your mind? Share your thoughts with the community..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 placeholder-gray-500"
                rows="3"
                maxLength="280"
                disabled={loading}
              />

              <div className="flex justify-end mt-2">
                <span className={`text-sm ${
                  isOverLimit ? 'text-red-500 font-semibold' : 
                  isNearLimit ? 'text-orange-500' : 'text-gray-500'
                }`}>
                  {characterCount}/280
                </span>
              </div>

              <div className="mt-4">
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="Add tags (separated by commas)"
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-transparent text-sm placeholder-gray-500"
                    disabled={loading}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1 ml-1">
                  Separate tags with commas (e.g., programming, javascript, webdev)
                </p>
              </div>

              {imagePreview && (
                <div className="mt-4 relative">
                  <img
                    src={imagePreview}
                    alt="Post image preview"
                    className="w-full max-h-64 object-cover rounded-lg border border-gray-200"
                  />
                  <button
                    onClick={removeImage}
                    className="absolute top-3 right-3 bg-black bg-opacity-70 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-opacity-90 transition-colors"
                    disabled={loading}
                    type="button"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-6 space-y-3 sm:space-y-0">
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={triggerFileInput}
                    disabled={loading}
                    className="flex items-center space-x-2 text-gray-600 hover:text-blue-600 transition-colors p-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-300 hover:border-blue-300"
                  >
                    <Image className="w-5 h-5" />
                    <span className="text-sm font-medium">Add Photo</span>
                  </button>
                  
                  {image && (
                    <span className="text-xs text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-200">
                      Photo added
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-3">
                  <div className="text-sm text-gray-500 flex items-center space-x-1">
                    {!content.trim() && image && (
                      <>
                        <Image className="w-4 h-4" />
                        <span>Image Post</span>
                      </>
                    )}
                    {content.trim() && !image && (
                      <>
                        <span>Text Post</span>
                      </>
                    )}
                    {content.trim() && image && (
                      <>
                        <Image className="w-4 h-4" />
                        <span>Photo & Text</span>
                      </>
                    )}
                  </div>
                  
                  <button
                    type="submit"
                    disabled={(!content.trim() && !image) || loading || isOverLimit}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200 font-medium flex items-center space-x-2 shadow-sm"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        <span>Publishing...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Publish Post</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default CreatePost;