export const packageJsonCode = `{
  "name": "antigravity-iphone-bridge",
  "version": "1.0.0",
  "description": "Bridge server connecting Antigravity Desktop App to iPhone PWA client",
  "main": "server.js",
  "type": "module",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "better-sqlite3": "^11.5.0",
    "cors": "^2.8.5",
    "express": "^4.21.2",
    "ws": "^8.18.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}`;

export const serverJsCode = `import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import cors from 'cors';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';

const PORT = 3847;
const app = express();
app.use(cors());
app.use(express.json());

const server = createServer(app);
const wss = new WebSocketServer({ server });

// Base paths for Antigravity config
const USER_HOME = process.env.USERPROFILE || process.env.HOME || 'C:\\\\Users\\\\Admin';
const ANTIGRAVITY_DIR = path.join(USER_HOME, '.gemini', 'antigravity');
const AGENT_API_BAT = path.join(ANTIGRAVITY_DIR, 'agentapi.bat');
const CONVERSATIONS_DIR = path.join(ANTIGRAVITY_DIR, 'conversations');

// Local high-speed cache of tracking threads
const metadataPath = path.join(ANTIGRAVITY_DIR, 'scratch', 'antigravity-iphone', 'bridge-metadata.json');

// Ensure directories exist
if (!fs.existsSync(path.dirname(metadataPath))) {
  fs.mkdirSync(path.dirname(metadataPath), { recursive: true });
}

// Load metadata caching
let metadataStore = { conversations: [], tasks: [] };
if (fs.existsSync(metadataPath)) {
  try {
    const raw = fs.readFileSync(metadataPath, 'utf8');
    const parsed = JSON.parse(raw);
    metadataStore = {
      conversations: parsed.conversations || [],
      tasks: parsed.tasks || []
    };
  } catch (e) {
    console.error("Error reading cache file:", e);
  }
}

function saveMetadata() {
  fs.writeFileSync(metadataPath, JSON.stringify(metadataStore, null, 2), 'utf8');
}

// Helper to spawn agentapi.bat safely
function runAgentApi(args) {
  return new Promise((resolve, reject) => {
    console.log(\`⚡ Running agentapi: \${AGENT_API_BAT} \${args.join(' ')}\`);
    const proc = spawn(AGENT_API_BAT, args, { shell: true });
    
    let stdout = '';
    let stderr = '';
    
    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    proc.stderr.on('data', (data) => { stderr += data.toString(); });
    
    proc.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim() || \`Process exited with code \${code}\`));
      }
    });
  });
}

// REST ENDPOINTS

// 1. Get all conversations list
app.get('/api/conversations', (req, res) => {
  // Read SQLite metadata or return cached
  res.json(metadataStore.conversations);
});

// 2. Create a new conversation
app.post('/api/conversations', async (req, res) => {
  const { model, prompt } = req.body;
  const modelArg = \`--model=\${model || 'flash_lite'}\`;
  
  try {
    const rawOutput = await runAgentApi(['new-conversation', modelArg, \`"\${prompt.replace(/"/g, '\\\\"')}"\`]);
    // agentapi returns conversationId from stdout: "Created conversation with ID: <id>"
    const match = rawOutput.match(/ID:\\s*([a-zA-Z0-9_-]+)/i) || rawOutput.match(/([a-zA-Z0-9_-]{8,})/);
    const conversationId = match ? match[1] : null;

    if (!conversationId) {
      return res.status(500).json({ error: 'Could not extract conversation ID from agentapi', output: rawOutput });
    }

    const newConv = {
      id: conversationId,
      title: prompt.substring(0, 40) + (prompt.length > 40 ? '...' : ''),
      model: model,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        { id: Math.random().toString(), sender: 'user', content: prompt, timestamp: new Date().toISOString() }
      ]
    };

    metadataStore.conversations.unshift(newConv);
    saveMetadata();

    // Trigger immediate polling for response
    pollNewMessages(conversationId);

    res.json(newConv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// 3. Send message to conversation
app.post('/api/conversations/:id/messages', async (req, res) => {
  const { id } = req.params;
  const { content } = req.body;

  try {
    // Add user message locally
    const conv = metadataStore.conversations.find(c => c.id === id);
    if (conv) {
      conv.messages.push({
        id: Math.random().toString(),
        sender: 'user',
        content,
        timestamp: new Date().toISOString(),
        status: 'sent'
      });
      conv.updatedAt = new Date().toISOString();
      saveMetadata();
      broadcastToClient(id, { type: 'UPDATE', conversation: conv });
    }

    // Spawn agentapi in background so request does not block iPhone timeout
    runAgentApi(['send-message', id, \`"\${content.replace(/"/g, '\\\\"')}"\`])
      .then(output => {
        console.log(\`Message sent. Output: \${output}\`);
        // Begin rapid polling for replies
        pollNewMessages(id);
      })
      .catch(err => {
        console.error("AgentAPI error:", err);
      });

    res.json({ status: 'queued', id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// 3.5 Scheduled Tasks manager endpoints
app.get('/api/tasks', (req, res) => {
  res.json(metadataStore.tasks || []);
});

app.post('/api/tasks', (req, res) => {
  const newTask = req.body;
  if (!newTask.id) newTask.id = Math.random().toString(36).substring(2, 9);
  
  if (!metadataStore.tasks) metadataStore.tasks = [];
  const idx = metadataStore.tasks.findIndex(t => t.id === newTask.id);
  if (idx !== -1) {
    metadataStore.tasks[idx] = { ...metadataStore.tasks[idx], ...newTask };
  } else {
    metadataStore.tasks.push(newTask);
  }
  saveMetadata();
  res.json({ success: true, task: newTask });
});

app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  if (metadataStore.tasks) {
    metadataStore.tasks = metadataStore.tasks.filter(t => t.id !== id);
    saveMetadata();
  }
  res.json({ success: true });
});

app.post('/api/tasks/:id/trigger', async (req, res) => {
  const { id } = req.params;
  const task = (metadataStore.tasks || []).find(t => t.id === id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  task.status = 'running';
  task.lastRun = new Date().toISOString();
  saveMetadata();

  try {
    // Run simulated Command or Antigravity cli script
    console.log('⏰ Triggered Scheduled Task: [' + task.name + '] - Prompt: "' + task.prompt + '"');
    
    // Dynamically query Antigravity AgentAPI if supported
    runAgentApi(['send-message', 'scheduled_batch', '"[TASK TRIGGER] ' + task.prompt.replace(/"/g, '\\"') + '"'])
      .then(out => {
        console.log('Task execute success: ' + out);
        task.status = 'completed';
        saveMetadata();
      })
      .catch(e => {
        console.error('Task execute failure:', e);
        task.status = 'failed';
        saveMetadata();
      });

    res.json({ status: 'triggered', task });
  } catch (err) {
    task.status = 'failed';
    saveMetadata();
    res.status(500).json({ error: err.message });
  }
});

// 4. Query messages from SQLite or Fallback JSONL
function readConversationMessages(id) {
  const dbFile = path.join(CONVERSATIONS_DIR, \`\${id}.db\`);
  const jsonlFile = path.join(CONVERSATIONS_DIR, id, 'transcript.jsonl');

  // Attempt SQLite first
  if (fs.existsSync(dbFile)) {
    try {
      const db = new Database(dbFile, { readonly: true });
      // Typical query schema verification (adjust if custom schema is different)
      const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='messages'").get();
      
      if (tableCheck) {
        const rows = db.prepare("SELECT * FROM messages ORDER BY timestamp ASC").all();
        db.close();
        return rows.map(r => ({
          id: r.id || String(r.timestamp),
          sender: r.sender || (r.is_user === 1 ? 'user' : 'agent'),
          content: r.text || r.content,
          timestamp: r.timestamp ? new Date(r.timestamp).toISOString() : new Date().toISOString()
        }));
      }
      db.close();
    } catch (e) {
      console.warn(\`SQLite database query failed for \${id}, trying JSONL fallback: \`, e.message);
    }
  }

  // Fallback to transcript JSONL
  if (fs.existsSync(jsonlFile)) {
    try {
      const lines = fs.readFileSync(jsonlFile, 'utf8').split('\\n').filter(Boolean);
      return lines.map(line => {
        const item = JSON.parse(line);
        return {
          id: item.id || Math.random().toString(),
          sender: item.role === 'user' ? 'user' : 'agent',
          content: item.text || item.content || '',
          timestamp: item.timestamp || new Date().toISOString()
        };
      });
    } catch (e) {
      console.error(\`JSONL reading failed for \${id}: \`, e);
    }
  }

  // Double fallback: metadata memory store
  const cached = metadataStore.conversations.find(c => c.id === id);
  return cached ? cached.messages : [];
}

// POLLING ENGINE FOR REAL-TIME STREAM SIMULATION
const activePolls = new Map();

function pollNewMessages(id) {
  if (activePolls.has(id)) return;
  
  console.log(\`🔍 Starting to poll messages for conv: \${id}\`);
  let pollAttempts = 0;
  const maxAttempts = 30; // 45 seconds total
  
  const timer = setInterval(() => {
    pollAttempts++;
    try {
      const messages = readConversationMessages(id);
      const conv = metadataStore.conversations.find(c => c.id === id);
      
      if (conv) {
        // Detect if any new agent message was loaded
        const currentMsgCount = conv.messages.length;
        const potentialNewMessages = messages.filter(m => m.sender === 'agent');
        const existingAgentMessages = conv.messages.filter(m => m.sender === 'agent');
        
        if (potentialNewMessages.length > existingAgentMessages.length) {
          // Found new reply! Stop polling and update client
          conv.messages = messages;
          conv.updatedAt = new Date().toISOString();
          saveMetadata();
          
          broadcastToClient(id, { type: 'UPDATE', conversation: conv });
          console.log(\`✅ Received response from agent for \${id}. Stopping poller.\`);
          clearInterval(timer);
          activePolls.delete(id);
          return;
        }
      }
    } catch (e) {
      console.error("Poller error:", e);
    }

    if (pollAttempts >= maxAttempts) {
      console.log(\`⏸️ Polling timeout for \${id} without reply.\`);
      clearInterval(timer);
      activePolls.delete(id);
    }
  }, 1500);

  activePolls.set(id, timer);
}

// WEBSOCKET CLIENT MANAGEMENT
let clients = [];

wss.on('connection', (ws) => {
  console.log('📱 iPhone client connected over WebSocket');
  clients.push(ws);
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      if (data.type === 'WATCH') {
        ws.activeConvId = data.conversationId;
        // Immediate sync client with up-to-date SQLite messages
        const msgs = readConversationMessages(data.conversationId);
        const conv = metadataStore.conversations.find(c => c.id === data.conversationId);
        if (conv) {
          conv.messages = msgs;
          ws.send(JSON.stringify({ type: 'UPDATE', conversation: conv }));
        }
      }
    } catch (err) {
      console.error(err);
    }
  });

  ws.on('close', () => {
    clients = clients.filter(c => c !== ws);
    console.log('📱 Client disconnected');
  });
});

function broadcastToClient(conversationId, payload) {
  clients.forEach(ws => {
    if (ws.activeConvId === conversationId && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(\`=======================================================\`);
  console.log(\`🚀 BRIDGE SERVER ĐANG CHẠY | PORT: \${PORT}\`);
  console.log(\`=======================================================\`);
  console.log(\`👉 Hãy kết nối iPhone chung mạng WiFi với PC.\`);
  console.log(\`👉 Trên iPhone, mở trình duyệt và nhập URL PWA\`);
  console.log(\`👉 Điền IP máy tính của bạn: e.g. http://<IP_MAY_TINH>:\${PORT}\`);
  console.log(\`=======================================================\`);
});
`;
