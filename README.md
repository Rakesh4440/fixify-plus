# Fixify+ — AI-powered marketplace for local services & rentals

Fixify+ connects people with nearby **service providers** (plumbers, electricians, cleaners, tutors…) and lets neighbours **rent out items** (bikes, cameras, tools). Customers search, chat, book and review. Providers manage listings and booking requests. Admins moderate the whole platform.

**Live demo:** [fixify-plus.vercel.app](https://fixify-plus.vercel.app) · **API:** [fixify-plus-api.onrender.com](https://fixify-plus-api.onrender.com/api/health)

> The API runs on Render's free tier, so the first request after a period of inactivity can take ~30–50 s while the server wakes up.

---

## Highlights

| Area | What's inside |
| --- | --- |
| **Authentication** | Email + password (bcrypt, 12 rounds), Google OAuth, password strength meter, forgot/reset password with one-time hashed tokens, account lockout after 5 failed attempts, "sign out of all devices", change password |
| **Authorization** | Role-based access control (customer / provider / admin) enforced on **every** API route and mirrored in the UI with route guards and a 403 page. Tokens are revoked instantly when a user is suspended, changes their password or signs out everywhere |
| **AI (Google Gemini)** | Conversational assistant, natural-language smart search, AI listing writer, review summaries and smart chat replies. Every AI feature has a rule-based fallback, so the app works without an API key |
| **Marketplace** | Listings with photos (Cloudinary), categories, filters, sorting, "near me" geolocation search, favourites, reviews and ratings, reporting, WhatsApp and call buttons |
| **Bookings** | Request → accept/reject → complete flow with a server-enforced state machine, payment status, and real-time notifications |
| **Real-time** | Socket.io chat and notifications over authenticated sockets, with a typing indicator and unread counts |
| **Dashboards** | Role-aware dashboard (overview, listings, bookings, messages, saved) and an admin console with charts, user management and moderation |
| **UI / UX** | Tailwind CSS v4 design system, dark mode, responsive layout, skeleton loaders, toasts, accessible charts with a table view, route-level code splitting |
| **Quality** | Zod validation, Helmet, rate limiting (global, auth and AI), centralized error handling, 25 API integration tests on an in-memory MongoDB, Docker |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React 19 SPA · Vercel"]
    UI["Pages & components<br/>Tailwind v4"] --> Ctx["AuthContext<br/>route guards"]
    Ctx --> API["api.js (fetch)"]
    Ctx --> WS["socket.io-client"]
  end

  subgraph Server["Express API · Render"]
    MW["helmet · CORS · rate limits<br/>zod validation"] --> Auth["requireAuth<br/>authorize(roles)"]
    Auth --> Routes["/auth /listings /bookings<br/>/conversations /notifications<br/>/admin /ai"]
    Routes --> AISvc["AI service<br/>Gemini + fallbacks"]
    IO["Socket.io<br/>JWT handshake"]
  end

  API -- "HTTPS + Bearer JWT" --> MW
  WS -- "WebSocket + JWT" --> IO
  Routes --> DB[("MongoDB Atlas")]
  IO --> DB
  AISvc -- "server-side only" --> Gemini["Google Gemini API"]
  Routes --> Cloud["Cloudinary"]
```

The Gemini API key lives **only on the server**. The browser never sees it.

### Tech stack

- **Frontend:** React 19, Vite 7, React Router 7, Tailwind CSS 4, lucide-react icons, sonner toasts, socket.io-client
- **Backend:** Node 20+, Express 4, Mongoose 8, Socket.io 4, Passport (Google OAuth), JWT, bcrypt, zod, helmet, express-rate-limit, Nodemailer, Cloudinary
- **AI:** Google Gemini REST API (`gemini-3.5-flash-lite` by default) in JSON mode
- **Testing:** Node's built-in test runner, Supertest, mongodb-memory-server

---

## Roles & permissions

| Action | Guest | Customer | Provider | Admin |
| --- | :-: | :-: | :-: | :-: |
| Browse, search, use the AI assistant | ✅ | ✅ | ✅ | ✅ |
| Save favourites, chat, book, review, report | — | ✅ | ✅ | ✅ |
| Create listings, use the AI listing writer | — | upgrade ¹ | ✅ | ✅ |
| Edit / delete a listing | — | — | own only | any |
| Accept / reject / complete a booking | — | — | own listings | any |
| Cancel a booking | — | own requests | own listings | any |
| Verify listings, hide reviews, handle reports | — | — | — | ✅ |
| Change roles, suspend or delete users | — | — | — | ✅ (not themselves) |

¹ A customer can become a provider in one click from **Post a listing**. Self-registration can only create customer or provider accounts, never admins.

Some rules go beyond roles:

- You can't review, report, book or chat on your own listing.
- Hidden reviews and the provider's email are shown only to the owner and admins.
- Booking status changes follow a state machine. For example, a provider can accept a booking only while it is `pending`.
- Suspending a user or changing their password bumps a token version, which invalidates every JWT they hold immediately.

---

## AI features

All AI endpoints live under `/api/ai`, are rate-limited separately, and return `ai: false` with a heuristic answer when Gemini isn't configured or is unavailable.

| Feature | Where | What it does |
| --- | --- | --- |
| **Fixify Assistant** | Floating ✨ button on every page | Describe a problem ("my kitchen sink is leaking") and get advice, an urgency level and matching listings from the database. Gemini can only recommend listings that actually exist. |
| **Smart search** | "Ask AI" tab on the home page | Turns natural language ("cheap bike rental in Pune under 300") into structured filters (type, category, city, price, sort). |
| **AI listing writer** | Post / edit listing form | Writes a title, description, tags and a price hint from a few keywords. |
| **Review summary** | Listing detail page | Summarises reviews into a short verdict with pros, cons and sentiment. The result is cached until a new review arrives. |
| **Smart replies** | Chat | Suggests three short, context-aware replies to the last message. |

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- A MongoDB Atlas connection string (or use the in-memory demo below)
- Optional: a [Gemini API key](https://aistudio.google.com/apikey), Cloudinary, Google OAuth credentials and SMTP

### Quick start (no database needed)

```bash
# Terminal 1: API on an in-memory MongoDB with demo data
cd backend
npm install
npm run dev:demo

# Terminal 2: web app
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:5000/api
npm run dev
```

Open http://localhost:5173. The first `dev:demo` run downloads a MongoDB binary (~600 MB) for the in-memory database.

### Demo accounts

These are created by `npm run seed` (and by `npm run dev:demo`):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fixify.local` | `Admin@1234` |
| Provider | `provider@fixify.local` | `Provider@1234` |
| Customer | `user@fixify.local` | `User@1234` |

Set `VITE_SHOW_DEMO_LOGIN=true` in the frontend to show one-click customer and provider demo buttons on the login page. Admin is never offered as a one-click login.

With `NODE_ENV=production`, `npm run seed` refuses to create the admin account with the public password above. Set `SEED_ADMIN_PASSWORD` (12+ characters) to seed a live demo.

### With your own MongoDB

```bash
cd backend
cp .env.example .env   # fill in MONGO_URI and JWT_SECRET at minimum
npm run seed           # optional demo data
npm run dev
```

### Tests

```bash
cd backend
npm test
```

The suite spins up an in-memory MongoDB and covers registration and login, lockout, password reset, token revocation, RBAC on listings and admin routes, the booking state machine, search, and the AI fallbacks.

### Docker

```bash
JWT_SECRET=$(openssl rand -hex 32) docker-compose up --build
```

This starts the frontend at http://localhost:8080, the API at http://localhost:5000 and MongoDB at mongodb://localhost:27017.

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | :-: | --- |
| `MONGO_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Long random string. The server refuses to start without it |
| `JWT_EXPIRES_IN` | | Token lifetime (default `7d`) |
| `NODE_ENV` | | Set to `production` on Render, which hides internal error details |
| `CORS_ORIGIN` | ✅ | Comma-separated allowed origins, e.g. `https://fixify-plus.vercel.app` |
| `FRONTEND_URL` | ✅ | Used for OAuth and password-reset redirects |
| `ALLOW_VERCEL_PREVIEWS` | | `true` also allows `fixify-plus-*.vercel.app` preview deployments |
| `GEMINI_API_KEY` | | Enables Gemini. Without it the AI features use fallbacks |
| `GEMINI_MODEL` | | Defaults to `gemini-3.5-flash-lite` |
| `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_MAX` | | Requests per 15 minutes per IP (defaults 300 / 20 / 40) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | | Image uploads |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | | Google sign-in. The button appears only when these are set |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | | Password-reset and booking emails. Without SMTP in development, reset links are printed to the console |
| `SEED_ADMIN_PASSWORD` | | Admin password used by `npm run seed` in production |

### Frontend (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Backend base URL ending in `/api` |
| `VITE_SHOW_DEMO_LOGIN` | `true` shows demo-login buttons |

---

## Deployment

### Backend on Render

1. **Root directory** `backend`, **build** `npm ci`, **start** `npm start`.
2. Set the environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN=https://fixify-plus.vercel.app`, `FRONTEND_URL=https://fixify-plus.vercel.app`, `GEMINI_API_KEY`, plus Cloudinary, Google and SMTP if you use them.
3. For Google sign-in, set `GOOGLE_CALLBACK_URL=https://fixify-plus-api.onrender.com/api/auth/google/callback` and add the same URL in the Google Cloud console.
4. Health check path: `/api/health`.

On boot, a one-time migration promotes existing users who own listings to the `provider` role, so older accounts keep working.

### Frontend on Vercel

1. **Root directory** `frontend`, framework preset **Vite**.
2. Set `VITE_API_URL=https://fixify-plus-api.onrender.com/api`.
3. `vercel.json` rewrites all routes to `index.html` for client-side routing.

---

## API overview

| Module | Endpoints |
| --- | --- |
| `/api/auth` | `register`, `login`, `me` (GET/PATCH), `change-password`, `logout-all`, `become-provider`, `forgot-password`, `reset-password`, `providers`, `google`, `favorites/:listingId` |
| `/api/listings` | list and search (filters, sort, near-me), `suggestions`, `categories`, `stats`, `mine`, `saved`, CRUD, `/:id/reviews`, `/:id/report` |
| `/api/bookings` | create, `mine`, `/:id/status`, `listing/:listingId` |
| `/api/conversations` | list, start, messages (REST plus Socket.io) |
| `/api/notifications` | list, `/:id/read`, `read-all`, delete |
| `/api/admin` | `stats`, `users`, `listings`, `reports`, `reviews` (admin only) |
| `/api/ai` | `status`, `assistant`, `smart-search`, `listing-description`, `listings/:id/review-summary`, `chat-replies` |

Errors have a consistent shape: `{ message, code, errors?: [{ field, message }] }`.

---

## Project structure

```text
fixify-plus/
├── backend/
│   ├── scripts/dev-demo.js        # in-memory MongoDB + seed for local demos
│   ├── src/
│   │   ├── app.js                 # Express app (helmet, CORS, routes)
│   │   ├── server.js              # HTTP + Socket.io bootstrap
│   │   ├── socket.js              # authenticated real-time layer
│   │   ├── middleware/            # auth, validate (zod), rate limits, errors
│   │   ├── models/                # User, Listing, Booking, Conversation, …
│   │   ├── routes/                # auth, listings, bookings, admin, ai, …
│   │   └── services/ai/           # Gemini client + heuristic fallbacks
│   └── tests/api.test.js
└── frontend/
    └── src/
        ├── components/            # ui kit, layout, auth, listings, chat, ai, charts
        ├── context/               # AuthContext, ThemeContext
        ├── pages/                 # public pages, auth pages, dashboard/*
        ├── services/              # api, session, socket, ai clients
        └── lib/                   # formatting and helpers
```
