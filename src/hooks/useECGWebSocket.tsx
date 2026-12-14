/** @deprecated The unauthenticated legacy socket is retired. Use Live Device monitoring. */
export const useECGWebSocket = () => ({
  isConnected: false,
  ecgData: { samples: [], predictions: [], processing: false },
  bufferProgress: 0,
  reconnect: () => undefined,
  disconnect: () => undefined,
});
