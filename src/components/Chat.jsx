/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect, useRef } from 'react';
import useSocket from '../hooks/useSocket';
import { useAuth } from '../context/AuthContext';

const Chat = () => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  
  const { socket, isConnected } = useSocket();
  const { user } = useAuth();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (socket) {
      console.log('Setting up socket listeners in Chat');

      // Message events
      socket.on('newMessage', (message) => {
        console.log('New message received:', message);
        setMessages(prev => [...prev, message]);
        setTypingUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(message.user.id);
          return newSet;
        });
      });

      socket.on('userTyping', (userData) => {
        console.log('⌨User typing:', userData);
        setTypingUsers(prev => new Set(prev).add(userData.id));
      });

      socket.on('userStopTyping', (userData) => {
        console.log('💤 User stopped typing:', userData);
        setTypingUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(userData.id);
          return newSet;
        });
      });

      // Socket.io events (new_message instead of sendMessage)
      socket.on('new_message', (message) => {
        console.log('New message via new_message event:', message);
        setMessages(prev => [...prev, message]);
      });

      return () => {
        console.log('Cleaning up Chat socket listeners');
        if (socket) {
          socket.off('newMessage');
          socket.off('userTyping');
          socket.off('userStopTyping');
          socket.off('new_message');
        }
      };
    }
  }, [socket]);

  const handleTyping = () => {
    if (!isTyping && socket) {
      setIsTyping(true);
      socket.emit('typing', { id: user.id, name: user.name });
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout
    typingTimeoutRef.current = setTimeout(() => {
      if (socket) {
        socket.emit('stopTyping', { id: user.id, name: user.name });
        setIsTyping(false);
      }
    }, 1000);
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket || !user) return;

    const message = {
      id: Date.now().toString(),
      text: newMessage.trim(),
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar
      },
      timestamp: new Date(),
      type: 'text'
    };

    console.log('Sending message:', message);
    
    socket.emit('send_message', message);
    socket.emit('sendMessage', message);
    
    setNewMessage('');
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (socket && isTyping) {
      socket.emit('stopTyping', { id: user.id, name: user.name });
      socket.emit('stop_typing', { id: user.id, name: user.name });
      setIsTyping(false);
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const formatDate = (timestamp) => {
    const messageDate = new Date(timestamp);
    const today = new Date();
    
    if (messageDate.toDateString() === today.toDateString()) {
      return 'Today';
    }
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (messageDate.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    
    return messageDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  // group messages by date
  const groupedMessages = messages.reduce((groups, message) => {
    const date = formatDate(message.timestamp);
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(message);
    return groups;
  }, {});

  const sampleMessages = [
    {
      id: '1',
      text: "Hello everyone! Welcome to MiniSocial!",
      user: { 
        id: 'john', 
        name: "John Doe", 
        avatar: "https://ui-avatars.com/api/?name=John+Doe&background=10B981&color=fff&size=128" 
      },
      timestamp: new Date(Date.now() - 3600000),
      type: 'text'
    },
    {
      id: '2',
      text: "Hey John! This platform looks amazing. Great work team!",
      user: { 
        id: 'sarah', 
        name: "Sarah Wilson", 
        avatar: "https://ui-avatars.com/api/?name=Sarah+Wilson&background=8B5CF6&color=fff&size=128" 
      },
      timestamp: new Date(Date.now() - 1800000),
      type: 'text'
    },
    {
      id: '3',
      text: "Can't wait to see this project grow!",
      user: { 
        id: 'mike', 
        name: "Mike Chen", 
        avatar: "https://ui-avatars.com/api/?name=Mike+Chen&background=EF4444&color=fff&size=128" 
      },
      timestamp: new Date(Date.now() - 900000),
      type: 'text'
    }
  ];

  // Load sample messages initially
  useEffect(() => {
    if (messages.length === 0) {
      console.log('Loading sample messages');
      setMessages(sampleMessages);
    }
  }, []);

  const typingUsersArray = Array.from(typingUsers);

  return (
    <div className="relative">
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 flex items-center justify-center z-50 group"
        >
          <div className="relative">
            💬
            {isConnected && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></div>
            )}
            {!isConnected && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full border-2 border-white"></div>
            )}
          </div>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-6 right-6 w-80 h-96 bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-50 animate-slide-up">
          {/* Chat Header */}
          <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-t-2xl">
            <div className="flex items-center space-x-3">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'} animate-pulse`}></div>
              <div>
                <h3 className="font-semibold">General Chat</h3>
                <p className="text-xs text-blue-100">
                  {isConnected ? `${messages.length} messages` : 'Connecting...'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white hover:text-blue-200 transition-colors p-1 rounded-lg hover:bg-white hover:bg-opacity-20"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto bg-gray-50">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-500">
                <div className="text-4xl mb-2">💬</div>
                <p className="text-sm text-center">No messages yet.<br/>Start the conversation!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedMessages).map(([date, dateMessages]) => (
                  <div key={date}>
                    {/* Date Separator */}
                    <div className="flex items-center justify-center my-4">
                      <div className="bg-gray-200 text-gray-600 text-xs px-3 py-1 rounded-full">
                        {date}
                      </div>
                    </div>
                    
                    {/* Messages for this date */}
                    {dateMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex space-x-3 ${
                          message.user.id === user?.id ? 'flex-row-reverse space-x-reverse' : ''
                        }`}
                      >
                        <img
                          src={message.user.avatar}
                          alt={message.user.name}
                          className="w-8 h-8 rounded-full flex-shrink-0 border-2 border-white shadow-sm"
                        />
                        <div
                          className={`max-w-xs px-4 py-2 rounded-2xl shadow-sm ${
                            message.user.id === user?.id
                              ? 'bg-blue-500 text-white rounded-br-none'
                              : 'bg-white text-gray-800 rounded-bl-none border border-gray-200'
                          }`}
                        >
                          {message.user.id !== user?.id && (
                            <p className="text-xs font-medium text-gray-600 mb-1">
                              {message.user.name}
                            </p>
                          )}
                          <p className="text-sm">{message.text}</p>
                          <p className={`text-xs mt-1 ${
                            message.user.id === user?.id ? 'text-blue-100' : 'text-gray-500'
                          }`}>
                            {formatTime(message.timestamp)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
                
                {typingUsersArray.length > 0 && (
                  <div className="flex items-center space-x-2 text-gray-500 text-sm italic">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span>
                      {typingUsersArray.length === 1 
                        ? `Someone is typing...`
                        : `${typingUsersArray.length} people are typing...`
                      }
                    </span>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <form onSubmit={sendMessage} className="p-4 border-t border-gray-200 bg-white rounded-b-2xl">
            <div className="flex space-x-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => {
                  setNewMessage(e.target.value);
                  handleTyping();
                }}
                placeholder={isConnected ? "Type a message..." : "Connecting..."}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-gray-50"
                maxLength="500"
                disabled={!isConnected}
              />
              <button
                type="submit"
                disabled={!newMessage.trim() || !isConnected}
                className="px-4 py-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105 disabled:scale-100 text-sm font-medium"
              >
                Send
              </button>
            </div>
            <div className="flex justify-between items-center mt-2 px-2">
              <span className={`text-xs ${newMessage.length > 450 ? 'text-red-500' : 'text-gray-500'}`}>
                {newMessage.length}/500
              </span>
              {!isConnected && (
                <span className="text-xs text-orange-500 flex items-center">
                  <div className="w-2 h-2 bg-orange-500 rounded-full mr-1 animate-pulse"></div>
                  Connecting...
                </span>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Chat;