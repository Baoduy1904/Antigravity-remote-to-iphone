import React, { useState, useEffect, useRef } from 'react';
import {
  Smartphone,
  Wifi,
  WifiOff,
  Terminal,
  ArrowRight,
  Send,
  Plus,
  Trash2,
  Settings,
  HelpCircle,
  Copy,
  Check,
  Database,
  RefreshCw,
  Download,
  Laptop,
  Cpu,
  Layers,
  MessageSquare,
  ExternalLink,
  Shield,
  ChevronRight,
  Sparkles,
  Info,
  Clock,
  X,
  Code,
  Sliders,
  Folder,
  FolderOpen,
  Calendar,
  Play,
  RotateCcw,
  PlusSquare,
  Filter
} from 'lucide-react';
import { ModelType, Message, Conversation, ConnectionConfig } from './types';
import { serverJsCode, packageJsonCode } from './data/bridgeCode';

// Local storage keys
const STORAGE_CONVS_KEY = 'antigravity_conversations';
const STORAGE_CONFIG_KEY = 'antigravity_config';

const INITIAL_SIMULATED_CONVS: Conversation[] = [
  {
    id: 'conv_1',
    title: 'Hệ thống tự động hóa nhà thông minh',
    model: 'pro',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    messages: [
      {
        id: 'msg_1_1',
        sender: 'user',
        content: 'Bật đèn phòng khách và hạ rèm cửa xuống, kiểm tra trạng thái năng lượng PC.',
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        status: 'received'
      },
      {
        id: 'msg_1_2',
        sender: 'agent',
        content: `[ANTIGRAVITY AGENT] Đã thực thi lệnh qua agentapi:
- Đèn phòng khách: ON (Đầu ra rơ-le GPIO pin 12)
- Rèm cuốn: DOWN (Mức 100%)
- Trạng thái năng lượng PC: Đang tiêu thụ 142W, CPU load 12%, nhiệt độ GPU ổn định ở 48°C.

Hệ thống đang hoạt động trong dải thông số tối ưu. Tôi có nên tối ưu hóa năng lượng màn hình phụ không?`,
        timestamp: new Date(Date.now() - 3600000 * 2 + 15000).toISOString(),
        status: 'received'
      }
    ]
  },
  {
    id: 'conv_2',
    title: 'Phân tích mã nguồn Antigravity Core',
    model: 'flash',
    createdAt: new Date(Date.now() - 7200000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 7200000 * 5).toISOString(),
    messages: [
      {
        id: 'msg_2_1',
        sender: 'user',
        content: 'Mô tả cấu trúc của file agentapi.bat và vị trí DB SQLite của Antigravity.',
        timestamp: new Date(Date.now() - 7200000 * 5).toISOString(),
        status: 'received'
      },
      {
        id: 'msg_2_2',
        sender: 'agent',
        content: `File \`agentapi.bat\` là cổng CLI nội bộ bọc quanh module IPC của Antigravity Desktop App. Nó truyền lệnh thô đến cổng IPC để kích hoạt Gemini Engine.

**Địa chỉ SQLite Databases:**
Cơ sở dữ liệu lưu tin nhắn nằm tại thư mục:
\`C:\\Users\\Admin\\.gemini\\antigravity\\conversations\\<conversation_id>.db\`

Mỗi cuộc hội thoại là một file SQLite độc lập. Tôi có thể phân tích cấu trúc cột của bảng \`messages\` cho bạn nếu cần thiết.`,
        timestamp: new Date(Date.now() - 7200000 * 5 + 8000).toISOString(),
        status: 'received'
      }
    ]
  },
  {
    id: 'fixing_typescript_imp_id',
    title: 'Fixing TypeScript Imports Error',
    model: 'pro',
    createdAt: new Date(Date.now() - 3600000 * 24 * 24).toISOString(), // 24 days ago
    updatedAt: new Date(Date.now() - 3600000 * 24 * 24).toISOString(),
    messages: [
      {
        id: 'msg_ts_1',
        sender: 'user',
        content: 'I get TypeScript error "Cannot find module or its corresponding type declarations" when building CJS bundles with tsx.',
        timestamp: new Date(Date.now() - 3600000 * 24 * 24).toISOString(),
        status: 'received'
      },
      {
        id: 'msg_ts_2',
        sender: 'agent',
        content: `To fix type resolution with CJS bundles, configure your compilerOptions in tsconfig.json:
- Set "moduleResolution": "bundler" or "node16"
- Ensure paths aliases map to src folder correctly.

Alternatively, since you use Node 22, type stripping is native, so you don't even need compilation step for developmental server!`,
        timestamp: new Date(Date.now() - 3600000 * 24 * 24 + 15200).toISOString(),
        status: 'received'
      }
    ]
  }
];

export interface ScheduledTask {
  id: string;
  name: string;
  prompt: string;
  cron: string;
  model: ModelType;
  status: 'active' | 'paused' | 'running' | 'completed' | 'failed';
  lastRun?: string;
  nextRun?: string;
}

export default function App() {
  // Navigation & state
  const [activeTab, setActiveTab] = useState<'chat' | 'history' | 'settings'>('chat');
  
  // Projects & Folders states
  const [projectFolders, setProjectFolders] = useState<string[]>(() => {
    const cached = localStorage.getItem('antigravity_projects');
    return cached ? JSON.parse(cached) : [
      'code',
      'thinker-workspace',
      'thinker-workspace 2',
      'website',
      'website 2',
      'website 3'
    ];
  });

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    'code': true,
    'website 3': true
  });

  const [conversationFolderMap, setConversationFolderMap] = useState<Record<string, string>>(() => {
    const cached = localStorage.getItem('antigravity_conv_folders');
    return cached ? JSON.parse(cached) : {
      'conv_1': 'code',
      'conv_2': 'thinker-workspace',
      'fixing_typescript_imp_id': 'website 3'
    };
  });

  const [activeProjectSubView, setActiveProjectSubView] = useState<'folders' | 'tasks'>('folders');
  const [showFolderCreateDialog, setShowFolderCreateDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Scheduled Tasks state
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(() => {
    const cached = localStorage.getItem('antigravity_scheduled_tasks');
    return cached ? JSON.parse(cached) : [
      {
        id: 'task_1',
        name: 'Cleanup SQLite Temp Logs',
        prompt: 'Prune temporal caches and shrink table indexing inside .db files.',
        cron: '0 0 * * * (Hàng ngày lúc 00:00)',
        model: 'flash_lite',
        status: 'active',
        lastRun: new Date(Date.now() - 3600000 * 4).toISOString()
      },
      {
        id: 'task_2',
        name: 'Auto Refactor Runtime Errors',
        prompt: 'Check the error logs from C:\\Users\\Admin\\.gemini\\antigravity\\logs and apply fixes.',
        cron: '0 * * * * (Hàng giờ)',
        model: 'pro',
        status: 'failed',
        lastRun: new Date(Date.now() - 180000 * 5).toISOString()
      },
      {
        id: 'task_3',
        name: 'Trigger Tailscale Health Sweep',
        prompt: 'Ping response times of remote standby companion instances to lower latency.',
        cron: '*/30 * * * * (Mỗi 30 phút)',
        model: 'flash',
        status: 'completed',
        lastRun: new Date(Date.now() - 600000).toISOString()
      }
    ];
  });

  const [showNewTaskDialog, setShowNewTaskDialog] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskPrompt, setNewTaskPrompt] = useState('');
  const [newTaskCron, setNewTaskCron] = useState('0 0 * * *');
  const [newTaskModel, setNewTaskModel] = useState<ModelType>('flash_lite');
  const [isSyncingTasks, setIsSyncingTasks] = useState(false);
  const [config, setConfig] = useState<ConnectionConfig>(() => {
    const savedConfig = localStorage.getItem('antigravity_config');
    const defaults = {
      mode: 'simulator' as const,
      bridgeUrl: 'http://192.168.1.100:3847',
      reconnectCount: 0,
      connectionType: 'local' as const,
      tunnelProvider: 'cloudflare' as const,
      ngrokToken: '',
      cfLocalPort: 3847,
      verbose: true,
      quotaLimits: { flash_lite: 100, flash: 50, pro: 15 },
      quotaUsed: { flash_lite: 0, flash: 0, pro: 0 },
      quotaAlertThreshold: 80,
      quotaAlertEnabled: true,
      refreshAlertEnabled: true,
      refreshAlertMinutes: 10,
      refreshSound: 'radar' as const,
      nextRefreshTime: {
        flash_lite: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        flash: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        pro: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }
    };
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        return { ...defaults, ...parsed };
      } catch (e) {
        return defaults;
      }
    }
    return defaults;
  });
  const [guideTab, setGuideTab] = useState<'local' | 'remote'>('local');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Connection diagnostics
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>('idle');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showNotification, setShowNotification] = useState<{message: string, type: 'info' | 'success' | 'error'} | null>(null);

  // Connection diagnostics test status
  const [diagStatus, setDiagStatus] = useState<'idle' | 'testing' | 'success' | 'err_mixed' | 'err_network'>('idle');
  const [diagErrorMsg, setDiagErrorMsg] = useState('');
  
  // Create conversation dialog State
  const [showNewModelSelector, setShowNewModelSelector] = useState(false);
  const [newModel, setNewModel] = useState<ModelType>('flash_lite');
  const [newPrompt, setNewPrompt] = useState('');

  // Copy click tracking
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Collapsible tracking for verbose intermediate thinking steps
  const [expandedThinkingMsgs, setExpandedThinkingMsgs] = useState<Record<string, boolean>>({});

  // Remote explanation toggle
  const [showRemoteExplanation, setShowRemoteExplanation] = useState(false);

  // Entrance Splash screen overlay state
  const [showEntrance, setShowEntrance] = useState(true);
  const [entranceVisible, setEntranceVisible] = useState(true);

  // References
  const messageEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<any>(null);

  // Web Audio Synth Synthesizer for system sounds (Works on iPhones & standalone grids)
  const playNotificationSound = (soundType: string) => {
    if (soundType === 'silent') return;
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      
      if (soundType === 'beep') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (soundType === 'radar') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(1400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } else if (soundType === 'zen') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        
        osc1.frequency.setValueAtTime(440, ctx.currentTime); // A4
        osc2.frequency.setValueAtTime(554.37, ctx.currentTime); // C#5
        
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
        
        osc1.start(); osc2.start();
        osc1.stop(ctx.currentTime + 1.2);
        osc2.stop(ctx.currentTime + 1.2);
      } else if (soundType === 'alert') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, ctx.currentTime);
        osc.frequency.setValueAtTime(780, ctx.currentTime + 0.12);
        
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        
        osc.start();
        osc.stop(ctx.currentTime + 0.28);
      }
    } catch (err) {
      console.warn("Audio Context sound error", err);
    }
  };

  const triggeredAlertsRef = useRef<Record<string, boolean>>({});

  // Background watchdog: monitors refresh times and alerts countdown parameters
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      let updated = false;

      setConfig(current => {
        const limits = current.quotaLimits || { flash_lite: 100, flash: 50, pro: 15 };
        const used = { flash_lite: 0, flash: 0, pro: 0, ...current.quotaUsed };
        const nextRefresh = { ...current.nextRefreshTime };
        const warnMins = current.refreshAlertMinutes || 10;
        const warnMs = warnMins * 60 * 1000;

        const models: ModelType[] = ['flash_lite', 'flash', 'pro'];
        models.forEach(m => {
          let resetStr = nextRefresh[m];
          if (!resetStr) {
            // Set first refresh in exactly 60 minutes
            resetStr = new Date(Date.now() + 60 * 60 * 1000).toISOString();
            nextRefresh[m] = resetStr;
            updated = true;
          }

          const resetTime = new Date(resetStr);
          const msLeft = resetTime.getTime() - now.getTime();

          // Action 1: Time is up -> Reset quota usage back to 0!
          if (msLeft <= 0) {
            used[m] = 0;
            const newResetStr = new Date(Date.now() + 60 * 60 * 1000).toISOString();
            nextRefresh[m] = newResetStr;
            updated = true;

            triggerNotification(`🎉 Hạn ngạch mô hình ${m.toUpperCase()} đã được nạp lại tự động (0% đã dùng).`, 'success');
            playNotificationSound(current.refreshSound || 'zen');
          } else {
            // Action 2: Trigger countdown notification (5/10/15/20 mins ahead)
            const alertKey = `${m}_${resetStr}_${warnMins}`;
            if (msLeft <= warnMs && msLeft > (warnMs - 12000) && !triggeredAlertsRef.current[alertKey]) {
              triggeredAlertsRef.current[alertKey] = true;
              if (current.refreshAlertEnabled) {
                triggerNotification(`⏰ Nhắc nhở: Hạn ngạch ${m.toUpperCase()} sẽ tự động làm mới trong ${warnMins} phút nữa.`, 'info');
                playNotificationSound(current.refreshSound || 'radar');
                
                // Native push notification fallback for Standalone PWA
                if ('Notification' in window && Notification.permission === 'granted') {
                  try {
                    new Notification(`Antigravity Quota Remind`, {
                      body: `Hạn ngạch của mô hình ${m.toUpperCase()} sẽ tự nạp lại sau ${warnMins} phút nữa.`,
                      silent: true
                    });
                  } catch (e) {
                    console.log("Failed to play push notification", e);
                  }
                }
              }
            }
          }
        });

        if (updated) {
          const next = { ...current, nextRefreshTime: nextRefresh, quotaUsed: used };
          localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(next));
          return next;
        }
        return current;
      });
    }, 10000); // Poll once every 10 seconds for mobile optimization

    return () => clearInterval(timer);
  }, []);

  // Initialize
  useEffect(() => {
    // Load conversations
    const savedConvs = localStorage.getItem(STORAGE_CONVS_KEY);
    if (savedConvs) {
      try {
        const parsed = JSON.parse(savedConvs);
        setConversations(parsed);
        if (parsed.length > 0) {
          setActiveConvId(parsed[0].id);
        }
      } catch (e) {
        setConversations(INITIAL_SIMULATED_CONVS);
        setActiveConvId('conv_1');
      }
    } else {
      setConversations(INITIAL_SIMULATED_CONVS);
      setActiveConvId('conv_1');
      localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(INITIAL_SIMULATED_CONVS));
    }

    // Set up notifications for initial state
    if (config.mode === 'simulator') {
      triggerNotification("💡 Đang chạy ở chế độ Simulator. Chuyển sang kết nối PC trong Tab Cài Đặt.", "info");
    } else {
      triggerNotification("⚙️ Tải thành công cấu hình: Đang kết nối trực tiếp đến PC của bạn...", "success");
    }
  }, []);

  // Entrance overlay fadeout timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setEntranceVisible(false);
      const destroyTimer = setTimeout(() => {
        setShowEntrance(false);
      }, 600);
      return () => clearTimeout(destroyTimer);
    }, 1800);
    return () => clearTimeout(timer);
  }, []);

  // Sync state changes with bridge WebSocket if mode is 'bridge'
  useEffect(() => {
    if (config.mode === 'bridge') {
      connectToBridgeWs();
    } else {
      disconnectBridgeWs();
      setWsStatus('idle');
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    }
    return () => {
      disconnectBridgeWs();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [config.mode, config.bridgeUrl, config.reconnectCount]);

  // Watch selected conversation changes over WebSocket
  useEffect(() => {
    if (config.mode === 'bridge' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN && activeConvId) {
      wsRef.current.send(JSON.stringify({
        type: 'WATCH',
        conversationId: activeConvId
      }));
    }
  }, [activeConvId, wsStatus]);

  // Scroll to bottom on updates
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeConvId, isSending]);

  // Notification helper
  const triggerNotification = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setShowNotification({ message, type });
    setTimeout(() => {
      setShowNotification(null);
    }, 4505);
  };

  // Permission registry for native Web Alerts on Standalone launch
  const requestNotificationPermission = () => {
    if ('Notification' in window) {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          triggerNotification("🔔 Đã bật thành công thẩm quyền đẩy thông báo PWA!", "success");
        } else {
          triggerNotification("⚠️ Thẩm quyền thông báo bị người dùng từ chối.", "info");
        }
      });
    } else {
      triggerNotification("⚠️ Thiết bị không hỗ trợ Web Notification API.", "error");
    }
  };

  // Dynamic diagnostic connection tester to bypass mixed content policies
  const testConnectionAndDiagnose = async () => {
    if (!config.bridgeUrl.trim()) {
      triggerNotification("⚠️ Hãy nhập địa chỉ URL của Bridge trước!", "error");
      return;
    }

    setDiagStatus('testing');
    setDiagErrorMsg('');
    triggerNotification("📡 Đang gửi tin thăm dò cổng kết nối...", "info");

    let targetUrl = config.bridgeUrl.trim();
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      // Force secure if looks like cloudflare or ngrok
      if (config.connectionType === 'remote' || targetUrl.includes('ngrok') || targetUrl.includes('cloudflare')) {
        targetUrl = `https://${targetUrl}`;
      } else {
        targetUrl = `http://${targetUrl}`;
      }
    }

    // Diagnostic Check 1: Mixed Content security block check
    const isPageSecure = window.location.protocol === 'https:';
    const isUrlInsecure = targetUrl.startsWith('http://') && !targetUrl.includes('localhost') && !targetUrl.includes('127.0.0.1');
    
    if (isPageSecure && isUrlInsecure) {
      setTimeout(() => {
        setDiagStatus('err_mixed');
        setDiagErrorMsg("Thiết bị PWA đang chạy trên HTTPS tuyển lựa bảo mật, nhưng địa chỉ Bridge lại là http:// không mã hóa. Các trình duyệt di động hiện đại (Safari/Chrome/iOS PWA Standalone) bắt buộc phải chặn điều này để tránh lộ lọt! Khắc phục: Hãy dùng Cloudflare Tunnel hoặc Ngrok để lấy liên kết HTTPS.");
        triggerNotification("⚠️ Bị chặn bởi chính sách Mixed Content!", "error");
      }, 700);
      return;
    }

    // Try a REST fetch with short timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6500);

    try {
      const pingUrl = `${targetUrl}/api/conversations`;
      const res = await fetch(pingUrl, { 
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        setDiagStatus('success');
        triggerNotification("🎉 Kết nối thông suốt! Bridge PC phản hồi ổn định.", "success");
      } else {
        throw new Error(`Cổng phản hồi HTTP ${res.status}`);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      setDiagStatus('err_network');
      
      let msg = err.message || '';
      if (msg.includes('aborted')) {
        msg = "Quy trình kết nối bị quá hạn (Timeout). Máy tính bàn từ xa đang bận hoặc tường lửa chưa mở cổng 3847.";
      } else if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
        msg = "Không thể tìm thấy máy chủ. Hãy chắc chắn đã chạy 'node server.js' trong thư mục bridge trên máy tính và mạng Internet vẫn thông suốt.";
      } else {
        msg = `Thất bại kết nối: ${msg || 'Không rõ nguyên nhân (Network Error)'}. Sửa lỗi: Cấp quyền CORS hoặc chạy lại server.js.`;
      }
      setDiagErrorMsg(msg);
      triggerNotification("🔴 Thử nghiệm kết nối thất bại!", "error");
    }
  };

  // Connect WebSocket to real desktop machine bridge
  const connectToBridgeWs = () => {
    disconnectBridgeWs();
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    
    // Auto translate scheme securely based on page context (HTTPS demands secure WS)
    let wsUrl = config.bridgeUrl.trim();
    const isPageSecure = window.location.protocol === 'https:';

    if (wsUrl.startsWith('https://')) {
      wsUrl = wsUrl.replace(/^https:\/\//, 'wss://');
    } else if (wsUrl.startsWith('http://')) {
      if (isPageSecure && (config.connectionType === 'remote' || wsUrl.includes('ngrok') || wsUrl.includes('cloudflare') || (!wsUrl.includes('localhost') && !wsUrl.includes('127.0.0.1')))) {
        wsUrl = wsUrl.replace(/^http:\/\//, 'wss://');
      } else {
        wsUrl = wsUrl.replace(/^http:\/\//, 'ws://');
      }
    } else if (wsUrl.startsWith('wss://')) {
      // already secure
    } else if (wsUrl.startsWith('ws://')) {
      if (isPageSecure && (config.connectionType === 'remote' || wsUrl.includes('ngrok') || wsUrl.includes('cloudflare') || (!wsUrl.includes('localhost') && !wsUrl.includes('127.0.0.1')))) {
        wsUrl = wsUrl.replace(/^ws:\/\//, 'wss://');
      }
    } else {
      if (isPageSecure || config.connectionType === 'remote' || wsUrl.includes('ngrok') || wsUrl.includes('cloudflare')) {
        if (wsUrl.includes('localhost') || wsUrl.includes('127.0.0.1')) {
          wsUrl = `ws://${wsUrl}`;
        } else {
          wsUrl = `wss://${wsUrl}`;
        }
      } else {
        wsUrl = `ws://${wsUrl}`;
      }
    }

    if (!wsUrl.endsWith('/ws')) {
      wsUrl = `${wsUrl}/ws`;
    }

    setWsStatus('connecting');
    console.log(`📡 Connecting to Desktop Bridge at: ${wsUrl}`);

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        triggerNotification("🔗 Đã kết nối thành công tới Antigravity Desktop PC!", "success");
        // Watch active conversation if selected
        if (activeConvId) {
          ws.send(JSON.stringify({ type: 'WATCH', conversationId: activeConvId }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'UPDATE' && payload.conversation) {
            const updatedConv: Conversation = { ...payload.conversation };
            
            // Generate thinking steps for bridge messages under verbose mode
            const isVerboseActive = localStorage.getItem(STORAGE_CONFIG_KEY)
              ? JSON.parse(localStorage.getItem(STORAGE_CONFIG_KEY) || '{}').verbose
              : config.verbose;

            if (isVerboseActive) {
              const timeStr = new Date().toLocaleTimeString();
              updatedConv.messages = updatedConv.messages.map(m => {
                if (m.sender === 'agent' && (!m.thinkingSteps || m.thinkingSteps.length === 0)) {
                  return {
                    ...m,
                    thinkingSteps: [
                      `[${timeStr}] [SOCKET_RECEIVE] Nhận gói tin WebSocket (JSON) qua cổng 3847`,
                      `[${timeStr}] [DB_SYNC] Đang quét truy cập SQLite DB: ${updatedConv.id}.db`,
                      `[${timeStr}] [IPC_STREAM] Tách bóc luồng CLI STDOUT thô từ Antigravity Core...`,
                      `[${timeStr}] [WEB_PWA_RENDER] Trình bày chuỗi giải mã văn bản lên thẻ hội thoại.`
                    ]
                  };
                }
                return m;
              });
            }
            
            setConversations(prev => {
              const idx = prev.findIndex(c => c.id === updatedConv.id);
              let nextList = [...prev];
              if (idx !== -1) {
                nextList[idx] = {
                  ...nextList[idx],
                  ...updatedConv,
                  title: updatedConv.title || nextList[idx].title,
                  model: updatedConv.model || nextList[idx].model
                };
              } else {
                nextList.unshift(updatedConv);
              }
              localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(nextList));
              return nextList;
            });

            if (updatedConv.id === activeConvId) {
              setIsSending(false);
            }
            triggerNotification(`📩 Cập nhật phản hồi từ PC cho: ${updatedConv.id.substring(0, 8)}...`, "info");
          }
        } catch (e) {
          console.error("Error processing websocket payload:", e);
        }
      };

      ws.onerror = (e) => {
        console.error("WS connection error:", e);
        setWsStatus('disconnected');
      };

      ws.onclose = () => {
        console.log("WebSocket connection closed. Retrying connection in 4s...");
        setWsStatus('disconnected');
        
        if (config.mode === 'bridge' && !reconnectTimerRef.current) {
          reconnectTimerRef.current = setTimeout(() => {
            reconnectTimerRef.current = null;
            console.log("🔄 Smart re-triggering connection to Antigravity PC...");
            setConfig(prev => ({ ...prev, reconnectCount: (prev.reconnectCount || 0) + 1 }));
          }, 4000);
        }
      };

    } catch (e: any) {
      setWsStatus('disconnected');
      console.error("WS instantiation exception:", e);
      if (e && (e.name === 'SecurityError' || String(e).includes('SecurityError') || String(e).includes('insecure'))) {
        triggerNotification("⚠️ Trình duyệt chặn kết nối WebSocket không bảo mật (ws://) khi chạy trên trang bảo mật HTTPS. Giải pháp: Hãy chuyển cấu hình Bridge sang Remote (ngrok/Cloudflare HTTPS)!", "error");
      } else {
        triggerNotification(`🔴 Lỗi kết nối WebSocket: ${e?.message || e}`, "error");
      }
    }
  };

  const disconnectBridgeWs = () => {
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  // Manual Trigger to refresh conversation list from Bridge Server
  const refreshConversationsFromBridge = async () => {
    if (config.mode === 'simulator') {
      setIsRefreshing(true);
      setTimeout(() => {
        setIsRefreshing(false);
        triggerNotification("🔄 Đã làm mới mô phỏng", "success");
      }, 600);
      return;
    }

    setIsRefreshing(true);
    try {
      const res = await fetch(`${config.bridgeUrl}/api/conversations`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setConversations(prev => {
            const merged = [...prev];
            data.forEach((serverConv: any) => {
              const idx = merged.findIndex(c => c.id === serverConv.id);
              if (idx !== -1) {
                merged[idx] = { ...merged[idx], ...serverConv };
              } else {
                merged.unshift({
                  id: serverConv.id,
                  title: serverConv.title || `Hội thoại ${serverConv.id.substring(0, 6)}`,
                  model: serverConv.model || 'flash_lite',
                  createdAt: serverConv.createdAt || new Date().toISOString(),
                  updatedAt: serverConv.updatedAt || new Date().toISOString(),
                  messages: serverConv.messages || []
                });
              }
            });
            localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(merged));
            return merged;
          });
          triggerNotification("🔄 Đồng bộ thành công danh sách từ Antigravity PC!", "success");
        }
      } else {
        throw new Error("Không phản hồi API");
      }
    } catch (err: any) {
      triggerNotification(`🔴 Lỗi kết nối tới Bridge Server. Hãy chạy 'node server.js' trên PC.`, "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Handle saving connection configs
  const updateConfig = (newCfg: Partial<ConnectionConfig>) => {
    const updated = { ...config, ...newCfg };
    setConfig(updated);
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(updated));
    triggerNotification(`⚙️ Đã lưu cấu hình: Chế độ ${updated.mode === 'simulator' ? "Simulator" : "Kết nối PC"}`, "success");
  };

  // Copy text helper
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    triggerNotification("📋 Đã sao chép vào bộ nhớ tạm!", "success");
    setTimeout(() => setCopiedSection(null), 2500);
  };

  // Reset local state back to default
  const resetConversations = () => {
    if (confirm("Bạn có chắc chắn muốn khôi phục dữ liệu về trạng thái mặc định không? Các đoạn hội thoại mô phỏng sẽ được làm mới.")) {
      setConversations(INITIAL_SIMULATED_CONVS);
      setActiveConvId('conv_1');
      localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(INITIAL_SIMULATED_CONVS));
      triggerNotification("🧹 Đã làm mới toàn bộ bộ nhớ cục bộ.", "info");
    }
  };

  // Delete specific conversation
  const deleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const filtered = conversations.filter(c => c.id !== id);
    setConversations(filtered);
    localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(filtered));
    if (activeConvId === id) {
      setActiveConvId(filtered.length > 0 ? filtered[0].id : null);
    }
    triggerNotification("🗑️ Đã xóa hội thoại khỏi màn hình iPhone.", "info");
  };

  // 1. Undo to message index (slice conversation history)
  const handleUndoToMessage = (messageIndex: number) => {
    if (!activeConvId) return;
    
    const targetIdx = conversations.findIndex(c => c.id === activeConvId);
    if (targetIdx === -1) return;
    
    const conv = conversations[targetIdx];
    if (messageIndex >= conv.messages.length) return;
    
    const originalLength = conv.messages.length;
    const slicedMessages = conv.messages.slice(0, messageIndex + 1);
    
    const updatedConv = {
      ...conv,
      messages: slicedMessages,
      updatedAt: new Date().toISOString()
    };
    
    const updatedConvs = [...conversations];
    updatedConvs[targetIdx] = updatedConv;
    setConversations(updatedConvs);
    localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(updatedConvs));
    
    triggerNotification(`⏪ Đã hoàn tác hội thoại về thời điểm tin số ${messageIndex + 1}. Xóa ${originalLength - slicedMessages.length} tin sau đó.`, "info");
    playNotificationSound(config.refreshSound || 'zen');

    // If connected over WebSocket, broadcast the UNDO event to PC
    if (config.mode === 'bridge') {
      try {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: 'UNDO_TO',
            conversationId: activeConvId,
            messageId: conv.messages[messageIndex].id,
            messageIndex: messageIndex
          }));
        }
      } catch (e) {
        console.error("Failed to notify undo to bridge:", e);
      }
    }
  };

  // 2. Synchronize Scheduled Tasks with Desktop Companion PC
  const handleSyncTasksWithBridge = async () => {
    if (config.mode !== 'bridge') {
      triggerNotification("💡 Đang ở chế độ Simulator. Tác vụ đã được lưu cục bộ trong iPhone.", "info");
      return;
    }
    
    setIsSyncingTasks(true);
    try {
      const response = await fetch(`${config.bridgeUrl}/api/tasks`);
      if (response.ok) {
        const remoteTasks = await response.json();
        setScheduledTasks(remoteTasks);
        localStorage.setItem('antigravity_scheduled_tasks', JSON.stringify(remoteTasks));
        triggerNotification("🔄 Đồng bộ thành công danh sách Scheduled Tasks từ PC!", "success");
      } else {
        throw new Error("HTTP Status " + response.status);
      }
    } catch (e) {
      console.warn("Could not fetch tasks from bridge. Falling back to local offline tasks:", e);
      triggerNotification("⚠️ Không thể kết nối API Task trên PC. Đang chạy chế độ Đồng bộ Cục bộ.", "error");
    } finally {
      setIsSyncingTasks(false);
    }
  };

  // 3. Create a new Scheduled Task (Local + Optional Bridge Sync)
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskName.trim() || !newTaskPrompt.trim()) {
      alert("Vui lòng nhập tên tác vụ và lời nhắc!");
      return;
    }

    const tId = 'task_' + Math.random().toString(36).substring(2, 9);
    const taskObj: ScheduledTask = {
      id: tId,
      name: newTaskName.trim(),
      prompt: newTaskPrompt.trim(),
      cron: newTaskCron.trim() + " (Đăng ký từ iPhone)",
      model: newTaskModel,
      status: 'active'
    };

    const nextTasks = [...scheduledTasks, taskObj];
    setScheduledTasks(nextTasks);
    localStorage.setItem('antigravity_scheduled_tasks', JSON.stringify(nextTasks));

    // Try posting to bridge
    if (config.mode === 'bridge') {
      try {
        await fetch(`${config.bridgeUrl}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskObj)
        });
        triggerNotification(`⏰ Đã tạo tác vụ "${newTaskName}" & đồng bộ lên PC!`, "success");
      } catch (err) {
        triggerNotification(`⏰ Đã tạo tác vụ cục bộ (Chờ đồng bộ PC).`, "info");
      }
    } else {
      triggerNotification(`⏰ Đã tạo tác vụ lập lịch cục bộ thành công!`, "success");
    }

    // Reset fields
    setNewTaskName('');
    setNewTaskPrompt('');
    setNewTaskCron('0 0 * * *');
    setNewTaskModel('flash_lite');
    setShowNewTaskDialog(false);
  };

  // 4. Manually Trigger Execution of Scheduled Task
  const handleTriggerTask = async (tId: string) => {
    // Find task
    const nextTasks = scheduledTasks.map(t => {
      if (t.id === tId) {
        return { ...t, status: 'running' as const, lastRun: new Date().toISOString() };
      }
      return t;
    });
    setScheduledTasks(nextTasks);
    localStorage.setItem('antigravity_scheduled_tasks', JSON.stringify(nextTasks));

    triggerNotification("⚡ Đang kích hoạt tiến trình lập lịch...", "info");

    if (config.mode === 'bridge') {
      try {
        const res = await fetch(`${config.bridgeUrl}/api/tasks/${tId}/trigger`, { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          // Update status based on bridge response
          setScheduledTasks(prev => prev.map(t => t.id === tId ? { ...t, status: 'completed' } : t));
          triggerNotification("✅ Tác vụ PC thực thi thành công qua AgentAPI CLI!", "success");
        } else {
          throw new Error();
        }
      } catch (err) {
        setScheduledTasks(prev => prev.map(t => t.id === tId ? { ...t, status: 'failed' } : t));
        triggerNotification("❌ PC thực thi tác vụ thất bại.", "error");
      }
    } else {
      // Simulator mode: trigger cute fake execution countdown
      setTimeout(() => {
        setScheduledTasks(prev => prev.map(t => {
          if (t.id === tId) {
            // Append success log in dynamic simulated chat if selected
            if (activeConvId) {
              setConversations(convs => convs.map(c => {
                if (c.id === activeConvId) {
                  return {
                    ...c,
                    messages: [
                      ...c.messages,
                      {
                        id: 'msg_sched_' + Date.now(),
                        sender: 'agent',
                        content: `⏰ [CRON TASK EXECUTED] "${t.name}"
Tiến trình lập lịch khởi chạy hoàn tất:
- Prompt: "${t.prompt}"
- Engine: ${t.model.toUpperCase()}
- Kết quả: SUCCESS (Mã trạng thái 0). Hệ thống PC an toàn!`,
                        timestamp: new Date().toISOString()
                      }
                    ]
                  };
                }
                return c;
              }));
            }
            return { ...t, status: 'completed' as const };
          }
          return t;
        }));
        triggerNotification("✅ Thực thi tác vụ Offline thành công! Xem nhật ký ở mục Hội Thoại.", "success");
        playNotificationSound(config.refreshSound || 'zen');
      }, 2500);
    }
  };

  // 5. Delete Scheduled Task
  const handleRemoveTask = async (tId: string) => {
    const nextTasks = scheduledTasks.filter(t => t.id !== tId);
    setScheduledTasks(nextTasks);
    localStorage.setItem('antigravity_scheduled_tasks', JSON.stringify(nextTasks));

    if (config.mode === 'bridge') {
      try {
        await fetch(`${config.bridgeUrl}/api/tasks/${tId}`, { method: 'DELETE' });
      } catch (e) {}
    }
    triggerNotification("🗑️ Đã gỡ bỏ tác vụ lập lịch.", "info");
  };

  // 6. Pause/Play task trigger status
  const handleToggleTaskStatus = (tId: string) => {
    const nextTasks = scheduledTasks.map(t => {
      if (t.id === tId) {
        const nextStatus = t.status === 'paused' ? 'active' : 'paused';
        return { ...t, status: nextStatus as any };
      }
      return t;
    });
    setScheduledTasks(nextTasks);
    localStorage.setItem('antigravity_scheduled_tasks', JSON.stringify(nextTasks));
    triggerNotification("📁 Đã cập nhật trạng thái hoạt động tác vụ.", "info");
  };

  // 7. Create directory folder tag
  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    const folderDec = newFolderName.trim().toLowerCase();
    if (projectFolders.includes(folderDec)) {
      alert("Thư mục đã tồn tại!");
      return;
    }

    const nextFolders = [...projectFolders, folderDec];
    setProjectFolders(nextFolders);
    localStorage.setItem('antigravity_projects', JSON.stringify(nextFolders));
    
    setExpandedFolders(prev => ({ ...prev, [folderDec]: true }));
    setNewFolderName('');
    setShowFolderCreateDialog(false);
    triggerNotification(`📁 Đã tạo thêm thư mục dự án "${folderDec}".`, "success");
  };

  // 8. Move conversation to project folder tag
  const handleAssignConvToFolder = (cId: string, folder: string) => {
    const nextMap = { ...conversationFolderMap, [cId]: folder };
    setConversationFolderMap(nextMap);
    localStorage.setItem('antigravity_conv_folders', JSON.stringify(nextMap));
    triggerNotification(`📁 Đã đưa cuộc hội thoại vào thư mục [${folder}].`, "info");
  };

  // Trigger sync on startup if in bridge
  useEffect(() => {
    if (config.mode === 'bridge') {
      handleSyncTasksWithBridge();
    }
  }, [config.mode, config.bridgeUrl]);

  // CREATE NEW CONVERSATION (MOCK OR REAL)
  const handleCreateConversation = async () => {
    if (!newPrompt.trim()) {
      alert("Vui lòng nhập lời nhắc khởi tạo!");
      return;
    }

    // Quota limits checking before launching thread
    const curUsed = config.quotaUsed?.[newModel] || 0;
    const curLimit = config.quotaLimits?.[newModel] || (newModel === 'pro' ? 15 : newModel === 'flash' ? 50 : 100);
    if (curUsed >= curLimit) {
      alert(`⚠️ Không thể khởi tạo luồng: Mô hình ${newModel.toUpperCase()} đã vượt quá giới hạn ngày (${curUsed}/${curLimit} câu). Hãy làm mới hoặc nới hạn ngạch trong Tab Cài Đặt!`);
      return;
    }

    const tempId = `conv_${Date.now()}`;
    const draftPrompt = newPrompt.trim();
    
    setShowNewModelSelector(false);
    setNewPrompt('');
    setIsSending(true);

    // Increment quota used count
    const nextUsed = {
      flash_lite: config.quotaUsed?.flash_lite || 0,
      flash: config.quotaUsed?.flash || 0,
      pro: config.quotaUsed?.pro || 0,
      ...config.quotaUsed
    };
    nextUsed[newModel] = (nextUsed[newModel] || 0) + 1;
    
    const threshold = config.quotaAlertThreshold || 80;
    const thresholdVal = (curLimit * threshold) / 100;
    const prevUsed = config.quotaUsed?.[newModel] || 0;

    const nextConfig = {
      ...config,
      quotaUsed: nextUsed
    };
    setConfig(nextConfig);
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nextConfig));

    if (config.quotaAlertEnabled && prevUsed < thresholdVal && nextUsed[newModel] >= thresholdVal) {
      triggerNotification(`⚠️ Cảnh báo: Mô hình ${newModel.toUpperCase()} đã sử dụng trên ${threshold}% hạn ngạch (${nextUsed[newModel]}/${curLimit})!`, 'error');
      playNotificationSound(config.refreshSound || 'radar');
    }

    if (config.mode === 'simulator') {
      const newConv: Conversation = {
        id: tempId,
        title: draftPrompt.length > 30 ? draftPrompt.substring(0, 30) + '...' : draftPrompt,
        model: newModel,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [
          {
            id: `msg_${Date.now()}_u`,
            sender: 'user',
            content: draftPrompt,
            timestamp: new Date().toISOString(),
            status: 'received'
          }
        ]
      };

      const updatedList = [newConv, ...conversations];
      setConversations(updatedList);
      setActiveConvId(tempId);
      localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(updatedList));

      setTimeout(() => {
        const simReplies = [
          `[ANTIGRAVITY SIMULATOR] Đã kích hoạt session với model: **${newModel.toUpperCase()}**.
Lời nhắc của bạn: "${draftPrompt}"

Hệ thống đã nạp luồng huấn luyện tạm thời, sẵn sàng liên kết qua các thiết bị ngoại vi iOS. Cổng phản hồi 3847 đang lắng nghe. Tôi có thể thực thi các lệnh hệ thống local, quét thư mục hoặc phân tích mã của bạn. Hãy gửi lệnh tiếp theo.`,
          `[MÔ PHỎNG ANTIGRAVITY] Xin chào, tôi đang hoạt động trong chế độ luồng cao tốc (Model: ${newModel}). \nThao tác khởi tạo hoàn tất. Bạn có muốn cấu hình kết nối trực tiếp đến card đồ họa rời GTX/RTX trên máy tính của bạn không?`
        ];

        const finalReply = simReplies[Math.floor(Math.random() * simReplies.length)];

        // Generate thinking steps if verbose is active
        const thinkingSteps = config.verbose ? [
          `[${new Date().toLocaleTimeString()}] [CONVERSATION_BOOT] Khởi tạo luồng thảo luận mới: ${tempId}`,
          `[${new Date().toLocaleTimeString()}] [CLI_INVOKE] Kích hoạt cmd: agentapi new-conversation --model=${newModel}`,
          `[${new Date().toLocaleTimeString()}] [SQLITE_CONN] Khởi tạo tệp tin SQLite: conversations/${tempId}.db`,
          `[${new Date().toLocaleTimeString()}] [IPC_SYNC] Đồng bộ hóa metadata với Antigravity Engine Core CLI...`,
          `[${new Date().toLocaleTimeString()}] [SUCCESS] Tạo thành công thread, nhận diện phản hồi thô trong 1200ms.`
        ] : undefined;

        setConversations(prev => {
          const target = prev.find(c => c.id === tempId);
          if (target) {
            target.messages.push({
              id: `msg_${Date.now()}_a`,
              sender: 'agent',
              content: finalReply,
              timestamp: new Date().toISOString(),
              status: 'received',
              thinkingSteps: thinkingSteps
            });
            target.updatedAt = new Date().toISOString();
          }
          localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(prev));
          return [...prev];
        });
        setIsSending(false);
      }, 2000);

    } else {
      try {
        const response = await fetch(`${config.bridgeUrl}/api/conversations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: newModel,
            prompt: draftPrompt
          })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Yêu cầu rạp nối CLI thất bại");
        }

        const serverConv = await response.json();
        
        // Generate thinking steps if verbose is active
        if (config.verbose) {
          serverConv.messages = serverConv.messages.map((m: any) => {
            if (m.sender === 'agent' && !m.thinkingSteps) {
              return {
                ...m,
                thinkingSteps: [
                  `[${new Date().toLocaleTimeString()}] [BRIDGE REST] Gửi yêu cầu POST tạo session mới tại /api/conversations`,
                  `[${new Date().toLocaleTimeString()}] [PROCESS_SPAWN] Bridge kích hoạt: agentapi new-conversation --model=${newModel}`,
                  `[${new Date().toLocaleTimeString()}] [SQLITE] SQLite DB ghi nhận bảng tin nhắn mới cho uuid ${serverConv.id}`,
                  `[${new Date().toLocaleTimeString()}] [POLLING] Kích hoạt Polling Engine chu kỳ 1.5 giây để cập nhật phản hồi.`
                ]
              };
            }
            return m;
          });
        }

        setConversations(prev => {
          const next = [serverConv, ...prev];
          localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(next));
          return next;
        });
        setActiveConvId(serverConv.id);
        triggerNotification(`✅ Đã tạo hội thoại thực tế ID: ${serverConv.id.substring(0,8)}`, "success");
      } catch (err: any) {
        console.error(err);
        triggerNotification(`🔴 Lỗi tạo hội thoại: ${err.message}. Kiểm tra Bridge Server đang chạy chưa.`, "error");
        setIsSending(false);
      }
    }
  };

  // SEND MESSAGE TO CONVERSATION
  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !activeConvId) return;

    const currentConv = conversations.find(c => c.id === activeConvId);
    if (!currentConv) return;

    // Quota limits check before sending
    const model = currentConv.model;
    const curUsed = config.quotaUsed?.[model] || 0;
    const curLimit = config.quotaLimits?.[model] || (model === 'pro' ? 15 : model === 'flash' ? 50 : 100);
    if (curUsed >= curLimit) {
      triggerNotification(`⚠️ Bị chặn: Bạn đã hết hạn ngạch ngày của ${model.toUpperCase()} (${curUsed}/${curLimit} câu).`, 'error');
      playNotificationSound(config.refreshSound || 'alert');
      return;
    }

    const textToSend = inputMessage.trim();
    setInputMessage('');
    setIsSending(true);

    // Apply & Increment quota counter
    const nextUsed = {
      flash_lite: config.quotaUsed?.flash_lite || 0,
      flash: config.quotaUsed?.flash || 0,
      pro: config.quotaUsed?.pro || 0,
      ...config.quotaUsed
    };
    nextUsed[model] = (nextUsed[model] || 0) + 1;
    
    const threshold = config.quotaAlertThreshold || 80;
    const thresholdVal = (curLimit * threshold) / 100;
    const prevUsed = config.quotaUsed?.[model] || 0;

    const nextConfig = {
      ...config,
      quotaUsed: nextUsed
    };
    setConfig(nextConfig);
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nextConfig));

    if (config.quotaAlertEnabled && prevUsed < thresholdVal && nextUsed[model] >= thresholdVal) {
      triggerNotification(`⚠️ Cảnh báo: Mô hình ${model.toUpperCase()} đã sử dụng trên ${threshold}% hạn ngạch (${nextUsed[model]}/${curLimit})!`, 'error');
      playNotificationSound(config.refreshSound || 'radar');
    }

    const userMsg: Message = {
      id: `msg_user_${Date.now()}`,
      sender: 'user',
      content: textToSend,
      timestamp: new Date().toISOString(),
      status: 'sending'
    };

    const updatedConvs = conversations.map(c => {
      if (c.id === activeConvId) {
        return {
          ...c,
          messages: [...c.messages, userMsg],
          updatedAt: new Date().toISOString()
        };
      }
      return c;
    });

    setConversations(updatedConvs);
    localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(updatedConvs));

    if (config.mode === 'simulator') {
      setTimeout(() => {
        let simulatedReply = "";
        const lowerMsg = textToSend.toLowerCase();

        if (lowerMsg.includes('chào') || lowerMsg.includes('hello')) {
          simulatedReply = `[SIMULATOR] Xin chào người dùng iPhone! Tôi là trợ lý trí tuệ nhân tạo tích hợp Antigravity. Thiết bị của bạn hiện đang gửi tín hiệu truyền dẫn sạch qua giao thức WiFi nội bộ. Bạn có muốn tôi thực thi tập lệnh tự động hóa nào trên PC của bạn không?`;
        } else if (lowerMsg.includes('bảo mật') || lowerMsg.includes('database') || lowerMsg.includes('sqlite')) {
          simulatedReply = `[SIMULATOR] Trong môi trường sản xuất thực tế, mỗi thread lưu trong 1 sqlite database \`${activeConvId}.db\`.
Hệ thống di động gửi yêu cầu qua REST/WebSocket, Bridge nhận diện, bọc bảo vệ luồng rồi cập nhật trực tiếp SQLite. Không qua cloud trung gian, bảo mật 100%.`;
        } else if (lowerMsg.includes('thời tiết') || lowerMsg.includes('weather')) {
          simulatedReply = `[SIMULATOR: LỆNH THỰC THI] Đã quét dữ liệu thời tiết hệ thống qua cảm biến:
- Nhiệt độ ngoài trời: 31°C (Mây rải rác)
- Độ ẩm không khí: 74%
- Sức gió: 12 km/h
Dữ liệu cập nhật từ API trung tâm Antigravity Weather Service.`;
        } else if (lowerMsg.includes('camera') || lowerMsg.includes('quét')) {
          simulatedReply = `[SIMULATOR: CAMERA] Đã sẵn sàng kích hoạt ống kính camera iPhone (băng thông 1080p). Hãy nhấn mở ứng dụng PWA độc lập trên màn hình Safari của bạn để cấp đầy đủ thẩm quyền Frame Permissions "camera" trong cấu hình.`;
        } else {
          simulatedReply = `[SIMULATOR AGENT COMPANION] Đã nhận chỉ thị: "${textToSend}".
Do đang chạy trong môi trường Simulate Labs (Phòng thí nghiệm trình duyệt), tôi sẽ phản hồi giả lập dưới danh nghĩa Antigravity trên PC của bạn:

- Kênh đầu ra: CLI Stdout
- Model được cấu hình: ${currentConv.model.toUpperCase()}
- Thời gian trễ đáp ứng: 1.2 giây
- Thư mục làm việc: \`C:\\Users\\Admin\\.gemini\\antigravity\\scratch\\antigravity-iphone\`

Để kích hoạt thực tế, vui lòng chuyển cổng sang **Bridge Mode** trong Tab Cài Đặt và khởi động file server trên máy tính!`;
        }

        // Generate detailed thinking steps based on keyword triggers
        const timeStr = new Date().toLocaleTimeString();
        let thinkingSteps: string[] | undefined = undefined;
        if (config.verbose) {
          if (lowerMsg.includes('thời tiết') || lowerMsg.includes('weather')) {
            thinkingSteps = [
              `[${timeStr}] [INTERCEPT] Phát hiện lệnh truy vấn thời tiết hệ thống từ iOS`,
              `[${timeStr}] [CLI_INVOKE] Kích hoạt: agentapi run-command "query-weather" --format=json`,
              `[${timeStr}] [SENSOR_READ] Nhận tín hiệu cổng COM Arduino/Cảm biến trên PC...`,
              `[${timeStr}] [DB_WRITE] SQLite ghi log cuộc gọi hội thoại: conversations/${activeConvId}.db`
            ];
          } else if (lowerMsg.includes('camera') || lowerMsg.includes('quét')) {
            thinkingSteps = [
              `[${timeStr}] [PERMS_CHECK] Xác minh Frame Permissions "camera" trong metadata.json... OK`,
              `[${timeStr}] [WEB_RTC] Khởi chạy cổng truyền tải luồng media Safari iPhone`,
              `[${timeStr}] [IPC_BIND] Map tín hiệu CLI: --stream-input=camera_v1`
            ];
          } else {
            thinkingSteps = [
              `[${timeStr}] [CMD_SEND] Chuyển tiếp tin nhắn: agentapi send-message --thread=${activeConvId} "${textToSend.substring(0, 15)}..."`,
              `[${timeStr}] [GEMINI_CORE] Gửi ngữ cảnh hội thoại đến Model ${model.toUpperCase()}`,
              `[${timeStr}] [STDOUT_READ] Nhận phân mảnh trả về từ Antigravity CLI`,
              `[${timeStr}] [SQLITE_COMMIT] Đồng bộ hóa bản ghi SQLite thành công.`
            ];
          }
        }

        setConversations(prev => {
          return prev.map(c => {
            if (c.id === activeConvId) {
              const msgsWithAgent = c.messages.map(m => m.id === userMsg.id ? { ...m, status: 'received' as const } : m);
              return {
                ...c,
                messages: [
                  ...msgsWithAgent,
                  {
                    id: `msg_agent_${Date.now()}`,
                    sender: 'agent',
                    content: simulatedReply,
                    timestamp: new Date().toISOString(),
                    status: 'received',
                    thinkingSteps: thinkingSteps
                  }
                ],
                updatedAt: new Date().toISOString()
              };
            }
            return c;
          });
        });
        setIsSending(false);
      }, 1500);

    } else {
      try {
        const response = await fetch(`${config.bridgeUrl}/api/conversations/${activeConvId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: textToSend })
        });

        if (!response.ok) {
          throw new Error("Lỗi gửi tin nhắn đến bridge.");
        }

        setConversations(prev => {
          return prev.map(c => {
            if (c.id === activeConvId) {
              return {
                ...c,
                messages: c.messages.map(m => m.id === userMsg.id ? { ...m, status: 'sent' as const } : m)
              };
            }
            return c;
          });
        });
      } catch (err: any) {
        console.error(err);
        triggerNotification(`🔴 Lỗi gửi tin đến Bridge PC: ${err.message}.`, "error");
        setIsSending(false);
      }
    }
  };

  const selectedConv = conversations.find(c => c.id === activeConvId);

  const handleUseRecommendation = (text: string) => {
    setInputMessage(text);
  };

  return (
    <div className="w-full h-screen bg-[#FAF9F7] relative text-[#1C1C1A] font-sans overflow-hidden flex items-center justify-center">
      {/* Decorative Scandinavian Aurora Background Elements */}
      <div className="aurora-bg-1 top-[-100px] left-[-100px] hidden sm:block" />
      <div className="aurora-bg-2 bottom-[-100px] right-[-100px] hidden sm:block" />

      {/* Floating Scandi Toast Toast Notification */}
      {showNotification && (
        <div className="fixed top-6 right-6 z-50 max-w-sm p-4 bg-white border border-[#E5E0D8] text-sm scandi-elevation transition-all flex items-start gap-3 backdrop-blur-md animate-fade-in">
          <div className="mt-1 shrink-0">
            {showNotification.type === 'success' && <div className="w-2.5 h-2.5 bg-[#525E54]" />}
            {showNotification.type === 'error' && <div className="w-2.5 h-2.5 bg-[#C87A53]" />}
            {showNotification.type === 'info' && <div className="w-2.5 h-2.5 bg-[#A39E93]" />}
          </div>
          <div className="flex-1 text-[#1C1C1A] leading-relaxed">
            <span className="font-medium text-xs tracking-wide uppercase block text-[#525E54] mb-0.5">Thông báo hệ thống</span>
            <span className="text-[11px] text-[#4A4A46] font-sans">{showNotification.message}</span>
          </div>
        </div>
      )}

      {/* THE EMBEDDED PHONE SIMULATOR SHELL */}
      <div className="w-full h-screen sm:h-[780px] sm:max-w-[395px] bg-white sm:border-[10px] sm:border-[#DCD9D0] sm:scandi-emulator-shadow relative flex flex-col overflow-hidden z-10">
          
          {/* IPHONE NOTCH & STATUS BAR SIMULATION */}
          <div className="h-10 bg-[#FAF9F6] px-5 pt-3.5 flex justify-between items-center text-[10px] font-mono select-none z-30 border-b border-[#EBEAE5] hidden sm:flex">
            <div className="flex items-center gap-1.5 font-bold text-[#1C1C1A]">
              <span>9:41</span>
              <span className="text-[8px] px-1 py-[0.5px] bg-[#525E54]/10 text-[#525E54] font-semibold border border-[#525E54]/20">PWA</span>
            </div>
            
            {/* Elegant Sharp Camera Bar Representation instead of standard curve */}
            <div className="h-3 w-20 bg-white border border-[#E5E0D8] flex items-center justify-center gap-1.5">
              <div className="w-1 h-1 bg-[#DCD9D0] rounded-full" />
              <div className="w-3.5 h-0.5 bg-[#E5E0D8]" />
              <div className="w-1 h-1 bg-[#DCD9D0] rounded-full" />
            </div>

            <div className="flex items-center gap-2">
              {config.mode === 'simulator' ? (
                <span className="text-[#525E54] flex items-center gap-1 text-[9px] font-mono">
                  <Wifi size={10} /> SIM
                </span>
              ) : wsStatus === 'connected' ? (
                <span className="text-[#525E54] flex items-center gap-1 text-[9px] font-mono font-medium">
                  <Wifi size={10} className="text-[#525E54] animate-pulse" /> LIVE
                </span>
              ) : wsStatus === 'connecting' ? (
                <span className="text-[#C87A53] flex items-center gap-1 text-[9px] font-mono">
                  <RefreshCw size={9} className="animate-spin" /> WAIT
                </span>
              ) : (
                <span className="text-[#C87A53] flex items-center gap-1 text-[9px] font-mono">
                  <WifiOff size={10} /> LINK OFF
                </span>
              )}
              <span className="text-[#8C8A84] text-[90%] font-mono">88%</span>
            </div>
          </div>

          {/* IPHONE BRAND TOP HEADER BAR */}
          <div className="px-4 py-3 bg-white border-b border-[#EBEAE5] flex justify-between items-center z-20">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-[#525E54]" />
              <span className="font-display italic text-xs tracking-wider text-[#1C1C1A] font-semibold">Antigravity</span>
            </div>
            <div className="text-[9px] font-mono text-[#8C8A84] tracking-widest uppercase">
              <span>Companion</span>
            </div>
          </div>

          {/* MAIN IPHONE VIEW CARDPORT */}
          <div className="flex-1 overflow-hidden relative flex flex-col bg-[#FAF9F7]">
            
            {/* TAB 1: ACTIVE CHAT SCREEN */}
            {activeTab === 'chat' && (
              <div className="flex-1 flex flex-col overflow-hidden h-full animate-fade-in">
                
                {/* Active Conversation Details */}
                {selectedConv ? (
                  <div className="px-4 py-2 bg-white border-b border-[#EBEAE5] flex justify-between items-center shrink-0">
                    <div className="min-w-0 pr-2">
                      <h4 className="text-xs font-display font-medium text-[#1C1C1A] italic truncate">
                        {selectedConv.title}
                      </h4>
                      <p className="text-[9px] font-mono text-[#8C8A84] mt-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 bg-[#525E54]" />
                        Model: <span className="text-[#1C1C1A] font-bold">{selectedConv.model.toUpperCase()}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => setShowNewModelSelector(true)}
                      className="px-2 py-1 text-[9px] font-mono bg-white border border-[#E5E0D8] text-[#525E54] hover:bg-[#525E54] hover:text-white transition-all shrink-0"
                    >
                      <Plus size={10} className="inline mr-1" /> MỚI
                    </button>
                  </div>
                ) : (
                  <div className="px-4 py-3.5 bg-[#FAF9F7] border-b border-[#EBEAE5] text-center shrink-0">
                    <p className="text-xs text-[#8C8A84] font-mono">Chưa có luồng hội thoại hoạt động</p>
                    <button
                      onClick={() => setShowNewModelSelector(true)}
                      className="mt-2 w-full py-1.5 bg-[#525E54] text-white font-mono font-bold text-[9px] tracking-widest"
                    >
                      + KHỞI TẠO HOÁ HỘI THOẠI
                    </button>
                  </div>
                )}

                {/* Chat Feed Scroll Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#FAF9F7]">
                  {selectedConv && selectedConv.messages.length > 0 ? (
                    selectedConv.messages.map((msg, index) => {
                      const isUser = msg.sender === 'user';
                      return (
                        <div
                          key={msg.id || index}
                          className={`flex flex-col max-w-[85%] ${isUser ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                        >
                          {/* Sender Meta Tag */}
                          <div className="text-[8px] font-mono text-[#8C8A84] mb-1 flex items-center gap-1">
                            <span className="uppercase tracking-wider">{isUser ? 'Client Device' : 'Antigravity Core'}</span>
                            <span>•</span>
                            <span>
                              {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Vừa xong'}
                            </span>
                          </div>

                          {/* Thinking Steps Accordion (Exclusive to agent responses when steps are recorded) */}
                          {!isUser && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                            <div className="w-full mb-1.5 transition-all text-left">
                              <div
                                onClick={() => {
                                  setExpandedThinkingMsgs(prev => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id]
                                  }));
                                }}
                                className="flex items-center justify-between px-2.5 py-1 bg-[#FAF9F6] border border-[#E5E0D8] text-[8px] font-mono text-[#525E54] font-bold cursor-pointer hover:bg-[#FAF9F6]/80 select-none"
                              >
                                <span className="flex items-center gap-1.5">
                                  <Terminal size={9} className="text-[#525E54]" />
                                  ⚙️ BỘ LỌC SUY NGHĨ (VERBOSE STEPS)
                                </span>
                                <span className="text-[7px] text-[#8C8A84] font-semibold">
                                  {expandedThinkingMsgs[msg.id] !== false ? 'ẨN BỎ LOGS' : 'HIỂN THỊ LOGS'}
                                </span>
                              </div>
                              {expandedThinkingMsgs[msg.id] !== false && (
                                <div className="p-2 w-full bg-[#1C1C1B] border-x border-b border-[#E5E0D8] border-t-0 font-mono text-[8px] text-green-400 space-y-0.5 overflow-x-auto max-h-24 custom-scrollbar">
                                  {msg.thinkingSteps.map((step, sIdx) => (
                                    <div key={sIdx} className="leading-relaxed flex items-start gap-1">
                                      <span className="text-[#8C8A84] shrink-0">›</span>
                                      <span className="whitespace-pre-wrap">{step}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Message Box */}
                          <div
                            className={`p-3 text-xs leading-relaxed break-words shadow-[0_1px_3px_rgba(28,28,26,0.02)] ${
                              isUser
                                ? 'bg-[#1C1C1A] text-white font-sans font-normal'
                                : 'bg-white text-[#1C1C1A] border border-[#E5E0D8] font-sans'
                            }`}
                          >
                            <p className="whitespace-pre-line text-[11px] leading-[1.6]">
                              {msg.content}
                            </p>
                          </div>

                          {/* Delivery status metadata and Undo option */}
                          <div className="mt-1 flex items-center gap-2">
                            {isUser && msg.status && (
                              <div className="text-[7px] font-mono text-[#8C8A84] uppercase tracking-wider flex items-center gap-1">
                                {msg.status === 'sending' && (
                                  <>
                                    <RefreshCw size={6} className="animate-spin text-[#C87A53]" />
                                    <span>Đang truyền...</span>
                                  </>
                                )}
                                {msg.status === 'sent' && (
                                  <>
                                    <Check size={8} className="text-[#8C8A84]" />
                                    <span>Đạt tới CLI API</span>
                                  </>
                                )}
                                {msg.status === 'received' && (
                                  <>
                                    <div className="w-1 h-1 bg-[#525E54]" />
                                    <span>Đã ghi SQLite</span>
                                  </>
                                )}
                              </div>
                            )}
                            
                            <button
                              type="button"
                              onClick={() => handleUndoToMessage(index)}
                              className="text-[7.5px] font-mono font-bold text-[#8C8A84] hover:text-[#8C6239] transition-all bg-transparent border-none p-0 cursor-pointer flex items-center gap-0.5 opacity-60 hover:opacity-100 hover:underline"
                              title="Hoàn tác toàn bộ tệp thảo luận từ điểm mốc này"
                            >
                              <RotateCcw size={7} />
                              <span>Hoàn tác tới đây</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
                      <div className="w-10 h-10 border border-[#E5E0D8] flex items-center justify-center text-[#525E54] mb-3 bg-white">
                        <MessageSquare size={15} />
                      </div>
                      <p className="text-xs font-mono text-[#1C1C1A] uppercase tracking-wider">
                        Trống hội thoại
                      </p>
                      <p className="text-[10px] text-[#8C8A84] mt-1 max-w-[210px] leading-relaxed">
                        Hãy chọn một luồng thảo luận trong Tab Lịch Sử hoặc chạm vào Khởi Tạo ở góc trên.
                      </p>
                    </div>
                  )}

                  {/* Typing simulated stream indicator */}
                  {isSending && (
                    <div className="flex flex-col items-start max-w-[80%] mr-auto py-1 animate-pulse">
                      <div className="text-[8px] font-mono text-[#8C8A84] mb-1 uppercase">
                        Antigravity Engine
                      </div>
                      <div className="bg-white border border-[#E5E0D8] px-3 py-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-[#525E54] animate-ping" />
                        <span className="text-[10px] font-mono text-[#525E54]">Đang xử lý luồng SQLite...</span>
                      </div>
                    </div>
                  )}
                  <div ref={messageEndRef} />
                </div>

                {/* HELPER COMMAND CARDS BAR */}
                {selectedConv && (
                  <div className="px-3 py-2 bg-white border-t border-[#E5E0D8] flex gap-2 overflow-x-auto no-scrollbar shrink-0 select-none">
                    <button
                      onClick={() => handleUseRecommendation("Thời tiết hôm nay thế nào?")}
                      className="whitespace-nowrap px-2.5 py-1 bg-white hover:bg-[#FAF9F6] border border-[#EBEBE5] text-[10px] font-mono text-[#525E54] hover:text-[#1C1C1A]"
                    >
                      ⛅ Thời tiết PC
                    </button>
                    <button
                      onClick={() => handleUseRecommendation("Quét mã nguồn thư mục local")}
                      className="whitespace-nowrap px-2.5 py-1 bg-white hover:bg-[#FAF9F6] border border-[#EBEBE5] text-[10px] font-mono text-[#525E54] hover:text-[#1C1C1A]"
                    >
                      📂 Quét folder PC
                    </button>
                    <button
                      onClick={() => handleUseRecommendation("Kích hoạt Camera iOS")}
                      className="whitespace-nowrap px-2.5 py-1 bg-white hover:bg-[#FAF9F6] border border-[#EBEBE5] text-[10px] font-mono text-[#525E54] hover:text-[#1C1C1A]"
                    >
                      📷 Camera Phone
                    </button>
                    <button
                      onClick={() => handleUseRecommendation("Lấy metadata SQLite")}
                      className="whitespace-nowrap px-2.5 py-1 bg-white hover:bg-[#FAF9F6] border border-[#EBEBE5] text-[10px] font-mono text-[#525E54] hover:text-[#1C1C1A]"
                    >
                      🗃️ SQLite Meta
                    </button>
                  </div>
                )}

                {/* Chat Input Dock */}
                <div className="p-3 bg-white border-t border-[#E5E0D8] shrink-0">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                      disabled={!selectedConv || isSending}
                      placeholder={selectedConv ? "Nhập chỉ thị chuyển tiếp đến PC..." : "Chọn hội thoại..."}
                      className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E5E0D8] text-xs font-sans placeholder-[#8C8A84] focus:border-[#525E54] text-[#1C1C1A] disabled:opacity-40"
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={!inputMessage.trim() || !selectedConv || isSending}
                      className="px-4 bg-[#525E54] hover:bg-[#3D493E] disabled:bg-[#EBEAE5] text-white hover:text-white font-mono font-medium text-xs tracking-wider transition-all shrink-0 flex items-center justify-center cursor-pointer"
                    >
                      <Send size={11} />
                    </button>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 2: PROJECTS & SCHEDULED TASKS (DỰ ÁN) */}
            {activeTab === 'history' && (
              <div className="flex-1 flex flex-col p-4 overflow-y-auto custom-scrollbar animate-fade-in space-y-4">
                {/* View Title */}
                <div className="flex justify-between items-center pb-2 border-b border-[#E5E0D8]">
                  <h3 className="text-xs font-display font-medium italic tracking-wide text-[#1C1C1A]">
                    {activeProjectSubView === 'folders' ? 'Cây Thư Mục & Dự Án Workspace' : 'Lập Lịch Tác Vụ (Cron-job Engine)'}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        if (activeProjectSubView === 'tasks') {
                          handleSyncTasksWithBridge();
                        } else {
                          refreshConversationsFromBridge();
                        }
                      }}
                      disabled={isRefreshing || isSyncingTasks}
                      className="p-1 text-[#8C8A84] hover:text-[#8C6239] hover:bg-[#FAF9F6] transition-all disabled:opacity-50"
                      title="Lấy dữ liệu từ server PC"
                    >
                      <RefreshCw size={11} className={isRefreshing || isSyncingTasks ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {/* Sub-navigation selector Antigravity layout */}
                <div className="grid grid-cols-2 gap-1 bg-[#FAF9F6] p-1 border border-[#E5E0D8]">
                  <button
                    onClick={() => setActiveProjectSubView('folders')}
                    className={`py-1.5 text-[9px] font-mono font-bold tracking-widest uppercase transition-all ${
                      activeProjectSubView === 'folders'
                        ? 'bg-[#8C6239] text-white shadow-sm'
                        : 'bg-transparent text-[#8C8A84] hover:text-[#1C1C1A]'
                    }`}
                  >
                    📁 Dự án Workspace
                  </button>
                  <button
                    onClick={() => setActiveProjectSubView('tasks')}
                    className={`py-1.5 text-[9px] font-mono font-bold tracking-widest uppercase transition-all flex items-center justify-center gap-1 ${
                      activeProjectSubView === 'tasks'
                        ? 'bg-[#8C6239] text-white shadow-sm'
                        : 'bg-transparent text-[#8C8A84] hover:text-[#1C1C1A]'
                    }`}
                  >
                    ⏰ Scheduled Tasks
                    {scheduledTasks.some(t => t.status === 'running') && (
                      <span className="w-1.5 h-1.5 bg-yellow-400 animate-ping rounded-full" />
                    )}
                  </button>
                </div>

                {/* VIEW A: PROJECT & FOLDERS TREE VIEW */}
                {activeProjectSubView === 'folders' && (
                  <div className="space-y-4 flex-1 flex flex-col">
                    {/* Control Action buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowFolderCreateDialog(true)}
                        className="flex-1 py-1.5 bg-white border border-[#E5E0D8] text-[#8C6239] hover:bg-[#FAF9F6] font-mono font-bold text-[9px] tracking-widest uppercase flex items-center justify-center gap-1"
                      >
                        <PlusSquare size={10} /> + Thư mục dự án mới
                      </button>
                    </div>

                    {/* Folders Tree and Nested conversations */}
                    <div className="space-y-2">
                      {projectFolders.map((folder) => {
                        const isExpanded = expandedFolders[folder];
                        
                        // Filtering conversations within this folder map
                        const folderConvs = conversations.filter(c => conversationFolderMap[c.id] === folder);

                        return (
                          <div key={folder} className="border border-[#EBEAE5] bg-[#FAF9F6]/20">
                            {/* Folder Title bar row */}
                            <div
                              onClick={() => setExpandedFolders(p => ({ ...p, [folder]: !p[folder] }))}
                              className="px-2.5 py-2 flex items-center justify-between bg-[#FAF9F6] cursor-pointer hover:bg-[#FAF9F6]/80 select-none border-b border-[#EBEAE5]/60"
                            >
                              <div className="flex items-center gap-2">
                                {isExpanded ? (
                                  <FolderOpen size={12} className="text-[#8C6239]" />
                                ) : (
                                  <Folder size={12} className="text-[#8C6239]" />
                                )}
                                <span className="text-[10.5px] font-mono font-bold text-[#1C1C1A] uppercase tracking-wider">
                                  {folder}
                                </span>
                                <span className="text-[8px] font-mono text-[#8C8A84] bg-white border px-1">
                                  {folderConvs.length} mục
                                </span>
                              </div>
                              <ChevronRight
                                size={10}
                                className={`text-[#8C8A84] transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                              />
                            </div>

                            {/* Folders conversations list contents */}
                            {isExpanded && (
                              <div className="p-1 space-y-1 bg-white">
                                {folderConvs.length === 0 ? (
                                  <p className="text-[8.5px] text-[#8C8A84] italic p-2 text-center">
                                    Thư mục trống. Chọn di chuyển hội thoại vào đây.
                                  </p>
                                ) : (
                                  folderConvs.map((conv) => {
                                    const isActive = conv.id === activeConvId;
                                    return (
                                      <div
                                        key={conv.id}
                                        className={`p-2 border transition-all text-left flex justify-between items-start ${
                                          isActive
                                            ? 'bg-[#FAF9F6] border-[#8C6239] text-[#1C1C1A]'
                                            : 'bg-white border-[#FAF9F6] hover:border-[#E5E0D8]'
                                        }`}
                                      >
                                        <div
                                          onClick={() => {
                                            setActiveConvId(conv.id);
                                            setActiveTab('chat');
                                          }}
                                          className="min-w-0 flex-1 cursor-pointer pr-1"
                                        >
                                          <div className="flex items-center gap-1">
                                            <span className="text-[7.5px] font-mono bg-white border border-[#EBEAE5] text-[#8C6239] px-1 font-bold">
                                              {conv.model.toUpperCase()}
                                            </span>
                                            <span className="text-[7.5px] font-mono text-[#8C8A84] truncate">
                                              ID: {conv.id.substring(0, 8)}
                                            </span>
                                          </div>
                                          <h4 className="text-[10.5px] font-sans font-medium text-[#1C1C1A] truncate mt-0.5">
                                            {conv.title}
                                          </h4>
                                        </div>

                                        {/* Action options inside folder items */}
                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                          <div className="flex items-center gap-1">
                                            <select
                                              value={folder}
                                              onChange={(e) => handleAssignConvToFolder(conv.id, e.target.value)}
                                              className="text-[7.5px] font-mono bg-white border border-[#E5E0D8] text-[#8C8A84] p-0.5 rounded-none outline-none focus:border-[#8C6239]"
                                            >
                                              {projectFolders.map(f => (
                                                <option key={f} value={f}>{f}</option>
                                              ))}
                                            </select>
                                            <button
                                              onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id, e); }}
                                              className="p-1 text-[#8C8A84] hover:text-[#C87A53] transition-all bg-transparent border-none cursor-pointer"
                                              title="Loại bỏ khỏi iPhone"
                                            >
                                              <Trash2 size={10} />
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Virtual Sandbox directory for Unassigned items */}
                      {conversations.some(c => !conversationFolderMap[c.id] || !projectFolders.includes(conversationFolderMap[c.id])) && (
                        <div className="border border-[#EBEAE5] bg-[#FAF9F6]/20">
                          <div
                            onClick={() => setExpandedFolders(p => ({ ...p, 'unassigned': !p['unassigned'] }))}
                            className="px-2.5 py-2 flex items-center justify-between bg-[#FAF9F6] cursor-pointer hover:bg-[#FAF9F6]/80 select-none border-b border-[#EBEAE5]/60"
                          >
                            <div className="flex items-center gap-2">
                              <Folder size={12} className="text-[#8C8A84]" />
                              <span className="text-[10.5px] font-mono font-bold text-[#8C8A84] uppercase tracking-wider">
                                🗃️ Sandbox / Chưa phân loại
                              </span>
                              <span className="text-[8px] font-mono text-[#8C8A84] bg-white border px-1">
                                {conversations.filter(c => !conversationFolderMap[c.id] || !projectFolders.includes(conversationFolderMap[c.id])).length} mục
                              </span>
                            </div>
                            <ChevronRight
                              size={10}
                              className={`text-[#8C8A84] transition-transform ${expandedFolders['unassigned'] !== false ? 'rotate-90' : ''}`}
                            />
                          </div>

                          {expandedFolders['unassigned'] !== false && (
                            <div className="p-1 space-y-1 bg-white border-t border-[#EBEAE5]/30">
                              {conversations
                                .filter(c => !conversationFolderMap[c.id] || !projectFolders.includes(conversationFolderMap[c.id]))
                                .map((conv) => {
                                  const isActive = conv.id === activeConvId;
                                  return (
                                    <div
                                      key={conv.id}
                                      className={`p-2 border transition-all text-left flex justify-between items-start ${
                                        isActive
                                          ? 'bg-[#FAF9F6] border-[#8C6239] text-[#1C1C1A]'
                                          : 'bg-white border-[#FAF9F6] hover:border-[#E5E0D8]'
                                      }`}
                                    >
                                      <div
                                        onClick={() => {
                                          setActiveConvId(conv.id);
                                          setActiveTab('chat');
                                        }}
                                        className="min-w-0 flex-1 cursor-pointer pr-1"
                                      >
                                        <div className="flex items-center gap-1">
                                          <span className="text-[7px] font-mono bg-white border border-[#EBEAE5] text-[#8C6239] px-0.5">
                                            {conv.model.toUpperCase()}
                                          </span>
                                        </div>
                                        <h4 className="text-[10px] font-sans font-medium text-[#1C1C1A] truncate mt-0.5">
                                          {conv.title}
                                        </h4>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <select
                                          value=""
                                          onChange={(e) => handleAssignConvToFolder(conv.id, e.target.value)}
                                          className="text-[7.5px] font-mono bg-white border border-[#E5E0D8] text-[#8C8A84] p-0.5 rounded-none outline-none focus:border-[#8C6239]"
                                        >
                                          <option value="" disabled>Di chuyển tới...</option>
                                          {projectFolders.map(f => (
                                            <option key={f} value={f}>{f}</option>
                                          ))}
                                        </select>
                                        <button
                                          onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id, e); }}
                                          className="p-1 text-[#8C8A84] hover:text-[#C87A53] transition-all bg-transparent border-none cursor-pointer"
                                        >
                                          <Trash2 size={10} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-8 pt-4 border-t border-[#EBEBE5]">
                      <button
                        onClick={resetConversations}
                        className="text-[9px] font-mono text-[#C87A53] hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
                      >
                        🗑️ Xóa toàn bộ lịch sử cục bộ
                      </button>
                    </div>
                  </div>
                )}

                {/* VIEW B: SCHEDULED TASKS AREA */}
                {activeProjectSubView === 'tasks' && (
                  <div className="space-y-4 flex-1 flex flex-col pb-6">
                    {/* PC state sync notifier badge */}
                    <div className="p-2 border border-[#E5E0D8] bg-[#FAF9F6] flex items-center justify-between text-[8px] font-mono">
                      <span className="uppercase text-[#8C8A84]">PC Host Status:</span>
                      {config.mode === 'bridge' ? (
                        <span className="text-green-600 font-bold">● BRIDGE HOẠT ĐỘNG</span>
                      ) : (
                        <span className="text-amber-600 font-bold">◌ SIMULATOR (NGOẠI TUYẾN)</span>
                      )}
                    </div>

                    {/* Task Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowNewTaskDialog(true)}
                        className="flex-1 py-1.5 bg-white border border-[#8C6239] text-[#8C6239] hover:bg-[#FAF9F6] font-mono font-bold text-[9px] tracking-widest uppercase flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <PlusSquare size={10} /> + Thêm Task Lập Lịch
                      </button>
                      {config.mode === 'bridge' && (
                        <button
                          onClick={handleSyncTasksWithBridge}
                          disabled={isSyncingTasks}
                          className="px-2.5 bg-[#8C6239] text-white hover:bg-[#6B4827] disabled:opacity-50 font-mono font-bold text-[9px] tracking-widest uppercase flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw size={10} className={isSyncingTasks ? 'animate-spin' : ''} /> Đồng bộ
                        </button>
                      )}
                    </div>

                    {/* Task listing cards queue */}
                    {scheduledTasks.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-[#E5E0D8]">
                        <p className="text-[9px] font-mono text-[#8C8A84] uppercase">Chưa cấu hình Scheduled Tasks nào</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {scheduledTasks.map((task) => {
                          const isRunning = task.status === 'running';
                          return (
                            <div
                              key={task.id}
                              className="border border-[#E5E0D8] bg-white p-3 space-y-2 text-left relative"
                            >
                              <div className="flex justify-between items-start">
                                <div className="min-w-0 pr-1">
                                  <span className="inline-block text-[7.5px] font-mono bg-[#8C6239]/10 text-[#8C6239] px-1 py-[0.5px] font-bold mr-1 uppercase">
                                    {task.model.toUpperCase()}
                                  </span>
                                  <span className="text-[7.5px] font-mono text-[#8C8A84] bg-neutral-100 border px-1">
                                    ID: {task.id}
                                  </span>
                                  <h4 className="text-xs font-semibold text-[#1C1C1A] font-sans mt-0.5 tracking-tight">
                                    {task.name}
                                  </h4>
                                </div>
                                
                                {/* Status badge pill */}
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className={`w-1.5 h-1.5 rounded-full ${
                                    task.status === 'active' ? 'bg-green-500' :
                                    task.status === 'completed' ? 'bg-emerald-600' :
                                    task.status === 'failed' ? 'bg-red-500' :
                                    task.status === 'running' ? 'bg-amber-400 animate-pulse' : 'bg-gray-400'
                                  }`} />
                                  <span className="text-[7px] font-mono font-bold uppercase text-[#8C8A84]">
                                    {task.status}
                                  </span>
                                </div>
                              </div>

                              <p className="text-[9px] font-mono bg-[#FAF9F6] p-1.5 border border-[#E5E0D8]/60 text-[#1C1C1A] leading-normal font-medium italic break-words selection:bg-[#8C6239]/10">
                                "{task.prompt}"
                              </p>

                              <div className="flex justify-between items-center text-[8px] font-mono text-[#8C8A84] pt-1 border-t border-dashed border-[#FAF9F6]">
                                <span className="flex items-center gap-1">
                                  <Calendar size={8} /> {task.cron}
                                </span>
                                {task.lastRun && (
                                  <span>
                                    Chạy cuối: {new Date(task.lastRun).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                  </span>
                                )}
                              </div>

                              {/* Task Action panel */}
                              <div className="grid grid-cols-3 gap-1 pt-1.5">
                                <button
                                  onClick={() => handleTriggerTask(task.id)}
                                  disabled={isRunning}
                                  className="py-1 bg-[#8C6239] hover:bg-[#6B4827] text-white font-mono font-bold text-[8px] uppercase tracking-wider flex items-center justify-center gap-0.5 cursor-pointer disabled:opacity-45"
                                  title="Thực thi lập tức trên Antigravity PC"
                                >
                                  {isRunning ? (
                                    <>
                                      <RefreshCw size={7} className="animate-spin" /> RUNNING...
                                    </>
                                  ) : (
                                    <>
                                      <Play size={7} /> TRIGGER RUN
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() => handleToggleTaskStatus(task.id)}
                                  className="py-1 bg-white hover:bg-[#FAF9F6] border border-[#E5E0D8] text-[#8C6239] font-mono font-bold text-[8px] uppercase tracking-wider cursor-pointer"
                                >
                                  {task.status === 'paused' ? '▶ ACTIVATE' : '⏸ PAUSE'}
                                </button>

                                <button
                                  onClick={() => handleRemoveTask(task.id)}
                                  className="py-1 bg-white hover:bg-[#FAF9F6] border border-[#E5E0D8] text-[#C87A53] font-mono font-bold text-[8px] uppercase tracking-wider cursor-pointer"
                                >
                                  🗑️ REMOVE
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CONNECTION SETTINGS */}
            {activeTab === 'settings' && (
              <div className="flex-1 flex flex-col p-4 overflow-y-auto custom-scrollbar animate-fade-in">
                <h3 className="text-xs font-display font-medium italic tracking-wide text-[#1C1C1A] mb-4 pb-2 border-b border-[#EBEBE5]">
                  Thiết lập kết nối iPhone → PC
                </h3>

                {/* Connection Mode Radios */}
                <div className="space-y-3 mb-6">
                  <div
                    onClick={() => updateConfig({ mode: 'simulator' })}
                    className={`p-3 border cursor-pointer flex items-start gap-3 transition-all bg-white ${
                      config.mode === 'simulator'
                        ? 'border-[#525E54]'
                        : 'border-[#E5E0D8] hover:border-[#DCD9D0]'
                    }`}
                  >
                    <div className="mt-0.5">
                      <div className={`w-3 h-3 border flex items-center justify-center ${config.mode === 'simulator' ? 'border-[#525E54] bg-[#525E54]' : 'border-[#E5E0D8] bg-transparent'}`}>
                        {config.mode === 'simulator' && <div className="w-1 h-1 bg-white" />}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs font-mono font-bold text-[#1C1C1A] flex items-center gap-1.5">
                        Simulator (Phòng Lab) <span className="text-[8px] bg-[#525E54]/10 text-[#525E54] px-1 py-[1px] font-mono font-normal">SẴN SÀNG</span>
                      </h4>
                      <p className="text-[9px] text-[#8C8A84] leading-relaxed mt-1">
                        Sử dụng môi trường mô phỏng thông minh, phản pháo chân thực không cần cài đặt Node.js hay mở cổng WiFi PC. Khuyên dùng để kiểm nghiệm Layout PWA.
                      </p>
                    </div>
                  </div>

                  <div
                    onClick={() => updateConfig({ mode: 'bridge' })}
                    className={`p-3 border cursor-pointer flex items-start gap-3 transition-all bg-white ${
                      config.mode === 'bridge'
                        ? 'border-[#525E54]'
                        : 'border-[#E5E0D8] hover:border-[#DCD9D0]'
                    }`}
                  >
                    <div className="mt-0.5">
                      <div className={`w-3 h-3 border flex items-center justify-center ${config.mode === 'bridge' ? 'border-[#525E54] bg-[#525E54]' : 'border-[#E5E0D8] bg-transparent'}`}>
                        {config.mode === 'bridge' && <div className="w-1 h-1 bg-white" />}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs font-mono font-bold text-[#1C1C1A] flex items-center gap-1.5">
                        Bridge REST & WebSocket (PC Thật)
                      </h4>
                      <p className="text-[9px] text-[#8C8A84] leading-relaxed mt-1">
                        Gắn kênh di động trực tiếp với Antigravity Engine trên PC. Đọc ghi SQLite thô thời gian thực qua giao thức Node.js.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Configuration Inputs for Bridge Url */}
                {config.mode === 'bridge' && (
                  <div className="space-y-4 bg-white p-3 border border-[#E5E0D8] animation-fade-in mb-6">
                    {/* Sub Type Toggle: Local vs Remote */}
                    <div>
                      <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-widest mb-1.5">
                        Kiểu kết nối mạng
                      </label>
                      <div className="flex border border-[#E5E0D8]">
                        <button
                          type="button"
                          onClick={() => updateConfig({ connectionType: 'local' })}
                          className={`flex-1 py-1 text-[9px] font-mono font-bold tracking-wider ${
                            (config.connectionType || 'local') === 'local'
                              ? 'bg-[#525E54] text-white'
                              : 'bg-white text-[#8C8A84] hover:text-[#1C1C1A]'
                          }`}
                        >
                          LOCAL (WIFI)
                        </button>
                        <button
                          type="button"
                          onClick={() => updateConfig({ connectionType: 'remote' })}
                          className={`flex-1 py-1 text-[9px] font-mono font-bold tracking-wider ${
                            config.connectionType === 'remote'
                              ? 'bg-[#525E54] text-white'
                              : 'bg-white text-[#8C8A84] hover:text-[#1C1C1A]'
                          }`}
                        >
                          REMOTE (INTERNET)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-widest mb-1.5">
                        {(config.connectionType || 'local') === 'local' 
                          ? "Địa chỉ máy tính IPv4" 
                          : "Đường truyền an toàn tunnels (HTTPS ngrok/cloudflare)"
                        }
                      </label>
                      <input
                        type="text"
                        value={config.bridgeUrl}
                        onChange={(e) => {
                          const val = e.target.value;
                          // Advanced sanitization for maximum security - remove quotes, spaces, scripts tag characters
                          const sanitized = val.trim().replace(/[<>"'\s\\`]/gs, '');
                          setConfig({ ...config, bridgeUrl: sanitized });
                        }}
                        placeholder={
                          (config.connectionType || 'local') === 'local'
                            ? "e.g. http://192.168.1.100:3847"
                            : "e.g. https://your-subdomain.ngrok-free.app"
                        }
                        className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#EBEAE5] text-xs font-mono focus:border-[#525E54] text-[#1C1C1A]"
                      />
                      
                      {(config.connectionType || 'local') === 'local' ? (
                        <p className="text-[8px] text-[#8C8A84] mt-1.5 leading-normal font-mono">
                          * Dùng lệnh <code className="text-[#1C1C1A] font-bold">ipconfig</code> trên máy tính để tìm IP IPv4 cục bộ. Thiết bị iPhone bắt buộc phải dùng chung Wifi với PC.
                        </p>
                      ) : (
                        <div className="space-y-2 mt-2">
                          <p className="text-[8px] text-[#8C8A84] leading-normal font-mono">
                            * Bắt buộc dùng <strong className="text-[#525E54]">https://</strong> để vượt rào Mixed Content của trình duyệt bảo mật. Hỗ trợ Ngrok, Cloudflare Tunnel hay reverse proxy.
                          </p>
                          <div className="p-2 border border-[#E5E0D8] bg-[#FAF9F6] space-y-1.5 text-[8.5px]">
                            <div className="flex justify-between items-center pb-1 border-b border-[#E5E0D8]/60">
                              <span className="font-mono text-[#8C8A84] uppercase text-[7.5px]">CHỌN NHÀ CUNG CẤP TUNNEL:</span>
                              <button
                                type="button"
                                onClick={() => setShowRemoteExplanation(!showRemoteExplanation)}
                                className="text-[7.5px] font-mono text-[#525E54] hover:text-[#3D493E] hover:underline bg-transparent border-none p-0 cursor-pointer flex items-center gap-0.5 font-bold"
                              >
                                {showRemoteExplanation ? "✖ ĐÓNG GIẢI THÍCH" : "💡 GIẢI THÍCH KẾT NỐI"}
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              {(['cloudflare', 'ngrok', 'tailscale'] as const).map((p) => (
                                <button
                                  type="button"
                                  key={p}
                                  onClick={() => updateConfig({ tunnelProvider: p })}
                                  className={`py-1 px-1.5 text-[8px] font-mono font-bold transition-all border ${
                                    (config.tunnelProvider || 'cloudflare') === p
                                      ? 'bg-[#525E54] hover:bg-[#3D493E] text-white border-[#525E54]'
                                      : 'bg-white hover:bg-[#FAF9F6] text-[#8C8A84] border-[#E5E0D8]'
                                  }`}
                                >
                                  {p === 'cloudflare' ? 'Cloudflare' : p === 'ngrok' ? 'Ngrok' : 'Tailscale'}
                                </button>
                              ))}
                            </div>
                            {(config.tunnelProvider || 'cloudflare') === 'cloudflare' && (
                              <div className="text-[8px] font-sans text-[#6C6A64] py-1 border-t border-[#FAF9F6] leading-normal">
                                <strong className="text-[#525E54]">Cloudflare Quick Tunnels:</strong> Miễn phí, không cần đăng nhập. Chạy <code className="bg-white border px-1 font-mono text-[7.5px] font-bold text-[#1C1C1A]">cloudflared tunnel --url http://localhost:3847</code> trên PC và dán URL <code className="font-mono">trycloudflare.com</code> nhận được vào ô địa chỉ trên.
                              </div>
                            )}
                            {(config.tunnelProvider || 'cloudflare') === 'ngrok' && (
                              <div className="text-[8px] font-sans text-[#6C6A64] py-1 border-t border-[#FAF9F6] leading-normal">
                                <strong className="text-[#525E54]">ngrok Tunnel:</strong> An toàn, độ trễ cực thấp. Chạy <code className="bg-white border px-1 font-mono text-[7.5px] font-bold text-[#1C1C1A]">ngrok http 3847</code> trên PC và dán URL <code className="font-mono">ngrok-free.app</code> nhận được vào ô trên.
                              </div>
                            )}
                            {(config.tunnelProvider || 'cloudflare') === 'tailscale' && (
                              <div className="text-[8px] font-sans text-[#6C6A64] py-1 border-t border-[#FAF9F6] leading-normal">
                                <strong className="text-[#525E54]">Tailscale VPN:</strong> Thử thách không cần mở cổng internet công cộng. Cài đặt VPN Tailscale trên cả iPhone và PC, kích hoạt cùng tài khoản rồi điền IP riêng tư của PC (100.x.y.z) vào ô trên.
                              </div>
                            )}

                            {showRemoteExplanation && (
                              <div className="p-2.5 mt-2 bg-white border border-[#E5E0D8] text-left animate-fade-in space-y-2 rounded-none">
                                <span className="block text-[8px] font-mono font-bold text-[#525E54] uppercase tracking-wider border-b border-[#FAF9F6] pb-1">
                                  🛡️ BẢN ĐỒ GIẢI THÍCH KẾT NỐI REMOTE
                                </span>
                                
                                <div className="space-y-1.5 font-sans text-[8.5px] text-[#6C6A64] leading-normal">
                                  <p>
                                    <strong className="text-[#1C1C1A]">Bảo mật Mixed Content:</strong> Safari hay Chrome bọc ngoài iOS PWA Standalone áp dụng quy chuẩn bảo mật tối cao mạng lưới. Khi ứng dụng gốc chạy qua kênh truyền tải mã hóa HTTPS đại chúng, trình duyệt sẽ rà quét nghiêm ngặt và chặn cứng mọi gói tin gửi đi không mã hóa (`http://` hay `ws://`).
                                  </p>
                                  <p>
                                    <strong className="text-[#1C1C1A]">An toàn dữ liệu:</strong> Sử dụng Tunnel ngược (Reverse Tunnel) gánh vác trách nhiệm mã hóa luồng dữ liệu 128-bit/256-bit SSL/TLS từ PC lên mạng diện rộng. Bạn không cần mạo hiểm mở cổng Firewall hay cổng WAN Router (Port Forwarding), lọc sạch 100% cuộc tấn công dập cổng hoặc khai thác lỗ hổng mạng của bên thứ ba.
                                  </p>
                                </div>

                                <div className="space-y-2 pt-1 border-t border-[#FAF9F6] text-[8.5px]">
                                  <div className="space-y-0.5">
                                    <span className="font-mono font-bold text-[#525E54] block">1. CLOUDFLARE QUICK TUNNEL</span>
                                    <p className="text-[#6C6A64]">
                                      Toàn quyền bảo mật thông qua hàng rào phòng ngự DDoS nổi tiếng thế giới của Cloudflare. Giản tiện tối đa do không cần tạo tài khoản hay điền Authtoken.
                                    </p>
                                  </div>
                                  
                                  <div className="space-y-0.5">
                                    <span className="font-mono font-bold text-[#525E54] block">2. NGROK TUNNEL</span>
                                    <p className="text-[#6C6A64]">
                                      Khuyên dùng cho luồng WebSocket hiệu năng đỉnh cao, triệt tiêu độ trễ trút gửi tin nhắn (Low Ping). Kiểm soát bảo mật qua chuỗi khóa định danh Authtoken tài khoản chính chủ của bạn.
                                    </p>
                                  </div>

                                  <div className="space-y-0.5">
                                    <span className="font-mono font-bold text-[#525E54] block">3. TAILSCALE VIP VPN</span>
                                    <p className="text-[#6C6A64]">
                                      **Mức an toàn tối thượng/Cực đoan nhất**. Toàn bộ dữ liệu truyền dẫn trực tiếp Peer-to-Peer qua giao thức WireGuard® siêu mã hóa mà không thông qua bất kỳ máy chủ trung gian nào của bên thứ ba, loại bỏ 100% bề mặt tấn công ngoài Internet.
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Integrated Diagnostics Panel inside simulated Phone Settings */}
                    <div className="pt-1.5 border-t border-[#FAF9F6] space-y-2">
                      <div className="flex gap-1.5">
                        <button
                          onClick={testConnectionAndDiagnose}
                          disabled={diagStatus === 'testing'}
                          className="flex-1 py-1 bg-white hover:bg-[#FAF9F6] border border-[#E5E0D8] text-[#525E54] hover:text-[#1C1C1A] font-mono font-bold text-[9px] tracking-wider uppercase cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Cpu size={10} className={diagStatus === 'testing' ? 'animate-pulse' : ''} />
                          {diagStatus === 'testing' ? "Đang dò mạng..." : "Kiểm tra cổng API"}
                        </button>

                        <button
                          onClick={() => updateConfig({})}
                          className="py-1 px-3 bg-[#525E54] hover:bg-[#3D493E] text-white font-mono font-bold text-[9px] tracking-wider uppercase cursor-pointer"
                        >
                          Lưu
                        </button>
                      </div>

                      {/* Diagnostic Status Box */}
                      {diagStatus !== 'idle' && (
                        <div className={`p-2 border text-[9px] leading-normal font-sans ${
                          diagStatus === 'success' 
                            ? 'bg-[#525E54]/5 border-[#525E54]/25 text-[#525E54]'
                            : diagStatus === 'testing'
                              ? 'bg-amber-50/10 border-[#FAF9F6] text-[#8C8A84]'
                              : 'bg-[#C87A53]/5 border-[#C87A53]/25 text-[#C87A53]'
                        }`}>
                          {diagStatus === 'testing' && (
                            <div className="flex items-center gap-1">
                              <RefreshCw size={9} className="animate-spin" />
                              <span>Đang gửi gói tin REST ping thử nghiệm cổng 3847...</span>
                            </div>
                          )}
                          {diagStatus === 'success' && (
                            <div>
                              <strong>🎉 THÔNG SUỐT:</strong> API Bridge hoạt động ổn định. Giao thức WebSocket sẵn sàng!
                            </div>
                          )}
                          {diagStatus === 'err_mixed' && (
                            <div>
                              <strong>⚠️ LỖI BẢO MẬT (Mixed Content):</strong> {diagErrorMsg}
                            </div>
                          )}
                          {diagStatus === 'err_network' && (
                            <div>
                              <strong>❌ THẤT BẠI:</strong> {diagErrorMsg}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Connection Status Indicator */}
                <div className="bg-white p-3 border border-[#E5E0D8] font-mono text-[9px] space-y-1.5 shadow-[0_1px_3px_rgba(28,28,26,0.02)]">
                  <div className="text-[8px] text-[#8C8A84] uppercase tracking-widest font-semibold">TRẠNG THÁI MẠNG ĐƯỜNG TRUYỀN</div>
                  <div className="flex justify-between border-b border-[#FAF9F6] pb-1">
                    <span className="text-[#8C8A84]">Thiết bị:</span>
                    <span className="text-[#525E54] uppercase font-bold">Safari Standalone (PWA)</span>
                  </div>
                  <div className="flex justify-between border-b border-[#FAF9F6] pb-1">
                    <span className="text-[#8C8A84]">Giao thức:</span>
                    <span className="text-[#1C1C1A]">
                      {config.mode === 'simulator' ? "Giả lập Client" : "WebSocket Client (JSON)"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8C8A84] font-medium">Kết nối:</span>
                    <span className={`font-bold uppercase ${
                      config.mode === 'simulator' 
                        ? 'text-[#525E54]' 
                        : wsStatus === 'connected' 
                          ? 'text-[#525E54]' 
                          : 'text-[#C87A53]'
                    }`}>
                      {config.mode === 'simulator' && 'MÔ PHỎNG SẠCH'}
                      {config.mode === 'bridge' && wsStatus === 'connected' && 'CONNECTED (PC)'}
                      {config.mode === 'bridge' && wsStatus === 'connecting' && 'CONNECTING...'}
                      {config.mode === 'bridge' && wsStatus === 'disconnected' && 'DISCONNECTED'}
                      {config.mode === 'bridge' && wsStatus === 'idle' && 'CHƯA KHỞI CHẠY'}
                    </span>
                  </div>
                </div>

                {/* ADVANCED QUOTA & ALERT CHIMES */}
                <div className="bg-white p-3 border border-[#E5E0D8] space-y-3.5 shadow-[0_1px_3px_rgba(28,28,26,0.02)]">
                  <div className="text-[8px] text-[#8C8A84] uppercase tracking-widest font-semibold flex items-center gap-1">
                    <Sliders size={10} className="text-[#525E54]" />
                    HẠN NGẠCH & THÔNG BÁO TIẾT LẬP
                  </div>

                  {/* Toggle Verbose Thinking steps setting */}
                  <div className="p-2 border border-[#FAF9F6] bg-[#FAF9F6]/50 space-y-1.5 rounded-none">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#1C1C1A] font-sans">Chi tiết luồng rạp (Verbose Chat)</span>
                      <button
                        type="button"
                        onClick={() => updateConfig({ verbose: !config.verbose })}
                        className={`text-[8px] font-mono px-2 py-0.5 border font-bold transition-all ${
                          config.verbose
                            ? 'bg-[#525E54] text-white border-[#525E54]'
                            : 'bg-white text-[#8C8A84] border-[#E5E0D8]'
                        }`}
                      >
                        {config.verbose ? "BẬT CHẾ ĐỘ" : "TẤT CHẾ ĐỘ"}
                      </button>
                    </div>
                    <p className="text-[8px] text-[#8C8A84] leading-normal font-sans">
                      Khi bật, ứng dụng iPhone sẽ lưu giữ và hiển thị đầy đủ trình tự logic "Thinking Steps" (bộ lọc suy nghĩ thô) của Antigravity Core.
                    </p>
                  </div>

                  {/* Model Quotas progress & limits adjustment */}
                  <div className="space-y-3 pt-1 border-t border-[#FAF9F6]">
                    <span className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider font-semibold">Theo dõi hạn ngạch models</span>
                    
                    {(['flash_lite', 'flash', 'pro'] as const).map((m) => {
                      const usedVal = config.quotaUsed?.[m] || 0;
                      const limitVal = config.quotaLimits?.[m] || (m === 'pro' ? 15 : m === 'flash' ? 50 : 100);
                      const percent = Math.min(100, Math.round((usedVal / limitVal) * 100));
                      
                      // Calculate reset countdown string
                      const resetStr = config.nextRefreshTime?.[m];
                      let countdownStr = "--";
                      if (resetStr) {
                        const secondsLeft = Math.max(0, Math.round((new Date(resetStr).getTime() - Date.now()) / 1000));
                        const minutes = Math.floor(secondsLeft / 60);
                        const sec = secondsLeft % 60;
                        if (minutes > 0 || sec > 0) {
                          countdownStr = `${minutes}p ${sec}s`;
                        } else {
                          countdownStr = "Đang nạp lại...";
                        }
                      }

                      return (
                        <div key={m} className="space-y-1">
                          <div className="flex justify-between items-center text-[9px]">
                            <span className="font-mono font-bold text-[#1C1C1A] uppercase">
                              {m === 'flash_lite' ? 'Gemini Flash Lite' : m === 'flash' ? 'Gemini Flash' : 'Gemini Pro'}
                            </span>
                            <span className="text-[8px] font-mono text-[#8C8A84]">
                              Đồng bộ: <strong className="text-[#1C1C1A] font-bold">{countdownStr}</strong>
                            </span>
                          </div>
                          
                          {/* Limit input controller & progress bar */}
                          <div className="flex gap-2 items-center">
                            <div className="flex-1 h-2 bg-[#FAF9F6] border border-[#EBEAE5] relative overflow-hidden">
                              <div 
                                className="h-full bg-[#525E54] transition-all duration-500" 
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <span className="text-[8px] font-mono text-[#1C1C1A] shrink-0 w-16 text-right">
                              {usedVal} / 
                              <input 
                                type="number" 
                                value={limitVal}
                                onChange={(e) => {
                                  const limits = { flash_lite: 100, flash: 50, pro: 15, ...config.quotaLimits };
                                  limits[m] = Math.max(1, Number(e.target.value));
                                  updateConfig({ quotaLimits: limits });
                                }}
                                className="w-8 ml-1 bg-transparent hover:bg-[#FAF9F6] font-mono font-black text-center focus:outline-none border-b border-[#E5E0D8]"
                              />
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        updateConfig({ quotaUsed: { flash_lite: 0, flash: 0, pro: 0 } });
                        triggerNotification("🧹 Đã đặt lại hạn ngạch các mô hình về 0%!", "success");
                      }}
                      className="w-full py-1 text-[8px] font-mono font-semibold bg-white border border-[#E5E0D8] hover:border-[#1C1C1A] text-[#8C8A84] hover:text-[#1C1C1A] transition-all cursor-pointer"
                    >
                      XÓA TRẮNG LỊCH SỬ HẠN NGẠCH (MANUAL RESET)
                    </button>
                  </div>

                  {/* Quota warn settings */}
                  <div className="space-y-2 pt-2 border-t border-[#FAF9F6]">
                    <div className="flex justify-between items-center text-[9px] font-sans">
                      <span className="text-[#1C1C1A] font-bold">Cảnh báo ngưỡng hạn ngạch</span>
                      <button
                        type="button"
                        onClick={() => updateConfig({ quotaAlertEnabled: !config.quotaAlertEnabled })}
                        className={`text-[8px] font-mono px-2 py-0.5 border ${
                          config.quotaAlertEnabled
                            ? 'bg-[#525E54] text-white border-[#525E54]'
                            : 'bg-white text-[#8C8A84] border-[#E5E0D8]'
                        }`}
                      >
                        {config.quotaAlertEnabled ? "BẬT CHUÔNG" : "TẤT CHUÔNG"}
                      </button>
                    </div>
                    
                    {config.quotaAlertEnabled && (
                      <div className="flex justify-between items-center bg-[#FAF9F6] p-1.5 text-[8.5px] font-mono">
                        <span className="text-[#8C8A84]">Điểm phần trăm cảnh báo:</span>
                        <select
                          value={config.quotaAlertThreshold || 80}
                          onChange={(e) => updateConfig({ quotaAlertThreshold: Number(e.target.value) })}
                          className="bg-white border text-center font-mono py-0.5 px-1 border-[#E5E0D8] font-bold text-[#1C1C1A] outline-none"
                        >
                          <option value="50">50%</option>
                          <option value="60">60%</option>
                          <option value="70">70%</option>
                          <option value="75">75%</option>
                          <option value="80">80%</option>
                          <option value="90">90%</option>
                          <option value="100">100%</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Quota clock alerts warning timer before refresh */}
                  <div className="space-y-2 pt-2 border-t border-[#FAF9F6]">
                    <div className="flex justify-between items-center text-[9px] font-sans">
                      <span className="text-[#1C1C1A] font-bold">Báo thức nạp lại hạn ngạch</span>
                      <button
                        type="button"
                        onClick={() => updateConfig({ refreshAlertEnabled: !config.refreshAlertEnabled })}
                        className={`text-[8px] font-mono px-2 py-0.5 border ${
                          config.refreshAlertEnabled
                            ? 'bg-[#525E54] text-white border-[#525E54]'
                            : 'bg-white text-[#8C8A84] border-[#E5E0D8]'
                        }`}
                      >
                        {config.refreshAlertEnabled ? "ĐANG BẬT" : "ĐANG TẮT"}
                      </button>
                    </div>

                    {config.refreshAlertEnabled && (
                      <div className="space-y-1.5 bg-[#FAF9F6] p-2 text-[8.5px] font-mono">
                        <div className="flex justify-between items-center">
                          <span className="text-[#8C8A84]">Thời gian cảnh báo trước:</span>
                          <select
                            value={config.refreshAlertMinutes || 10}
                            onChange={(e) => updateConfig({ refreshAlertMinutes: Number(e.target.value) })}
                            className="bg-white border py-0.5 px-1 font-bold text-[#1C1C1A] border-[#E5E0D8]"
                          >
                            <option value="5">Trước 5 phút</option>
                            <option value="10">Trước 10 phút</option>
                            <option value="15">Trước 15 phút</option>
                            <option value="20">Trước 20 phút</option>
                          </select>
                        </div>

                        <div className="flex justify-between items-center pt-1 border-t border-[#E5E0D8]/50">
                          <span className="text-[#8C8A84]">Kiểu âm thanh báo động:</span>
                          <select
                            value={config.refreshSound || 'radar'}
                            onChange={(e) => updateConfig({ refreshSound: e.target.value as any })}
                            className="bg-white border py-0.5 px-1 font-bold text-[#1C1C1A] border-[#E5E0D8]"
                          >
                            <option value="radar">📡 Radar Ping</option>
                            <option value="zen">🔔 Zen Bell</option>
                            <option value="beep">📟 Beep Cổ điển</option>
                            <option value="alert">🚨 Siren Alert</option>
                            <option value="silent">🔕 Lặng im</option>
                          </select>
                        </div>

                        {/* Test action triggers sound + toaster */}
                        <div className="pt-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playNotificationSound(config.refreshSound || 'radar');
                              triggerNotification(`🔊 Đang phát thử âm chuông: [${(config.refreshSound || 'radar').toUpperCase()}]`, 'success');
                            }}
                            className="w-full py-1 bg-[#525E54] hover:bg-[#3D493E] text-white font-mono font-bold text-[8px] uppercase transition-all tracking-widest cursor-pointer"
                          >
                            ▶️ PHÁT THỬ CHUÔNG THÔNG BÁO PWA
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {/* Safari Push register helper for Standalone icons */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={requestNotificationPermission}
                        className="w-full py-1 bg-white hover:bg-[#FAF9F6] border border-[#E5E0D8] text-[#525E54] font-mono text-[8px] font-bold cursor-pointer"
                      >
                        🔔 Yêu cầu đẩy thông báo hệ thống (Safari Push)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-6 p-3 bg-white border border-[#E5E0D8] leading-normal text-[9px] text-[#6C6A64]">
                  <p className="font-bold text-[#1C1C1A] mb-1">Cách biến dự án thành PWA thực tế trên iPhone:</p>
                  <ol className="list-decimal pl-4 space-y-1 font-sans">
                    <li>Nhấn "Share" trên trình duyệt Safari iPhone của bạn.</li>
                    <li>Chọn <strong>"Thêm vào Màn hình chính" (Add to Home Screen)</strong>.</li>
                    <li>Mở Launcher độc lập từ màn hình Home của bạn. App chạy toàn màn hình, không bo góc, vô cùng trang nhã!</li>
                    <li>Sẽ thấy một giao diện light theme Scandinavian hoàn chỉnh cực đoan.</li>
                  </ol>
                </div>

                {/* Secure footer credit page */}
                <div className="text-center py-4 border-t border-[#FAF9F6] mt-4 flex flex-col items-center justify-center">
                  <span className="text-[8.5px] font-mono tracking-widest text-[#8C8A84] uppercase">by Di - a Vietnamese</span>
                </div>
              </div>
            )}

          </div>

          {/* IPHONE HOME VIRTUAL BOTTOM BAR (DOCK) */}
          <div className="h-14 bg-white border-t border-[#E5E0D8] px-4 flex justify-around items-center shrink-0 z-20">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex flex-col items-center gap-1 w-16 transition-colors border-none bg-transparent cursor-pointer ${activeTab === 'chat' ? 'text-[#525E54]' : 'text-[#A6A29A] hover:text-[#525E54]'}`}
            >
              <MessageSquare size={14} />
              <span className="text-[7.5px] font-mono tracking-widest uppercase">HỘI THOẠI</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex flex-col items-center gap-1 w-16 transition-colors border-none bg-transparent cursor-pointer ${activeTab === 'history' ? 'text-[#525E54]' : 'text-[#A6A29A] hover:text-[#525E54]'}`}
            >
              <Folder size={14} />
              <span className="text-[7.5px] font-mono tracking-widest uppercase">DỰ ÁN</span>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex flex-col items-center gap-1 w-16 transition-colors border-none bg-transparent cursor-pointer ${activeTab === 'settings' ? 'text-[#525E54]' : 'text-[#A6A29A] hover:text-[#525E54]'}`}
            >
              <Settings size={14} />
              <span className="text-[7.5px] font-mono tracking-widest uppercase">CÀI ĐẶT</span>
            </button>
          </div>

          {/* MODEL INITIATION NEW THREAD DIALOG OVERLAY */}
          {showNewModelSelector && (
            <div className="absolute inset-0 z-40 bg-white/98 flex flex-col justify-end p-4 animate-fade-in border border-[#E5E0D8]">
              <div className="flex justify-between items-center pb-2 border-b border-[#E5E0D8] mb-4 shrink-0">
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#525E54] uppercase">KHỞI TẠO TIẾN TRÌNH MỚI</span>
                <button
                  onClick={() => setShowNewModelSelector(false)}
                  className="p-1 text-[#8C8A84] hover:text-[#525E54] border-none bg-transparent cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-4 flex-1 overflow-y-auto no-scrollbar py-2">
                <div>
                  <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-2">
                    LỰA CHỌN MÔ HÌNH (GEMINI CORE MODEL)
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    <div
                      onClick={() => setNewModel('flash_lite')}
                      className={`p-2.5 border cursor-pointer select-none transition-colors text-left ${newModel === 'flash_lite' ? 'bg-[#525E54]/5 border-[#525E54] text-[#1C1C1A]' : 'bg-[#FAF9F6] border-transparent text-[#8C8A84]'}`}
                    >
                      <div className="flex justify-between text-[10px] font-mono font-bold">
                        <span>Flash Lite (Mặc định)</span>
                        <span className="text-[#525E54] font-semibold text-[8px] uppercase tracking-wider">Tốc độ cao nhất</span>
                      </div>
                      <p className="text-[9px] text-[#6C6A64] mt-1 leading-normal font-sans">Mô phỏng tức thì, tiêu hao ít tài nguyên pin nhất trên dòng máy phụ.</p>
                    </div>

                    <div
                      onClick={() => setNewModel('flash')}
                      className={`p-2.5 border cursor-pointer select-none transition-colors text-left ${newModel === 'flash' ? 'bg-[#525E54]/5 border-[#525E54] text-[#1C1C1A]' : 'bg-[#FAF9F6] border-transparent text-[#8C8A84]'}`}
                    >
                      <div className="flex justify-between text-[10px] font-mono font-bold">
                        <span>Flash Pro (Cân bằng)</span>
                        <span className="text-[#6C6A64] font-semibold text-[8px] uppercase tracking-wider">Cơ bản</span>
                      </div>
                      <p className="text-[9px] text-[#6C6A64] mt-1 leading-normal font-sans">Khả năng tự động hóa và phân tích thông tin chi tiết đa tệp.</p>
                    </div>

                    <div
                      onClick={() => setNewModel('pro')}
                      className={`p-2.5 border cursor-pointer select-none transition-colors text-left ${newModel === 'pro' ? 'bg-[#525E54]/5 border-[#525E54] text-[#1C1C1A]' : 'bg-[#FAF9F6] border-transparent text-[#8C8A84]'}`}
                    >
                      <div className="flex justify-between text-[10px] font-mono font-bold">
                        <span>Gemini Advanced (Pro Ultra)</span>
                        <span className="text-[#C87A53] font-semibold text-[8px] uppercase tracking-wider">Thông minh nhất</span>
                      </div>
                      <p className="text-[9px] text-[#6C6A64] mt-1 leading-normal font-sans">Thích hợp phân tích mã nguồn cực dài hoặc giải đoán cấu trúc toán học sâu.</p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-2">
                    CÂU LỆNH KHỞI TẠO (PROMPT ĐẦU TIÊN)
                  </label>
                  <textarea
                    value={newPrompt}
                    onChange={(e) => setNewPrompt(e.target.value)}
                    placeholder="e.g. Quét thư mục Desktop tìm các tệp tin hình ảnh rác..."
                    rows={4}
                    className="w-full p-2.5 bg-[#FAF9F6] border border-[#E5E0D8] text-xs font-sans text-[#1C1C1A] focus:border-[#525E54] pointer-events-auto select-text"
                  />
                </div>

                {/* Templates quickly selection */}
                <div className="space-y-1">
                  <span className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-widest font-semibold">MẪU CÂU LỆNH HỮU ÍCH</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setNewPrompt("Tối ưu hóa tài nguyên RAM máy tính, đóng ứng dụng nền")}
                      className="text-[9px] font-medium font-sans text-[#525E54] bg-[#FAF9F6] hover:bg-[#525E54] hover:text-white px-2 py-1 border border-[#E5E0D8] cursor-pointer"
                    >
                      🧹 Làm sạch RAM
                    </button>
                    <button
                      onClick={() => setNewPrompt("Kích hoạt trợ lý giọng nói Antigravity và nghe ngóng tín hiệu")}
                      className="text-[9px] font-medium font-sans text-[#525E54] bg-[#FAF9F6] hover:bg-[#525E54] hover:text-white px-2 py-1 border border-[#E5E0D8] cursor-pointer"
                    >
                      🎙️ Trợ lý tiếng nói
                    </button>
                    <button
                      onClick={() => setNewPrompt("Kiểm tra sức khỏe GPU và nhiệt độ Chip set Intel/AMD")}
                      className="text-[9px] font-medium font-sans text-[#525E54] bg-[#FAF9F6] hover:bg-[#525E54] hover:text-white px-2 py-1 border border-[#E5E0D8] cursor-pointer"
                    >
                      🔥 Đo nhiệt độ GPU
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex gap-2 shrink-0">
                <button
                  onClick={() => setShowNewModelSelector(false)}
                  className="flex-1 py-2 border border-[#E5E0D8] text-[#8C8A84] font-mono font-bold text-[9px] tracking-widest uppercase hover:text-[#1C1C1A] cursor-pointer"
                >
                  HỦY BỎ
                </button>
                <button
                  onClick={handleCreateConversation}
                  className="flex-1 py-2 bg-[#525E54] hover:bg-[#3D493E] text-white font-mono font-bold text-[9px] tracking-widest uppercase cursor-pointer"
                >
                  XÁC NHẬN NẠP
                </button>
              </div>
            </div>
          )}

          {/* FOLDER CREATION DIALOG OVERLAY */}
          {showFolderCreateDialog && (
            <div className="absolute inset-0 z-40 bg-white/98 flex flex-col justify-end p-4 animate-fade-in border border-[#E5E0D8]">
              <div className="flex justify-between items-center pb-2 border-b border-[#E5E0D8] mb-4 shrink-0">
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#8C6239] uppercase">TẠO THƯ MỤC DỰ ÁN MỚI</span>
                <button
                  onClick={() => setShowFolderCreateDialog(false)}
                  className="p-1 text-[#8C8A84] hover:text-[#8C6239] border-none bg-transparent cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <form onSubmit={handleCreateFolder} className="space-y-4 flex-1 flex flex-col justify-center">
                <div>
                  <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-2">
                    TÊN THƯ MỤC (VIẾT THƯỜNG, KHÔNG DẤU, VÍ DỤ: "ios-frontend")
                  </label>
                  <input
                    type="text"
                    required
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="e.g. website-production"
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E5E0D8] text-xs font-mono focus:border-[#8C6239] text-[#1C1C1A]"
                  />
                </div>

                <div className="pt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFolderCreateDialog(false)}
                    className="flex-1 py-2 border border-[#E5E0D8] text-[#8C8A84] font-mono font-bold text-[9px] tracking-widest uppercase cursor-pointer"
                  >
                    HỦY BỎ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-[#8C6239] hover:bg-[#6B4827] text-white font-mono font-bold text-[9px] tracking-widest uppercase cursor-pointer"
                  >
                    TẠO THƯ MỤC
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SCHEDULED TASK CREATION DIALOG OVERLAY */}
          {showNewTaskDialog && (
            <div className="absolute inset-0 z-40 bg-white/98 flex flex-col justify-end p-4 animate-fade-in border border-[#E5E0D8]">
              <div className="flex justify-between items-center pb-2 border-b border-[#E5E0D8] mb-4 shrink-0">
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#8C6239] uppercase">THÊM TÁC VỤ LẬP LỊCH TỰ ĐỘNG</span>
                <button
                  onClick={() => setShowNewTaskDialog(false)}
                  className="p-1 text-[#8C8A84] hover:text-[#8C6239] border-none bg-transparent cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-3 flex-1 overflow-y-auto no-scrollbar py-2">
                <div>
                  <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-1">
                    TÊN TÁC VỤ (TASK NAME)
                  </label>
                  <input
                    type="text"
                    required
                    value={newTaskName}
                    onChange={(e) => setNewTaskName(e.target.value)}
                    placeholder="e.g. Auto Backup Conversations"
                    className="w-full px-3 py-1.5 bg-[#FAF9F6] border border-[#EBEAE5] text-xs font-sans text-[#1C1C1A]"
                  />
                </div>

                <div>
                  <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-1">
                    CÂU LỆNH THỰC THI (PROMPT TO AGENT)
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={newTaskPrompt}
                    onChange={(e) => setNewTaskPrompt(e.target.value)}
                    placeholder="e.g. Export all conversation SQLite databases to D:\Backups and compress them..."
                    className="w-full p-2 bg-[#FAF9F6] border border-[#EBEAE5] text-xs font-sans text-[#1C1C1A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-1">
                      MẪU CHU KỲ (CRON CONF)
                    </label>
                    <select
                      value={newTaskCron}
                      onChange={(e) => setNewTaskCron(e.target.value)}
                      className="w-full p-1.5 bg-[#FAF9F6] border border-[#EBEAE5] text-xs font-mono"
                    >
                      <option value="0 0 * * *">Hàng ngày lúc 00:00</option>
                      <option value="0 * * * *">Hàng giờ (Hourly)</option>
                      <option value="*/30 * * * *">Mỗi 30 phút</option>
                      <option value="0 0 * * 0">Hàng tuần (Chủ nhật)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[8px] font-mono text-[#8C8A84] uppercase tracking-wider mb-1">
                      MÔ HÌNH CHỈ THỊ (MODEL)
                    </label>
                    <select
                      value={newTaskModel}
                      onChange={(e) => setNewTaskModel(e.target.value as ModelType)}
                      className="w-full p-1.5 bg-[#FAF9F6] border border-[#EBEAE5] text-xs font-mono"
                    >
                      <option value="flash_lite">Gemini Flash Lite</option>
                      <option value="flash">Gemini Flash</option>
                      <option value="pro">Gemini Pro Ultra</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTaskDialog(false)}
                    className="flex-1 py-1.5 border border-[#EBEAE5] text-[#8C8A84] font-mono font-bold text-[9px] tracking-widest uppercase cursor-pointer"
                  >
                    HỦY BỎ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-1.5 bg-[#8C6239] hover:bg-[#6B4827] text-white font-mono font-bold text-[9px] tracking-widest uppercase cursor-pointer"
                  >
                    ĐĂNG KÝ TASK
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>







                  




















      {showEntrance && (
        <div 
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white transition-opacity duration-500 ease-in-out ${
            entranceVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <style>{`
            @keyframes entranceLoader {
              0% { transform: scaleX(0); }
              100% { transform: scaleX(1); }
            }
            .animate-entrance-loader {
              animation: entranceLoader 1.6s ease-in-out forwards;
            }
          `}</style>
          
          <div className="flex flex-col items-center max-w-xs text-center space-y-6">
            <div className="w-12 h-12 bg-[#8C6239] flex items-center justify-center shadow-lg">
              <Smartphone className="text-white w-6 h-6 animate-pulse" />
            </div>
            
            <div className="space-y-1.5">
              <h2 className="font-display italic text-2xl font-bold tracking-tight text-[#1C1C1A]">
                Antigravity
              </h2>
              <p className="text-[9px] font-mono tracking-[0.25em] text-[#8C8A84] uppercase">
                Companion Series-X
              </p>
            </div>
            
            {/* Linear progress bar */}
            <div className="w-40 h-[1.5px] bg-[#FAF9F6] border border-[#EBEAE5] overflow-hidden relative">
              <div className="absolute top-0 left-0 h-full bg-[#8C6239] animate-entrance-loader w-full origin-left" />
            </div>
            
            <span className="text-[8px] font-mono text-[#8C8A84] tracking-widest uppercase animate-pulse">
              ĐỒNG BỘ TIẾN TRÌNH KẾT NỐI...
            </span>
          </div>
        </div>
      )}

    </div>
  );
}
