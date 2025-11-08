// src/hooks/useSocket.jsx
import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';

const useSocket = () => {
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const connectionAttemptsRef = useRef(0);
  const maxConnectionAttempts = 3;
  const { user } = useAuth();
  const isConnectingRef = useRef(false);
  const joinedRoomsRef = useRef([]); 

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        console.log('👤 No user, cleaning up socket');
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
        connectionAttemptsRef.current = 0;
        joinedRoomsRef.current = [];
      }
      return;
    }

    if (socketRef.current && socketRef.current.connected) {
      console.log('Socket already connected, skipping reconnection');
      if (!joinedRoomsRef.current.includes(user._id)) {
        socketRef.current.emit('joinRoom', user._id);
        joinedRoomsRef.current.push(user._id);
        console.log('Joined socket room for user:', user._id);
      }
      return;
    }

    if (isConnectingRef.current) {
      console.log('Connection already in progress, skipping...');
      return;
    }

    if (connectionAttemptsRef.current >= maxConnectionAttempts) {
      console.log('Max connection attempts reached, stopping');
      return;
    }

    console.log('Setting up socket connection...', { user: user.id });

    isConnectingRef.current = true;
    connectionAttemptsRef.current += 1;

    try {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
      }

      socketRef.current = io('http://localhost:5000', {
        transports: ['websocket', 'polling'],
        auth: { token: localStorage.getItem('token') },
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 10000,
        forceNew: true
      });

      const socket = socketRef.current;

      socket.on('connect', () => {
        console.log('Socket connected successfully');
        setIsConnected(true);
        connectionAttemptsRef.current = 0;
        isConnectingRef.current = false;

        if (!joinedRoomsRef.current.includes(user._id)) {
          socket.emit('joinRoom', user._id);
          joinedRoomsRef.current.push(user._id);
          console.log('Joined socket room for user:', user._id);
        }
      });

      socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
        setIsConnected(false);
        isConnectingRef.current = false;
      });

      socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error.message);
        setIsConnected(false);
        isConnectingRef.current = false;
      });

      socket.on('reconnect', (attemptNumber) => {
        console.log(`Reconnected after ${attemptNumber} attempts`);
        setIsConnected(true);
        connectionAttemptsRef.current = 0;
        if (!joinedRoomsRef.current.includes(user._id)) {
          socket.emit('joinRoom', user._id);
          joinedRoomsRef.current.push(user._id);
          console.log('Rejoined socket room for user:', user._id);
        }
      });

      socket.on('reconnect_error', (error) => {
        console.error('Reconnection error:', error);
      });

      socket.on('reconnect_failed', () => {
        console.error('Failed to reconnect after multiple attempts');
        connectionAttemptsRef.current = maxConnectionAttempts;
      });

    } catch (error) {
      console.error('Error setting up socket:', error);
      isConnectingRef.current = false;
    }

    return () => {
      console.log('Cleaning up socket listeners (component unmount or user change)');
      isConnectingRef.current = false;

      if (socketRef.current) {
        socketRef.current.off('connect');
        socketRef.current.off('disconnect');
        socketRef.current.off('connect_error');
        socketRef.current.off('reconnect');
        socketRef.current.off('reconnect_error');
        socketRef.current.off('reconnect_failed');

        if (!user) {
          console.log('User changed, disconnecting socket');
          socketRef.current.disconnect();
          socketRef.current = null;
          setIsConnected(false);
          connectionAttemptsRef.current = 0;
          joinedRoomsRef.current = [];
        }
      }
    };
  }, [user]);

  const emit = useCallback((event, data) => {
    if (socketRef.current && isConnected) {
      socketRef.current.emit(event, data);
      console.log(`Emitted ${event}:`, data);
    } else {
      console.warn(`Socket not connected, cannot emit: ${event}`);
    }
  }, [isConnected]);

  const on = useCallback((event, callback) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback);
    }
  }, []);

  const off = useCallback((event, callback) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      console.log('🔌 Manually disconnecting socket');
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
      connectionAttemptsRef.current = 0;
      joinedRoomsRef.current = [];
    }
  }, []);

  const connect = useCallback(() => {
    if (socketRef.current && !socketRef.current.connected && connectionAttemptsRef.current < maxConnectionAttempts) {
      console.log('Manually connecting socket');
      connectionAttemptsRef.current = 0;
      socketRef.current.connect();
    }
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    emit,
    on,
    off,
    disconnect,
    connect
  };
};

export default useSocket;
