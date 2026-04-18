# 🎮 Multiplayer Tic-Tac-Toe with Nakama

A production-ready, **server-authoritative** multiplayer Tic-Tac-Toe game built with **Nakama** (backend) and **React + TypeScript** (frontend). All game logic runs on the server — clients cannot cheat.

---

## 📦 Project Structure

```
tictactoe/
├── server/                     # Nakama TypeScript runtime
│   ├── src/
│   │   ├── main.ts             # Module entry — registers handlers & RPCs
│   │   ├── match_handler.ts    # Server-authoritative game logic
│   │   └── rpc_handlers.ts     # Matchmaking RPC functions
│   ├── build/                  # Compiled JS (git-ignored, generated)
│   ├── build.mjs               # esbuild bundler script
│   ├── package.json
│   └── tsconfig.json
│
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Login.tsx       # Username entry screen
│   │   │   ├── Menu.tsx        # Quick Match / Create Room
│   │   │   └── GameBoard.tsx   # Live game board + player cards
│   │   ├── hooks/
│   │   │   └── useNakama.ts    # All Nakama socket/session logic
│   │   ├── types/index.ts      # Shared TypeScript types
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
│
├── docker-compose.yml          # Local dev (Nakama + CockroachDB)
├── docker-compose.prod.yml     # Production deployment
├── Dockerfile.nakama           # Multi-stage build for cloud
├── netlify.toml                # Netlify frontend deployment
└── .github/workflows/deploy.yml
```

---

## 🏗 Architecture & Design Decisions

### Server-Authoritative Model

All game state lives on the Nakama server. The flow for every move is:

```
Client sends MOVE opcode (position: 0-8)
  → Server validates: correct player, correct turn, cell not occupied
  → Server applies move to board
  → Server checks win/draw conditions
  → Server broadcasts GAME_STATE to both clients
  → (if over) Server broadcasts GAME_OVER + records stats
```

Clients **never** mutate game state locally — they only render what the server sends. This prevents all forms of client-side manipulation.

### Nakama Match Lifecycle

| Phase | Handler | Description |
|-------|---------|-------------|
| Create | `matchInit` | Initializes empty board, assigns tick rate = 1/s |
| Join attempt | `matchJoinAttempt` | Rejects if full (≥2) or game over |
| Join | `matchJoin` | Assigns X/O symbols, notifies players, starts game when 2 present |
| Message | `matchLoop` | Validates & processes MOVE messages each tick |
| Leave | `matchLeave` | Awards win by forfeit to remaining player |
| End | `matchTerminate` | Cleanup |

### Matchmaking Strategy

- **Quick Match** (`find_match` RPC): Queries Nakama's match listing API for open matches with exactly 1 player waiting. If found, returns that match ID to join. If none, creates a new match.
- **Create Room** (`create_match` RPC): Creates a fresh match and returns its ID. Player shares the Room ID for a friend to join directly.
- Match labels are updated in real-time (`{"open": true/false, "playerCount": 1/2}`) so the listing query always reflects current state.

### Real-time Communication

Nakama WebSockets carry typed messages via **OpCodes**:

| OpCode | Direction | Purpose |
|--------|-----------|---------|
| `1` MOVE | Client → Server | Player's chosen cell (0–8) |
| `2` GAME_STATE | Server → Client | Full board + whose turn |
| `3` GAME_OVER | Server → Client | Winner / draw / forfeit reason |
| `4` PLAYER_INFO | Server → Client | Your symbol (X/O), opponent name |
| `5` ERROR | Server → Client | Validation errors |
| `6` WAITING | Server → Client | Waiting for second player |

### Disconnect Handling

If a player leaves mid-game, `matchLeave` immediately:
1. Declares the remaining player the winner
2. Broadcasts `GAME_OVER` with `reason: "opponent_disconnected"`
3. Cleans up the presence map

If **both** players leave, the match loop returns `null` on the next tick, terminating the match cleanly.

### Authentication

Players authenticate via **Nakama Device Auth** — a UUID stored in `localStorage` is used as the device ID. This gives persistent identity across sessions without requiring registration. A display name (username) is set at login.

---

## 🚀 Setup & Installation

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Docker](https://www.docker.com/) + Docker Compose
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/tictactoe-nakama.git
cd tictactoe-nakama
```

### 2. Build the Server Bundle

```bash
cd server
npm install
npm run build
# → generates server/build/index.js
cd ..
```

### 3. Start Nakama Locally

```bash
docker compose up -d
```

This starts:
- **CockroachDB** on port `26257`
- **Nakama** on port `7350` (API/WebSocket) and `7351` (admin console)

Wait ~20 seconds for Nakama to finish its DB migration. Check health:

```bash
curl http://localhost:7350/
# Should return 200 OK
```

> **Nakama Console:** http://localhost:7351  
> Default credentials: `admin` / `password`

### 4. Start the Frontend

```bash
cd client
cp .env.example .env.local
# .env.local defaults point to localhost:7350 — no changes needed for local dev
npm install
npm run dev
# → http://localhost:3000
```

### 5. Test Multiplayer

Open **two browser tabs** (or two different browsers) at `http://localhost:3000`:

1. Tab 1: Enter username → **Quick Match**
2. Tab 2: Enter username → **Quick Match**
3. Both tabs should connect and the game begins automatically.

---

## ☁️ Deployment

### Backend — Any Linux VPS (DigitalOcean, AWS EC2, GCP, Hetzner, etc.)

**Minimum spec:** 1 vCPU, 2 GB RAM, Ubuntu 22.04

#### Step 1 — Provision Server

```bash
# SSH into your VPS
ssh root@YOUR_SERVER_IP

# Install Docker
curl -fsSL https://get.docker.com | sh
apt install docker-compose-plugin -y
```

#### Step 2 — Upload Files

From your local machine:

```bash
# Build the server bundle first
cd server && npm run build && cd ..

# Create directory on server
ssh root@YOUR_SERVER_IP "mkdir -p ~/tictactoe/server/build"

# Upload docker compose and server bundle
scp docker-compose.prod.yml root@YOUR_SERVER_IP:~/tictactoe/
scp server/build/index.js   root@YOUR_SERVER_IP:~/tictactoe/server/build/
```

#### Step 3 — Start Nakama

```bash
ssh root@YOUR_SERVER_IP
cd ~/tictactoe
export SERVER_KEY=your_strong_secret_key_here
docker compose -f docker-compose.prod.yml up -d
```

#### Step 4 — Configure Firewall

```bash
# Allow Nakama API/WebSocket port
ufw allow 7350/tcp

# Optionally allow admin console (restrict to your IP only!)
ufw allow from YOUR_IP to any port 7351
```

#### Step 5 — (Optional) SSL with Nginx Reverse Proxy

For HTTPS/WSS, put Nginx in front of Nakama:

```nginx
server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location / {
        proxy_pass         http://localhost:7350;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection "upgrade";
        proxy_set_header   Host $host;
        proxy_read_timeout 3600s;
    }
}
```

Get a free cert: `certbot --nginx -d your-domain.com`

---

### Frontend — Vercel (Recommended)

#### Option A: Vercel CLI

```bash
cd client
npm i -g vercel
vercel

# When prompted, set environment variables:
# VITE_NAKAMA_HOST     → your-server-ip-or-domain.com
# VITE_NAKAMA_PORT     → 7350
# VITE_NAKAMA_USE_SSL  → false (or true if using SSL)
# VITE_NAKAMA_SERVER_KEY → defaultkey (or your custom key)
```

#### Option B: Vercel Dashboard

1. Push the repo to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → import your repo
3. Set **Root Directory** to `client`
4. Add **Environment Variables**:

| Key | Value |
|-----|-------|
| `VITE_NAKAMA_HOST` | `your-server-ip` |
| `VITE_NAKAMA_PORT` | `7350` |
| `VITE_NAKAMA_USE_SSL` | `false` |
| `VITE_NAKAMA_SERVER_KEY` | `defaultkey` |

5. Deploy → your game is live!

#### Option C: Netlify

```bash
cd client
npm run build
# Drag-drop the dist/ folder to netlify.com/drop
```

Or connect via `netlify.toml` (already included at repo root).

---

### Frontend — GitHub Pages

```bash
cd client
npm install
npm run build

# Deploy dist/ to gh-pages branch
npx gh-pages -d dist
```

Add this to `vite.config.ts` first if your repo isn't at the root:
```ts
base: '/your-repo-name/'
```

---

## 🔧 API & Server Configuration

### Nakama Server Config

| Setting | Default | Notes |
|---------|---------|-------|
| `--socket.server_key` | `defaultkey` | **Change in production!** Must match `VITE_NAKAMA_SERVER_KEY` |
| `--session.token_expiry_sec` | `7200` | 2-hour sessions |
| `--runtime.path` | `/nakama/data/modules` | Where your `index.js` bundle lives |
| `--logger.level` | `DEBUG` (dev) / `WARN` (prod) | Log verbosity |

### Environment Variables (Client)

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_NAKAMA_HOST` | Nakama server hostname/IP | `123.45.67.89` or `game.example.com` |
| `VITE_NAKAMA_PORT` | Nakama HTTP/WS port | `7350` |
| `VITE_NAKAMA_USE_SSL` | Use WSS instead of WS | `true` (with SSL cert) |
| `VITE_NAKAMA_SERVER_KEY` | Must match Nakama's `--socket.server_key` | `defaultkey` |

### Registered RPC Functions

| RPC ID | Auth Required | Description |
|--------|---------------|-------------|
| `find_match` | ✅ | Find open match or create new one |
| `create_match` | ✅ | Create a new private match room |

### Match Handler Name

```
"tictactoe"
```
Registered in `main.ts` and used by both RPC handlers to create authoritative matches.

---

## 🧪 Testing Multiplayer Functionality

### Local Testing (Two Tabs)

```bash
# Terminal 1 — start backend
docker compose up

# Terminal 2 — start frontend
cd client && npm run dev

# Browser: open http://localhost:3000 in TWO tabs
# Tab 1: Enter "Player1" → Quick Match
# Tab 2: Enter "Player2" → Quick Match
# → Game starts automatically in both tabs
```

### Testing Room-Based Join

```bash
# Tab 1: Enter username → "Create Room" → copy the Room ID shown
# Tab 2: Enter username → "Quick Match"
# → Tab 2 finds Tab 1's open room and joins it
```

### Testing Disconnect Handling

1. Start a game with 2 players
2. Close one browser tab mid-game
3. The remaining player's tab should show "Opponent disconnected — You win!"

### Nakama Console (Debug)

Open http://localhost:7351 (admin/password) to:
- View active matches under **Matches**
- Inspect connected clients under **Status**
- See server logs in real-time
- Manually run API calls

### curl — Test RPC directly

```bash
# 1. Get an auth token (device auth)
curl -X POST http://localhost:7350/v2/account/authenticate/device \
  -u "defaultkey:" \
  -H "Content-Type: application/json" \
  -d '{"id":"test-device-001","create":true,"username":"testplayer"}'
# → copy the "token" from the response

# 2. Call find_match RPC
curl -X GET http://localhost:7350/v2/rpc/find_match \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
# → returns {"matchId": "..."}
```

---

## 🐛 Troubleshooting

| Problem | Fix |
|---------|-----|
| "Login failed" | Check Nakama is running: `curl http://localhost:7350/` |
| Game board never loads | Check browser console for WebSocket errors |
| Both players see "Waiting" | Both joined different matches — use "Quick Match" on both |
| Nakama container exits | Wait longer for CockroachDB healthcheck, run `docker compose logs nakama` |
| Port 7350 refused | Check firewall: `ufw allow 7350/tcp` |

---

## 📄 License

MIT — free to use, modify, and deploy.
