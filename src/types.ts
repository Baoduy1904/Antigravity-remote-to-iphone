export type ModelType = 'flash_lite' | 'flash' | 'pro';

export interface Message {
  id: string;
  sender: 'user' | 'agent';
  content: string;
  timestamp: string;
  status?: 'sending' | 'sent' | 'received';
  thinkingSteps?: string[]; // Stores intermediate thinking steps when verbose mode is ON
}

export interface Conversation {
  id: string;
  title: string;
  model: ModelType;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
}

export interface ConnectionConfig {
  mode: 'simulator' | 'bridge';
  bridgeUrl: string; // e.g. "http://192.168.1.100:3847" or ngrok URL
  reconnectCount: number;
  connectionType?: 'local' | 'remote'; // local WiFi vs remote public tunnel
  tunnelProvider?: 'ngrok' | 'cloudflare' | 'tailscale';
  ngrokToken?: string;
  cfLocalPort?: number;
  
  // Custom enhanced settings
  verbose?: boolean; // Verbose agent chat flag
  quotaLimits?: Record<ModelType, number>; // Message count limits for each model
  quotaUsed?: Record<ModelType, number>; // Message used count for each model
  quotaAlertThreshold?: number; // e.g., 80 for 80% threshold
  quotaAlertEnabled?: boolean;
  refreshAlertEnabled?: boolean; // toggle reminder before refresh
  refreshAlertMinutes?: number; // 5, 10, 15, 20 mins
  refreshSound?: 'beep' | 'radar' | 'zen' | 'alert' | 'silent'; // custom alert sounds
  nextRefreshTime?: Record<ModelType, string>; // ISO date strings of next refresh cycle
}
