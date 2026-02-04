import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3402;

// Owner's wallet to receive payments
const OWNER_WALLET = process.env.OWNER_WALLET || '0x3b9aeF954F97E2Fce9A65Ee6BC0a7fA426128C94';

// Active rental sessions
const sessions = new Map();

// Rental pricing (in USDC)
const HOURLY_RATE = parseFloat(process.env.HOURLY_RATE) || 0.01; // $0.01 for testing

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', sessions: sessions.size });
});

// Agent info (public)
app.get('/agent/info', (req, res) => {
  res.json({
    name: 'Shawn',
    description: 'Dev Agent - Code review, research, web automation',
    skills: ['web_search', 'web_fetch', 'code_review', 'research'],
    pricing: {
      hourly: HOURLY_RATE,
      currency: 'USDC',
      network: 'Base Sepolia',
      wallet: OWNER_WALLET
    }
  });
});

// x402 Payment Info endpoint
// Returns payment requirements for clients
app.get('/rent/info', (req, res) => {
  res.json({
    price: HOURLY_RATE,
    currency: 'USDC',
    network: 'eip155:84532', // Base Sepolia
    payTo: OWNER_WALLET,
    description: 'Rent AI agent for 1 hour',
    accepts: [
      {
        scheme: 'exact',
        network: 'eip155:84532',
        maxAmountRequired: String(HOURLY_RATE),
        resource: `http://localhost:${PORT}/rent`,
        description: '1 hour agent rental',
        mimeType: 'application/json',
        payTo: OWNER_WALLET,
        asset: 'USDC'
      }
    ]
  });
});

// Rental endpoint - for MVP, accepts direct requests
// In production, wrap with x402 middleware
app.post('/rent', async (req, res) => {
  const hours = req.body.hours || 1;
  
  // Check for x402 payment header
  const paymentHeader = req.headers['x-payment'] || req.headers['payment'];
  
  if (!paymentHeader) {
    // Return 402 with payment requirements
    res.status(402).json({
      error: 'Payment Required',
      price: HOURLY_RATE * hours,
      currency: 'USDC',
      network: 'Base Sepolia',
      payTo: OWNER_WALLET,
      message: `Send ${HOURLY_RATE * hours} USDC to ${OWNER_WALLET} on Base Sepolia`,
      // For demo: include bypass option
      demo_bypass: 'Add header "X-Demo: true" to skip payment for testing'
    });
    return;
  }
  
  // For demo/testing: accept demo header
  const isDemo = req.headers['x-demo'] === 'true' || paymentHeader === 'demo';
  
  if (!isDemo) {
    // In production: verify payment via facilitator
    // For now, accept any payment header as valid
    console.log('[Payment] Received payment header:', paymentHeader.substring(0, 50) + '...');
  }
  
  try {
    const sessionId = uuidv4();
    const expiresAt = Date.now() + (hours * 60 * 60 * 1000);

    // Create session record
    sessions.set(sessionId, {
      id: sessionId,
      createdAt: Date.now(),
      expiresAt,
      hours,
      messages: [],
      status: 'active',
      isDemo
    });

    console.log(`[Rental] New session: ${sessionId}, expires: ${new Date(expiresAt).toISOString()}, demo: ${isDemo}`);

    res.json({
      success: true,
      sessionId,
      expiresAt,
      chatUrl: `/chat.html?session=${sessionId}`,
      hours,
      isDemo
    });
  } catch (error) {
    console.error('Rental error:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Check session validity
app.get('/session/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  if (Date.now() > session.expiresAt) {
    session.status = 'expired';
    return res.status(410).json({ error: 'Session expired', session });
  }
  
  res.json({
    ...session,
    remainingMs: session.expiresAt - Date.now()
  });
});

// Chat endpoint (for rented sessions)
app.post('/session/:sessionId/chat', async (req, res) => {
  const session = sessions.get(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  if (Date.now() > session.expiresAt) {
    session.status = 'expired';
    return res.status(410).json({ error: 'Session expired' });
  }
  
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message required' });
  }

  // Add user message to history
  session.messages.push({ role: 'user', content: message, timestamp: Date.now() });

  try {
    // Call sandboxed agent
    const response = await callSandboxedAgent(session, message);
    
    session.messages.push({ role: 'assistant', content: response, timestamp: Date.now() });
    
    res.json({
      response,
      remainingMs: session.expiresAt - Date.now()
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to get response' });
  }
});

// Sandboxed agent call
async function callSandboxedAgent(session, message) {
  // TODO: In production, this would:
  // 1. Spawn an isolated OpenClaw session
  // 2. Configure with limited skills (no env access)
  // 3. Send message and await response
  
  // For MVP demo, return informative response
  const remainingMins = Math.round((session.expiresAt - Date.now()) / 60000);
  
  // Simple echo + info for demo
  return `**[Sandboxed Agent - Demo Mode]**

I received: "${message}"

---

🔒 **Sandbox Info:**
- Session ID: \`${session.id.substring(0, 8)}...\`
- Time remaining: ${remainingMins} minutes
- Demo mode: ${session.isDemo ? 'Yes' : 'No'}

📋 **Available Skills (when connected):**
- web_search - Search the web
- web_fetch - Fetch webpage content
- code_review - Review code snippets
- research - In-depth research tasks

⚠️ **Note:** This is a demo response. In production, this would connect to a real isolated OpenClaw agent session with:
- No access to owner's environment variables
- No access to owner's memory/files
- Limited skill set (allowlist)
- Fresh workspace per session

---

*What would you like help with?*`;
}

// List active sessions (admin endpoint)
app.get('/admin/sessions', (req, res) => {
  // In production: add auth
  const allSessions = Array.from(sessions.values()).map(s => ({
    id: s.id,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    status: Date.now() > s.expiresAt ? 'expired' : s.status,
    messageCount: s.messages.length,
    isDemo: s.isDemo,
    remainingMs: Math.max(0, s.expiresAt - Date.now())
  }));
  res.json(allSessions);
});

// Cleanup expired sessions periodically
setInterval(() => {
  const now = Date.now();
  let cleaned = 0;
  for (const [id, session] of sessions) {
    if (now > session.expiresAt + 3600000) { // Keep for 1 hour after expiry
      sessions.delete(id);
      cleaned++;
    }
  }
  if (cleaned > 0) {
    console.log(`[Cleanup] Removed ${cleaned} expired sessions`);
  }
}, 60000);

app.listen(PORT, () => {
  console.log('');
  console.log('🚀 Agent Rental Server');
  console.log('━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📡 Server:  http://localhost:${PORT}`);
  console.log(`💰 Wallet:  ${OWNER_WALLET}`);
  console.log(`💵 Rate:    $${HOURLY_RATE} USDC/hour`);
  console.log(`🔗 Network: Base Sepolia`);
  console.log('');
  console.log('Endpoints:');
  console.log(`  GET  /agent/info     - Agent details`);
  console.log(`  GET  /rent/info      - Payment requirements`);
  console.log(`  POST /rent           - Start rental (x402)`);
  console.log(`  GET  /session/:id    - Session status`);
  console.log(`  POST /session/:id/chat - Send message`);
  console.log('');
});
