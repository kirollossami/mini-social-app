// src/pages/Messages.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import useSocket from '../hooks/useSocket';
import { 
  Send, 
  Smile, 
  Image as ImageIcon, 
  Paperclip, 
  MoreVertical,
  Edit3,
  Trash2,
  Reply,
  X,
  Check,
  CheckCheck
} from 'lucide-react';

const Messages = () => {
  const { user } = useAuth();
  const { socket, isConnected, on, off, emit } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [showMenu, setShowMenu] = useState(null);
  const [typingUsers, setTypingUsers] = useState([]);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const fetchConversations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/messages/conversations', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setConversations(data.conversations || []);
      }
    } catch (error) {
      console.error('Error fetching conversations:', error);
    }
  };

  const fetchMessages = async (conversationId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5000/api/messages/conversations/${conversationId}/messages`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
        
        const conversation = conversations.find(c => c._id === conversationId);
        setSelectedConversation(conversation);
        
        markAsRead(conversationId);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (conversationId) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(
        `http://localhost:5000/api/messages/conversations/${conversationId}/read`,
        {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const sendMessage = async () => {
    if ((!newMessage.trim() && !fileInputRef.current?.files[0]) || sending) return;

    try {
      setSending(true);
      const token = localStorage.getItem('token');
      const formData = new FormData();
      
      if (newMessage.trim()) {
        formData.append('content', newMessage);
      }
      
      if (replyingTo) {
        formData.append('replyTo', replyingTo._id);
      }
      
      if (fileInputRef.current?.files[0]) {
        formData.append('file', fileInputRef.current.files[0]);
      }

      const response = await fetch(
        `http://localhost:5000/api/messages/conversations/${selectedConversation._id}/messages`,
        {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData,
        }
      );

      if (response.ok) {
        setNewMessage('');
        setReplyingTo(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const editMessage = async (messageId, newContent) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5000/api/messages/messages/${messageId}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: newContent }),
        }
      );

      if (response.ok) {
        setEditingMessage(null);
      }
    } catch (error) {
      console.error('Error editing message:', error);
    }
  };

  const deleteMessage = async (messageId, deleteForEveryone = false) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5000/api/messages/messages/${messageId}`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ deleteForEveryone }),
        }
      );

      if (response.ok) {
        setShowMenu(null);
      }
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const addReaction = async (messageId, emoji) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(
        `http://localhost:5000/api/messages/messages/${messageId}/reactions`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ emoji }),
        }
      );
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  };

  const handleTyping = (isTyping) => {
    if (selectedConversation) {
      emit('user_typing', {
        conversationId: selectedConversation._id,
        isTyping
      });
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (socket && isConnected) {
      const handleNewMessage = (data) => {
        if (selectedConversation && data.conversation === selectedConversation._id) {
          setMessages(prev => [...prev, data.message]);
          markAsRead(selectedConversation._id);
        }
        fetchConversations();
      };

      const handleMessageUpdated = (data) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId ? data.message : msg
        ));
      };

      const handleMessageDeleted = (data) => {
        setMessages(prev => prev.filter(msg => msg._id !== data.messageId));
        fetchConversations();
      };

      const handleUserTyping = (data) => {
        if (data.conversationId === selectedConversation?._id) {
          setTypingUsers(prev => {
            const filtered = prev.filter(u => u.userId !== data.userId);
            return data.isTyping 
              ? [...filtered, { userId: data.userId, userName: data.userName }]
              : filtered;
          });
        }
      };

      on('new_message', handleNewMessage);
      on('message_updated', handleMessageUpdated);
      on('message_deleted', handleMessageDeleted);
      on('user_typing', handleUserTyping);

      return () => {
        off('new_message', handleNewMessage);
        off('message_updated', handleMessageUpdated);
        off('message_deleted', handleMessageDeleted);
        off('user_typing', handleUserTyping);
      };
    }
  }, [socket, isConnected, selectedConversation, on, off]);

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUsers]);

  useEffect(() => {
    let typingTimer;
    
    if (newMessage.trim()) {
      handleTyping(true);
      typingTimer = setTimeout(() => handleTyping(false), 1000);
    } else {
      handleTyping(false);
    }

    return () => {
      clearTimeout(typingTimer);
      handleTyping(false);
    };
  }, [newMessage]);

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const isMessageRead = (message) => {
    return message.readBy && message.readBy.length > 0;
  };

  const commonReactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="flex h-[600px]">
            
            {/* Sidebar */}
            <div className="w-1/3 border-r border-gray-200 flex flex-col">
              <div className="p-4 border-b border-gray-200">
                <h1 className="text-xl font-bold text-gray-900">Messages</h1>
                <p className="text-sm text-gray-600">Chat with your connections</p>
              </div>

              <div className="flex-1 overflow-y-auto">
                {conversations.map((conversation) => (
                  <div
                    key={conversation._id}
                    className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                      selectedConversation?._id === conversation._id 
                        ? 'bg-blue-50 border-blue-200' 
                        : ''
                    }`}
                    onClick={() => fetchMessages(conversation._id)}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <img
                          src={conversation.otherUser?.avatar || `https://ui-avatars.com/api/?name=${conversation.otherUser?.name}&background=6366F1&color=fff`}
                          alt={conversation.otherUser?.name}
                          className="w-12 h-12 rounded-full"
                        />
                        {conversation.otherUser?.isOnline && (
                          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {conversation.otherUser?.name}
                          </h3>
                          <span className="text-xs text-gray-500">
                            {conversation.lastMessageAt && formatTime(conversation.lastMessageAt)}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 truncate">
                          {conversation.lastMessage?.content || 'No messages yet'}
                        </p>
                        {conversation.unreadCount > 0 && (
                          <span className="inline-block mt-1 bg-red-500 text-white text-xs rounded-full px-2 py-1">
                            {conversation.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col">
              {selectedConversation ? (
                <>
                  <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <img
                            src={selectedConversation.otherUser?.avatar || `https://ui-avatars.com/api/?name=${selectedConversation.otherUser?.name}&background=6366F1&color=fff`}
                            alt={selectedConversation.otherUser?.name}
                            className="w-10 h-10 rounded-full"
                          />
                          {selectedConversation.otherUser?.isOnline && (
                            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white"></div>
                          )}
                        </div>
                        <div>
                          <h2 className="text-lg font-semibold text-gray-900">
                            {selectedConversation.otherUser?.name}
                          </h2>
                          <p className="text-sm text-gray-600">
                            {selectedConversation.otherUser?.isOnline ? 'Online' : 'Offline'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {loading ? (
                      <div className="flex justify-center items-center h-32">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="text-center text-gray-500 py-8">
                        No messages yet. Start a conversation!
                      </div>
                    ) : (
                      messages.map((message) => (
                        <div
                          key={message._id}
                          className={`flex ${message.sender?._id === user?._id ? 'justify-end' : 'justify-start'}`}
                        >
                          <div className="max-w-xs lg:max-w-md">
                            {/* Reply Preview */}
                            {message.replyTo && (
                              <div className="mb-1 px-3 py-2 bg-gray-100 rounded-lg border-l-2 border-blue-500">
                                <p className="text-xs text-gray-600 font-medium">
                                  Replying to {message.replyTo.sender?.name}
                                </p>
                                <p className="text-sm text-gray-700 truncate">
                                  {message.replyTo.content}
                                </p>
                              </div>
                            )}

                            <div
                              className={`relative group px-4 py-2 rounded-2xl ${
                                message.sender?._id === user?._id
                                  ? 'bg-blue-600 text-white rounded-br-none'
                                  : 'bg-gray-200 text-gray-900 rounded-bl-none'
                              }`}
                            >
                              {message.isEdited && (
                                <span className="text-xs opacity-75 italic mr-2">(edited)</span>
                              )}
                              
                              {editingMessage?._id === message._id ? (
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="text"
                                    defaultValue={message.content}
                                    className="flex-1 bg-transparent border-b border-white outline-none"
                                    autoFocus
                                    onKeyPress={(e) => {
                                      if (e.key === 'Enter') {
                                        editMessage(message._id, e.target.value);
                                      }
                                    }}
                                  />
                                  <button
                                    onClick={() => setEditingMessage(null)}
                                    className="p-1 hover:bg-white hover:bg-opacity-20 rounded"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>
                              ) : (
                                <p className="text-sm">{message.content}</p>
                              )}

                              {message.sender?._id === user?._id && (
                                <div className="absolute top-0 -right-8 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <div className="relative">
                                    <button
                                      onClick={() => setShowMenu(showMenu === message._id ? null : message._id)}
                                      className="p-1 bg-gray-700 text-white rounded"
                                    >
                                      <MoreVertical size={14} />
                                    </button>
                                    
                                    {showMenu === message._id && (
                                      <div className="absolute right-0 top-8 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10 min-w-32">
                                        <button
                                          onClick={() => {
                                            setEditingMessage(message);
                                            setShowMenu(null);
                                          }}
                                          className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                        >
                                          <Edit3 size={14} />
                                          <span>Edit</span>
                                        </button>
                                        <button
                                          onClick={() => deleteMessage(message._id, false)}
                                          className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                                        >
                                          <Trash2 size={14} />
                                          <span>Delete for me</span>
                                        </button>
                                        <button
                                          onClick={() => deleteMessage(message._id, true)}
                                          className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                                        >
                                          <Trash2 size={14} />
                                          <span>Delete for everyone</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                              {message.reactions && message.reactions.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {message.reactions.map((reaction, idx) => (
                                    <span
                                      key={idx}
                                      className="text-xs bg-white bg-opacity-20 px-2 py-1 rounded-full"
                                    >
                                      {reaction.emoji}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className={`flex items-center justify-between mt-1 ${
                                message.sender?._id === user?._id ? 'text-blue-100' : 'text-gray-500'
                              }`}>
                                <span className="text-xs">
                                  {formatTime(message.createdAt)}
                                </span>
                                {message.sender?._id === user?._id && (
                                  <span className="text-xs ml-2">
                                    {isMessageRead(message) ? (
                                      <CheckCheck size={12} />
                                    ) : (
                                      <Check size={12} />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex justify-center mt-1 space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {commonReactions.map((emoji) => (
                                <button
                                  key={emoji}
                                  onClick={() => addReaction(message._id, emoji)}
                                  className="text-sm bg-white border border-gray-200 rounded-full p-1 hover:bg-gray-50 transition-colors"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))
                    )}

                    {typingUsers.length > 0 && (
                      <div className="flex justify-start">
                        <div className="bg-gray-200 text-gray-900 rounded-2xl rounded-bl-none px-4 py-2">
                          <div className="flex items-center space-x-2">
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                            </div>
                            <span className="text-sm text-gray-600">
                              {typingUsers.map(u => u.userName).join(', ')} typing...
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {replyingTo && (
                    <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="text-xs text-gray-600 font-medium">
                            Replying to {replyingTo.sender?.name}
                          </p>
                          <p className="text-sm text-gray-700 truncate">
                            {replyingTo.content}
                          </p>
                        </div>
                        <button
                          onClick={() => setReplyingTo(null)}
                          className="p-1 text-gray-500 hover:text-gray-700"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-4 border-t border-gray-200">
                    <div className="flex space-x-2">
                      <div className="flex space-x-1">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <Paperclip size={20} />
                        </button>
                        <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors">
                          <ImageIcon size={20} />
                        </button>
                        <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors">
                          <Smile size={20} />
                        </button>
                      </div>
                      
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                        placeholder="Type a message..."
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        disabled={sending}
                      />
                      
                      <button
                        onClick={sendMessage}
                        disabled={(!newMessage.trim() && !fileInputRef.current?.files[0]) || sending}
                        className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Send size={20} />
                      </button>
                    </div>
                    
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*,video/*,.pdf,.doc,.docx"
                      onChange={() => {
                        if (fileInputRef.current?.files[0]) {
                          sendMessage();
                        }
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Send size={24} className="text-gray-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Select a conversation
                    </h3>
                    <p className="text-gray-600">
                      Choose a conversation from the sidebar to start messaging
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Messages;