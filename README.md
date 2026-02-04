# Agent Rental - x402

Rent AI agents by the hour using the x402 payment protocol.

## Overview

This service allows users to pay for hourly access to AI agents using cryptocurrency (USDC on Base). The agent runs in a sandboxed environment with no access to the owner's secrets.

## Features

- 🔐 **x402 Payment Protocol** - HTTP-native payments, no accounts needed
- ⏱️ **Time-based Access** - Pay for 1+ hours of agent time
- 🔒 **Sandboxed Sessions** - Isolated environment, no secret leakage
- 💬 **Real-time Chat** - Interactive web chat interface
- ⚡ **Instant Access** - Session starts immediately after payment

## Quick Start

```bash
# Install dependencies
npm install

# Start server
npm start

# Visit http://localhost:3402
```

## Environment Variables

```bash
OWNER_WALLET=0x...      # Wallet to receive payments
PORT=3402               # Server port
HOURLY_RATE=5.00        # Price per hour in USDC
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/agent/info` | GET | Agent details & pricing |
| `/rent/info` | GET | x402 payment requirements |
| `/rent` | POST | Start rental (requires payment) |
| `/session/:id` | GET | Session status |
| `/session/:id/chat` | POST | Send message |
| `/admin/sessions` | GET | List all sessions |

## x402 Payment Flow

1. Client calls `POST /rent`
2. Server returns `402 Payment Required` with payment info
3. Client pays USDC to owner's wallet
4. Client retries with `X-Payment` header
5. Server verifies and creates session
6. Client receives session URL

## Sandbox Security

Rented sessions have:
- ❌ No access to owner's env vars
- ❌ No access to owner's memory/files
- ❌ No access to owner's channels
- ✅ Limited skill allowlist
- ✅ Fresh workspace per session
- ✅ Time-limited execution

## Demo Mode

For testing, use the "Skip payment" link or add header:
```
X-Demo: true
```

## Deployment

### Vercel
```bash
vercel --prod
```

### Railway
```bash
railway up
```

### Docker
```bash
docker build -t agent-rental .
docker run -p 3402:3402 agent-rental
```

## Tech Stack

- Express.js
- x402 Protocol (Coinbase)
- USDC on Base Sepolia

## License

MIT

---

Built with [x402](https://x402.org) | [OpenClaw](https://openclaw.ai)
