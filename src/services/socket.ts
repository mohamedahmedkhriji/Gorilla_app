import { io } from 'socket.io-client';
import { Capacitor } from '@capacitor/core';
import { getStoredUserAuthToken } from '../shared/authStorage';
import { getStoredAdminAuthToken } from '../shared/adminAuthStorage';
import { dispatchNotificationReceived } from './notificationEvents';

const DEFAULT_SOCKET_ORIGIN =
  typeof window !== 'undefined'
    ? Capacitor.isNativePlatform()
      ? 'http://10.0.2.2:5001'
      : `${window.location.protocol}//${window.location.hostname}:5001`
    : 'http://localhost:5001';

const normalizeNativeLocalhostSocketUrl = (url: string) => {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return url;
  return url
    .replace(/^https?:\/\/localhost(?::\d+)?(?=\/|$)/i, 'http://10.0.2.2:5001')
    .replace(/^https?:\/\/127\.0\.0\.1(?::\d+)?(?=\/|$)/i, 'http://10.0.2.2:5001');
};

const SOCKET_URL =
  normalizeNativeLocalhostSocketUrl(
    import.meta.env.VITE_SOCKET_URL ||
    (import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
      : DEFAULT_SOCKET_ORIGIN),
  );

const socket = io(SOCKET_URL, {
  transports: ['polling', 'websocket'],
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 8,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 5000,
});

let hasLoggedConnectError = false;
let pendingJoin: { id: number; type: 'user' | 'coach' } | null = null;
let pendingDisconnectTimer: ReturnType<typeof setTimeout> | null = null;

const getSocketAuthToken = () => {
  if (typeof window !== 'undefined' && /admin/i.test(window.location.pathname)) {
    return getStoredAdminAuthToken() || '';
  }
  return getStoredUserAuthToken() || '';
};

const clearPendingDisconnect = () => {
  if (!pendingDisconnectTimer) return;
  clearTimeout(pendingDisconnectTimer);
  pendingDisconnectTimer = null;
};

socket.on('connect', () => {
  hasLoggedConnectError = false;
  console.log('Socket connected:', socket.id);
  if (pendingJoin) {
    socket.emit('join', pendingJoin);
  }
});

socket.on('disconnect', () => {
  console.log('Socket disconnected');
});

socket.on('connect_error', (error: Error) => {
  const message = String(error?.message || 'Connection failed');
  if (message === 'Authentication required' || message === 'Invalid session') {
    socket.disconnect();
  }
  if (hasLoggedConnectError) return;
  hasLoggedConnectError = true;
  console.warn('Socket unavailable:', message);
});

socket.on('notification:new', (notification: Record<string, unknown>) => {
  dispatchNotificationReceived(notification);
});

export const socketService = {
  connect: (id: number, type: 'user' | 'coach') => {
    if (!id || !type) return;
    const token = getSocketAuthToken();
    if (!token) return;
    clearPendingDisconnect();
    pendingJoin = { id, type };
    socket.auth = { token };
    if (!socket.connected && !socket.active) {
      socket.connect();
    }
    console.log('Joining room for', type, id);
    if (socket.connected) {
      socket.emit('join', { id, type });
    }
  },

  sendMessage: (senderId: number, senderType: 'user' | 'coach', receiverId: number, receiverType: 'user' | 'coach', message: string) => {
    console.log('Sending message:', { senderId, senderType, receiverId, receiverType, message });
    socket.emit('sendMessage', { senderId, senderType, receiverId, receiverType, message });
  },

  sendTyping: (
    senderId: number,
    senderType: 'user' | 'coach',
    receiverId: number,
    receiverType: 'user' | 'coach',
    isTyping: boolean,
  ) => {
    socket.emit(isTyping ? 'typing' : 'stopTyping', {
      senderId,
      senderType,
      receiverId,
      receiverType,
    });
  },

  onNewMessage: (callback: (message: any) => void) => {
    const handler = (msg: any) => {
      console.log('New message received:', msg);
      callback(msg);
    };

    socket.on('newMessage', handler);

    return () => {
      socket.off('newMessage', handler);
    };
  },

  onTyping: (callback: (payload: any) => void) => {
    const handler = (payload: any) => callback(payload);
    socket.on('typing', handler);
    return () => {
      socket.off('typing', handler);
    };
  },

  onRepyGameLobbyUpdated: (callback: (payload: any) => void) => {
    const handler = (payload: any) => callback(payload);
    socket.on('repy-game:lobby-updated', handler);
    return () => {
      socket.off('repy-game:lobby-updated', handler);
    };
  },

  disconnect: () => {
    socket.off('newMessage');
    socket.off('typing');
    socket.off('repy-game:lobby-updated');
    socket.off('messageError');
    clearPendingDisconnect();
    pendingDisconnectTimer = setTimeout(() => {
      pendingJoin = null;
      socket.disconnect();
      pendingDisconnectTimer = null;
    }, 250);
  }
};
