// src/components/Post.js
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useSocket from '../hooks/useSocket';
import Notification from './Notification';

const formatDate = (dateString) => {
  if (!dateString) return 'Just now';
  
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);
  const diffInWeeks = Math.floor(diffInDays / 7);
  const diffInMonths = Math.floor(diffInDays / 30);
  const diffInYears = Math.floor(diffInDays / 365);

  if (diffInSeconds < 60) {
    return 'Just now';
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  } else if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  } else if (diffInDays === 1) {
    return 'Yesterday';
  } else if (diffInDays < 7) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  } else if (diffInWeeks < 4) {
    return `${diffInWeeks} week${diffInWeeks > 1 ? 's' : ''} ago`;
  } else if (diffInMonths < 12) {
    return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
  } else {
    return `${diffInYears} year${diffInYears > 1 ? 's' : ''} ago`;
  }
};

const Post = ({ post, onUpdate }) => {
  const [isLiking, setIsLiking] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [notification, setNotification] = useState({
    message: '',
    type: 'info',
    show: false
  });
  const [editingComment, setEditingComment] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  
  const { user } = useAuth();
  const { socket, isConnected, emit } = useSocket();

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

  const handleLike = async () => {
    if (!user) {
      showNotification('Please login to like posts', 'warning');
      return;
    }
    
    setIsLiking(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/like`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to like post');
      }

      if (data.success) {
        if (onUpdate) {
          onUpdate();
        }
        
        if (isConnected) {
          emit('post_liked', {
            postId: post._id,
            userId: user.id,
            likes: data.post.likes
          });
        }
        
        showNotification(data.message, 'success');
      }
    } catch (error) {
      console.error('Error liking post:', error);
      showNotification(error.message || 'Failed to like post', 'error');
    } finally {
      setIsLiking(false);
    }
  };

  const handleLikeComment = async (commentId) => {
    if (!user) {
      showNotification('Please login to like comments', 'warning');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/comments/${commentId}/like`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to like comment');
      }

      if (data.success) {
        if (onUpdate) {
          onUpdate();
        }

        if (isConnected) {
          emit("comment_liked", {
            postId: post._id,
            commentId: commentId,
            commentAuthorId: data.comment?.author?._id || data.comment?.author,
            user: user,
            commentText: data.comment?.text || ""
          });
        }

        showNotification(data.message, 'success');
      }
    } catch (error) {
      console.error('Error liking comment:', error);
      showNotification(error.message || 'Failed to like comment', 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) {
      showNotification('Comment cannot be empty', 'warning');
      return;
    }
    
    if (!user) {
      showNotification('Please login to comment', 'warning');
      return;
    }

    setIsCommenting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/comments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: commentText.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to add comment');
      }

      if (data.success) {
        setCommentText('');
        showNotification('Comment added successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }
        
        if (isConnected) {
          emit('comment_added', {
            postId: post._id,
            comment: data.comment
          });
        }
      }
    } catch (error) {
      console.error('Error adding comment:', error);
      showNotification(error.message || 'Failed to add comment', 'error');
    } finally {
      setIsCommenting(false);
    }
  };

  const handleAddReply = async (commentId, e) => {
    e.preventDefault();
    if (!replyText.trim()) {
      showNotification('Reply cannot be empty', 'warning');
      return;
    }
    
    if (!user) {
      showNotification('Please login to reply', 'warning');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/comments/${commentId}/replies`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: replyText.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to add reply');
      }

      if (data.success) {
        setReplyText('');
        setReplyingTo(null);
        showNotification('Reply added successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }

        if (isConnected) {
          emit('reply_added', {
            postId: post._id,
            commentId: commentId,
            reply: data.reply
          });
        }
      }
    } catch (error) {
      console.error('Error adding reply:', error);
      showNotification(error.message || 'Failed to add reply', 'error');
    }
  };

  const handleEditComment = async (commentId, e) => {
    e.preventDefault();
    if (!editingCommentText.trim()) {
      showNotification('Comment cannot be empty', 'warning');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/comments/${commentId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: editingCommentText.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to edit comment');
      }

      if (data.success) {
        setEditingComment(null);
        setEditingCommentText('');
        showNotification('Comment updated successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }
      }
    } catch (error) {
      console.error('Error editing comment:', error);
      showNotification(error.message || 'Failed to edit comment', 'error');
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!user) {
      showNotification('Please login to delete comments', 'warning');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete comment');
      }

      if (data.success) {
        showNotification('Comment deleted successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }
      }
    } catch (error) {
      console.error('Error deleting comment:', error);
      showNotification(error.message || 'Failed to delete comment', 'error');
    }
  };

  const handleShare = async () => {
    if (!user) {
      showNotification('Please login to share posts', 'warning');
      return;
    }

    const sharedContent = prompt('Add a message to your share (optional):', '');
    if (sharedContent === null) return;

    setIsSharing(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}/share`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sharedContent: sharedContent || '',
          includeImage: true
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to share post');
      }

      if (data.success) {
        showNotification('Post shared successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }
        
        if (isConnected) {
          emit('post_shared', {
            originalPostId: post._id,
            newPost: data.post
          });
        }
      }
    } catch (error) {
      console.error('Error sharing:', error);
      showNotification(error.message || 'Failed to share', 'error');
    } finally {
      setIsSharing(false);
    }
  };

  const handleDelete = async () => {
    if (!user) {
      showNotification('Please login to delete posts', 'warning');
      return;
    }

    setIsDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/posts/${post._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete post');
      }

      if (data.success) {
        showNotification('Post deleted successfully!', 'success');
        
        if (onUpdate) {
          onUpdate();
        }
        
        if (isConnected) {
          emit('post_deleted', {
            postId: post._id,
            deletedBy: user.id
          });
        }
        
        setShowDeleteConfirm(false);
      }
    } catch (error) {
      console.error('Error deleting post:', error);
      showNotification(error.message || 'Failed to delete post', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const navigateToOriginalPost = () => {
    if (post.isShare && post.originalPostId) {
      showNotification('Navigating to original post...', 'info');
      console.log('Navigating to original post:', post.originalPostId);
      showNotification('Original post navigation would happen here', 'info');
    }
  };

  const isLiked = user && post.likes?.some(like => 
    like.user?._id === user.id || like.user === user.id
  );

  const isShared = user && post.shares?.some(share => 
    share.user?._id === user.id || share.user === user.id
  );

  const isAuthor = user && (post.author?._id === user.id || post.author === user.id);

  const isCommentLiked = (comment) => {
    return user && comment.likes?.some(like => 
      like.user?._id === user.id || like.user === user.id
    );
  };

  const isCommentAuthor = (comment) => {
    return user && (comment.author?._id === user.id || comment.author === user.id);
  };

  const renderPostContent = () => {
    // Handle shared posts
    if (post.isShare) {
      return (
        <div className="space-y-3">
          {post.content && post.content !== "Post content" && (
            <p className="text-gray-800 font-medium leading-relaxed">{post.content}</p>
          )}
        </div>
      );
    }
    
    if (post.content && post.content !== "Post content") {
      return (
        <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{post.content}</p>
      );
    }
    return (
      <div className="text-gray-500 italic">
        {post.image ? 'Shared a photo' : 'Shared a post'}
      </div>
    );
  };

  // Function to check if post has a valid image
  const hasValidImage = () => {
    return post.image && 
           post.image !== "[object Object]" && 
           post.image.url !== "[object Object]" &&
           post.image !== "" &&
           post.image.url !== "";
  };

  return (
    <>
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <span className="text-red-500 text-xl">⚠️</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Delete Post</h3>
                <p className="text-gray-600 text-sm">
                  This action cannot be undone
                </p>
              </div>
            </div>
            <p className="text-gray-700 mb-6">
              Are you sure you want to delete this post? All comments and likes will be permanently removed.
            </p>
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-all duration-200 font-medium"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-6 py-2.5 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:bg-red-300 transition-all duration-200 font-medium flex items-center space-x-2 shadow-lg shadow-red-200"
              >
                {isDeleting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <span>🗑️</span>
                    <span>Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-6 relative transition-all duration-300 hover:shadow-xl">
        {/* Share Header if it's a shared post */}
        {post.isShare && post.originalPost && (
          <div 
            className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 cursor-pointer hover:from-blue-100 hover:to-indigo-100 transition-all duration-300"
            onClick={navigateToOriginalPost}
          >
            <div className="flex items-center space-x-2 text-sm text-blue-600 mb-2">
              <span className="text-lg">🔄</span>
              <span className="font-medium">Shared by {post.author?.name || 'Unknown User'}</span>
              <span className="text-blue-500 hover:text-blue-700 text-xs bg-blue-100 px-2 py-1 rounded-full transition-colors">
                View Original Post
              </span>
            </div>
            <div className="pl-4 border-l-2 border-blue-300">
              <div className="flex items-center space-x-3 mb-3">
                <img
                  src={post.originalPost.author?.avatar || `https://ui-avatars.com/api/?name=${post.originalPost.author?.name || 'User'}&background=3B82F6&color=fff`}
                  alt={post.originalPost.author?.name || 'User'}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-white"
                />
                <div>
                  <span className="font-semibold text-gray-900 text-sm">{post.originalPost.author?.name || 'Unknown User'}</span>
                  <p className="text-gray-500 text-xs">{formatDate(post.originalPost.createdAt)}</p>
                </div>
              </div>
              <p className="text-gray-700 text-sm leading-relaxed">{post.originalPost.content}</p>
              {post.originalPost.image && post.originalPost.image !== "[object Object]" && (
                <div className="mt-3 rounded-lg overflow-hidden max-w-xs border border-gray-200">
                  <img
                    src={post.originalPost.image.url || post.originalPost.image}
                    alt="Original post content"
                    className="w-full h-auto object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Post Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <img
                src={post.author?.avatar || `https://ui-avatars.com/api/?name=${post.author?.name || 'User'}&background=3B82F6&color=fff`}
                alt={post.author?.name || 'User'}
                className="w-12 h-12 rounded-full object-cover ring-4 ring-blue-50"
              />
              {isConnected && (
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full ring-2 ring-white"></div>
              )}
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-lg">{post.author?.name || 'Unknown User'}</h3>
              <div className="flex items-center space-x-2">
                <p className="text-gray-500 text-sm" title={new Date(post.createdAt).toLocaleString()}>
                  {formatDate(post.createdAt)}
                </p>
                {post.isEdited && (
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Edited</span>
                )}
              </div>
            </div>
          </div>

          {isAuthor && (
            <div className="relative">
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="p-3 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all duration-200 group"
                title="Delete post"
              >
                <svg className="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <div className="mb-4">
          {renderPostContent()}
          
          {hasValidImage() && (
            <div className="mt-4 rounded-xl overflow-hidden border border-gray-200 shadow-sm">
              <img
                src={post.image.url || post.image}
                alt="Post content"
                className="w-full h-auto max-h-96 object-cover transition-transform duration-300 hover:scale-105"
              />
            </div>
          )}
        </div>

        <div className="flex items-center space-x-6 text-sm text-gray-500 mb-4 px-2">
          <div className="flex items-center space-x-1">
            <span className="flex -space-x-2">
              {post.likes?.slice(0, 3).map((like, index) => (
                <img
                  key={index}
                  src={like.user?.avatar || `https://ui-avatars.com/api/?name=${like.user?.name || 'User'}&background=3B82F6&color=fff`}
                  alt="Like"
                  className="w-5 h-5 rounded-full border-2 border-white"
                />
              ))}
            </span>
            <span>{post.likes?.length || 0} likes</span>
          </div>
          <span>{post.comments?.length || 0} comments</span>
          <span>{post.shares?.length || 0} shares</span>
        </div>

        <div className="flex border-t border-gray-200 pt-3 space-x-1">
          <button
            onClick={handleLike}
            disabled={isLiking}
            className={`flex-1 flex items-center justify-center py-3 rounded-xl transition-all duration-200 font-medium ${
              isLiked 
                ? 'text-red-500 bg-red-50 hover:bg-red-100' 
                : 'text-gray-600 hover:bg-gray-50'
            } ${isLiking ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span className="mr-2 text-lg">{isLiked ? '❤️' : '🤍'}</span>
            {isLiking ? 'Liking...' : (isLiked ? 'Liked' : 'Like')}
          </button>

          <button
            onClick={() => setShowComments(!showComments)}
            className={`flex-1 flex items-center justify-center py-3 rounded-xl transition-all duration-200 font-medium ${
              showComments 
                ? 'text-blue-500 bg-blue-50 hover:bg-blue-100' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span className="mr-2 text-lg">💬</span>
            Comment
          </button>

          {/* Share Button */}
          <button
            onClick={handleShare}
            disabled={isSharing}
            className={`flex-1 flex items-center justify-center py-3 rounded-xl transition-all duration-200 font-medium ${
              isSharing 
                ? 'opacity-50 cursor-not-allowed' 
                : isShared 
                ? 'text-green-500 bg-green-50 hover:bg-green-100' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span className="mr-2 text-lg">🔄</span>
            {isSharing ? 'Sharing...' : (isShared ? 'Shared' : 'Share')}
          </button>
        </div>

        {showComments && (
          <div className="mt-6 border-t border-gray-200 pt-4">
            {/* Add Comment Form */}
            {user && (
              <form onSubmit={handleAddComment} className="flex space-x-3 mb-6">
                <img
                  src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=3B82F6&color=fff`}
                  alt={user.name}
                  className="w-10 h-10 rounded-full flex-shrink-0 object-cover ring-2 ring-blue-100"
                />
                <div className="flex-1 flex space-x-3">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 px-4 py-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-gray-50 transition-all duration-200"
                    maxLength="280"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || isCommenting}
                    className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-full hover:from-blue-600 hover:to-blue-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg shadow-blue-200"
                  >
                    {isCommenting ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      'Post'
                    )}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
              {post.comments && post.comments.length > 0 ? (
                [...post.comments]
                  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                  .map(comment => (
                  <div key={comment._id} className="flex space-x-3 group">
                    <img
                      src={comment.author?.avatar || `https://ui-avatars.com/api/?name=${comment.author?.name || 'User'}&background=3B82F6&color=fff`}
                      alt={comment.author?.name || 'User'}
                      className="w-10 h-10 rounded-full flex-shrink-0 object-cover ring-2 ring-gray-100"
                    />
                    <div className="flex-1 bg-gray-50 rounded-2xl p-4 transition-all duration-200 hover:bg-gray-100">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <span className="font-semibold text-gray-900 text-sm">
                            {comment.author?.name || 'Unknown User'}
                          </span>
                          <span className="text-xs text-gray-500 bg-white px-2 py-1 rounded-full" title={new Date(comment.createdAt).toLocaleString()}>
                            {formatDate(comment.createdAt)}
                            {comment.isEdited && ' • Edited'}
                          </span>
                        </div>
                        
                        {isCommentAuthor(comment) && (
                          <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <button
                              onClick={() => {
                                setEditingComment(comment._id);
                                setEditingCommentText(comment.text);
                              }}
                              className="text-xs text-blue-500 hover:text-blue-700 bg-blue-50 px-2 py-1 rounded-lg transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteComment(comment._id)}
                              className="text-xs text-red-500 hover:text-red-700 bg-red-50 px-2 py-1 rounded-lg transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>

                      {editingComment === comment._id ? (
                        <form onSubmit={(e) => handleEditComment(comment._id, e)} className="mb-3">
                          <input
                            type="text"
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white"
                            maxLength="280"
                            autoFocus
                          />
                          <div className="flex space-x-2 mt-3">
                            <button
                              type="submit"
                              className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors font-medium"
                            >
                              Save Changes
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingComment(null);
                                setEditingCommentText('');
                              }}
                              className="px-4 py-2 bg-gray-500 text-white rounded-lg text-sm hover:bg-gray-600 transition-colors font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <p className="text-gray-800 text-sm mb-3 leading-relaxed">{comment.text}</p>
                      )}

                      <div className="flex items-center space-x-4 text-xs text-gray-500">
                        <button
                          onClick={() => handleLikeComment(comment._id)}
                          className={`flex items-center space-x-2 px-3 py-1.5 rounded-full transition-all duration-200 ${
                            isCommentLiked(comment) 
                              ? 'text-red-500 bg-red-50' 
                              : 'hover:text-gray-700 hover:bg-white'
                          }`}
                        >
                          <span className="text-sm">{isCommentLiked(comment) ? '❤️' : '🤍'}</span>
                          <span className="font-medium">{comment.likes?.length || 0}</span>
                        </button>
                        <button
                          onClick={() => setReplyingTo(replyingTo === comment._id ? null : comment._id)}
                          className="px-3 py-1.5 rounded-full hover:text-gray-700 hover:bg-white transition-all duration-200"
                        >
                          Reply
                        </button>
                      </div>

                      {replyingTo === comment._id && (
                        <form onSubmit={(e) => handleAddReply(comment._id, e)} className="mt-4 flex space-x-3">
                          <img
                            src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name}&background=3B82F6&color=fff`}
                            alt={user?.name}
                            className="w-8 h-8 rounded-full flex-shrink-0 object-cover ring-2 ring-blue-100"
                          />
                          <div className="flex-1 flex space-x-3">
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Write a reply..."
                              className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white"
                              maxLength="280"
                            />
                            <button
                              type="submit"
                              disabled={!replyText.trim()}
                              className="px-4 py-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 disabled:bg-gray-400 text-sm font-medium transition-colors"
                            >
                              Reply
                            </button>
                          </div>
                        </form>
                      )}

                      {comment.replies && comment.replies.length > 0 && (
                        <div className="mt-4 space-y-3">
                          {comment.replies.map(reply => (
                            <div key={reply._id} className="flex space-x-3 pl-4 border-l-2 border-blue-200">
                              <img
                                src={reply.author?.avatar || `https://ui-avatars.com/api/?name=${reply.author?.name || 'User'}&background=3B82F6&color=fff`}
                                alt={reply.author?.name || 'User'}
                                className="w-8 h-8 rounded-full flex-shrink-0 object-cover ring-2 ring-white"
                              />
                              <div className="flex-1 bg-white rounded-xl p-3">
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className="font-semibold text-xs text-gray-900">
                                    {reply.author?.name || 'Unknown User'}
                                  </span>
                                  <span className="text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded-full">
                                    {formatDate(reply.createdAt)}
                                    {reply.isEdited && ' • Edited'}
                                  </span>
                                </div>
                                <p className="text-gray-800 text-xs leading-relaxed">{reply.text}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500 text-sm">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">💬</span>
                  </div>
                  <p className="font-medium">No comments yet</p>
                  <p className="text-gray-400">Be the first to share your thoughts!</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Post;