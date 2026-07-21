import { createContext, useContext, useEffect, useState } from 'react';
import { getSocket } from '../services/socket';

const SocketContext = createContext(null);

/**
 * connectionState is the 4-value state Feature 5 asks for. isConnected stays
 * around too since a lot of code just wants a boolean.
 *   connecting    - never connected yet, or the very first attempt
 *   connected     - live
 *   reconnecting  - was connected, dropped, socket.io is retrying
 *   disconnected  - retries exhausted; needs a manual reconnect
 */
export function SocketProvider({ children }) {
  const [socket] = useState(getSocket);
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [connectionState, setConnectionState] = useState(
    socket.connected ? 'connected' : 'connecting'
  );

  useEffect(() => {
    const handleConnect = () => {
      setIsConnected(true);
      setConnectionState('connected');
    };
    const handleDisconnect = (reason) => {
      setIsConnected(false);
      // A manual disconnect (explicit leave) won't auto-retry; anything else
      // (transport drop, server restart) will, so show it as reconnecting.
      setConnectionState(reason === 'io client disconnect' ? 'disconnected' : 'reconnecting');
    };
    const handleReconnectAttempt = () => setConnectionState('reconnecting');
    const handleReconnectFailed = () => setConnectionState('disconnected');

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect_failed', handleReconnectFailed);

    if (!socket.connected) socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect_failed', handleReconnectFailed);
    };
  }, [socket]);

  function reconnectManually() {
    setConnectionState('connecting');
    socket.connect();
  }

  return (
    <SocketContext.Provider value={{ socket, isConnected, connectionState, reconnectManually }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within a SocketProvider');
  return ctx;
}
