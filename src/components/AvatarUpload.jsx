import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import Notification from './Notification';

const AvatarUpload = ({ currentAvatar, onAvatarUpdate, size = "large", showHelpText = true }) => {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [notification, setNotification] = useState({
    message: '',
    type: 'info',
    show: false
  });
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef(null);
  const { user, updateUser } = useAuth();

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

  // Size configurations
  const sizeConfig = {
    small: {
      container: "w-16 h-16",
      image: "w-16 h-16",
      button: "text-xs px-3 py-1.5",
      icon: "text-lg"
    },
    medium: {
      container: "w-24 h-24",
      image: "w-24 h-24",
      button: "text-sm px-4 py-2",
      icon: "text-xl"
    },
    large: {
      container: "w-32 h-32",
      image: "w-32 h-32",
      button: "text-sm px-4 py-2",
      icon: "text-2xl"
    }
  };

  const validateFile = (file) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Please select a valid image file (JPEG, PNG, GIF, WebP)');
    }

    if (file.size > maxSize) {
      throw new Error('Image size should be less than 5MB');
    }

    return true;
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      validateFile(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewUrl(e.target.result);
      };
      reader.readAsDataURL(file);

      await uploadAvatar(file);
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const uploadAvatar = async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);

    setUploading(true);
    setProgress(0);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/users/upload-avatar', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to upload avatar');
      }

      if (data.success) {
        const newAvatar = data.avatar;
        
        // Update auth context
        if (updateUser) {
          updateUser({ avatar: newAvatar });
        }

        // Call the callback function
        if (onAvatarUpdate) {
          onAvatarUpdate(newAvatar);
        }
        
        // Reset preview
        setPreviewUrl(null);
        
        showNotification('Avatar updated successfully!', 'success');
      }
    } catch (error) {
      console.error('Avatar upload error:', error);
      showNotification(error.message || 'Failed to upload avatar. Please try again.', 'error');
      setPreviewUrl(null);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const removeAvatar = async () => {
    if (!window.confirm('Are you sure you want to remove your avatar?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/users/avatar', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to remove avatar');
      }

      if (data.success) {
        // Update auth context
        if (updateUser) {
          updateUser({ avatar: '' });
        }

        if (onAvatarUpdate) {
          onAvatarUpdate('');
        }
        showNotification('Avatar removed successfully!', 'success');
      }
    } catch (error) {
      console.error('Remove avatar error:', error);
      showNotification(error.message || 'Failed to remove avatar. Please try again.', 'error');
    }
  };

  const triggerFileInput = () => {
    if (!uploading) {
      fileInputRef.current?.click();
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (uploading) return;
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      try {
        validateFile(file);

        const reader = new FileReader();
        reader.onload = (e) => {
          setPreviewUrl(e.target.result);
        };
        reader.readAsDataURL(file);

        uploadAvatar(file);
      } catch (err) {
        showNotification(err.message, 'error');
      }
    }
  };

  const displayAvatar = previewUrl || currentAvatar;

  return (
    <>
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />

      <div className="flex flex-col items-center space-y-4">
        <div 
          className={`relative ${sizeConfig[size].container} group cursor-pointer`}
          onClick={triggerFileInput}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <div className={`${sizeConfig[size].image} rounded-full border-2 border-dashed ${
            uploading ? 'border-blue-400' : 'border-gray-300 group-hover:border-blue-400'
          } transition-colors overflow-hidden bg-gray-100`}>
            <img
              src={
                displayAvatar || 
                `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=3B82F6&color=fff&bold=true&size=256`
              }
              alt="Avatar"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.src = `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=3B82F6&color=fff&bold=true&size=256`;
              }}
            />
          </div>
          
          {uploading && (
            <div className="absolute inset-0 bg-black bg-opacity-60 rounded-full flex flex-col items-center justify-center space-y-2">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-white border-t-transparent"></div>
              <span className="text-white text-xs">{progress}%</span>
            </div>
          )}
          
          {!uploading && (
            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 rounded-full flex items-center justify-center transition-all duration-200">
              <span className="text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-lg">
                📷
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col space-y-2 w-full max-w-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            onChange={handleFileSelect}
            disabled={uploading}
            className="hidden"
          />
          
          <button
            onClick={triggerFileInput}
            disabled={uploading}
            className={`bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center space-x-2 ${sizeConfig[size].button}`}
          >
            {uploading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <span>Choose Image</span>
              </>
            )}
          </button>

          {currentAvatar && !uploading && (
            <button
              onClick={removeAvatar}
              className="bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all duration-200 flex items-center justify-center space-x-2 text-sm px-4 py-2"
            >
              <span>Remove Avatar</span>
            </button>
          )}
        </div>

        {showHelpText && (
          <div className="text-xs text-gray-500 text-center space-y-1">
            <p>Supported formats: JPEG, PNG, GIF, WebP</p>
            <p>Max size: 5MB • Drag & drop supported</p>
          </div>
        )}
      </div>
    </>
  );
};

export default AvatarUpload;