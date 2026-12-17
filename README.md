# AgriSense UI

FR-01 uses React, JavaScript and Vite. Run these commands in agrisense-ui with Node 22.12+ or a newer supported Node release and npm. Skip npm ci when dependencies are already installed.

```sh
npm ci
npm run dev
```

Open http://localhost:5173 with Spring Boot running on port 8080. Copy .env.example to .env.local to change VITE_API_BASE_URL and restart Vite. VITE_ variables are public. Keep secrets out of them.

## Routes and API

The root route sends visitors to /login or /dashboard. /login and /register are public to signed-out users. /dashboard and /profile require a session. /unauthorized shows access denied. Other paths show a 404. Configure production hosting to serve index.html for frontend routes.

The shared Axios client calls POST /auth/register, POST /auth/login and GET /users/me under http://localhost:8080/api/v1. Registration sends firstName, lastName, email, mobileNumber and password. The local OpenAPI schema accepts 10–15 digits. Passwords require at least eight characters and at most 72 UTF-8 bytes. Login returns a bearer JWT and expiresIn in seconds. Profile data is loaded after login and on refresh. Dashboard metrics and future menu items are unavailable until their APIs exist.

If preflight fails, configure Spring Security CORS before authentication. Allow the exact frontend origin http://localhost:5173, GET and POST, Authorization and Content-Type, and allow OPTIONS preflight without a bearer token.

## Session behavior

For development, sessionStorage keeps the token across reloads in the same tab. JavaScript running through an XSS vulnerability could read it. Avoid injecting untrusted HTML. Logout removes the local session only. It does not revoke the JWT. There is no refresh endpoint. The client uses the earlier of the JWT expiry and expiresIn. Spring Security validates the signature and permissions.

## Checks

- npm run lint runs ESLint and Oxlint.
- npm run test runs Vitest once with jsdom, React Testing Library and mocked Axios responses.
- npm run build outputs dist.

For a live check with a disposable backend account, open /profile while signed out, log in, verify the profile, reload and log out. Check the navigation drawer at widths up to 800px and desktop collapse above 800px.

## Source

- src/App.jsx contains routing and guards.
- src/api/client.js contains requests and session storage.
- src/features/auth contains the shared form, validation, context and hook.
- src/features/Overview.jsx contains the dashboard and read-only profile.
- src/components contains the brand and responsive layout.
- src/theme.js and src/index.css define shared styles.
