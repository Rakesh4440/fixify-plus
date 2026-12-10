# Fixify+ web app

React 19 + Vite 7 + Tailwind CSS 4 single-page app for Fixify+. See the [root README](../README.md) for features, architecture and deployment.

```bash
npm install
cp .env.example .env   # point VITE_API_URL at the backend /api
npm run dev            # http://localhost:5173
npm run build          # production build in dist/
npm run lint
```

## Layout

| Folder | Contents |
| --- | --- |
| `src/components/ui` | Design-system primitives: buttons, modal, confirm dialog, stat card, badges, avatar, skeletons |
| `src/components/layout` | Navbar, footer, notification bell, app shell |
| `src/components/auth` | `ProtectedRoute` (role-aware guard), `GuestOnly`, auth page shell, password field with strength meter |
| `src/components/ai` | Floating assistant, review summary, smart replies |
| `src/components/charts` | Accessible column and bar charts with a table view |
| `src/context` | `AuthContext` (session, roles, cross-tab sync) and `ThemeContext` (dark mode) |
| `src/pages` | Public pages, auth pages and `dashboard/*` |
| `src/services` | `api.js` fetch wrapper, session storage, Socket.io client, AI client |

Route guards only shape the UI. Every permission is also enforced by the API.
