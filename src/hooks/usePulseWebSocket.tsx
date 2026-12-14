/** @deprecated Fabricated pulse sockets are retired. Use stored, validated measurements. */
export const usePulseWebSocket = () => ({
  isConnected: false,
  currentPulse: null,
  pulseHistory: [],
  sendCommand: () => undefined,
  reconnect: () => undefined,
  disconnect: () => undefined,
});
