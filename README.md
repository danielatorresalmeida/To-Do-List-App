# To-Do List App

A task management web application built with **React, TypeScript, Firebase and Vite**, combining personal task organisation with authentication and Google Calendar integration.

The project explores a complete front-end application flow — from onboarding and authentication to task management, calendar views and external service integration.

## 🌐 Live Demo

[View the live application](https://danielatorresalmeida.github.io/To-Do-List-App/)

## 📸 Application Preview

### Home

![To-Do List App home screen](docs/screenshots/home.png)

### Tasks

![To-Do List App tasks screen](docs/screenshots/tasks.png)

### Calendar

![To-Do List App calendar screen](docs/screenshots/calendar.png)

---

## ✨ Highlights

- ✅ Create, organise and manage personal tasks
- 📅 Calendar-based task planning
- 🔄 Google Calendar integration
- 🔐 Firebase authentication
- 🌐 Email/password, Google and Apple sign-in
- 🧭 Multi-page navigation with React Router
- 🧪 Automated tests with Vitest
- 🔒 Local secret-scanning guardrails
- 🚀 Automated deployment with GitHub Actions

## 🛠️ Tech Stack

**Front-end**
- React
- TypeScript
- Vite
- React Router

**Backend & services**
- Firebase Authentication
- Firebase Cloud Functions
- Google Calendar API

**Quality & tooling**
- Vitest
- GitHub Actions
- Git hooks and secret scanning

## 📱 Application Flow

The application includes dedicated screens for:

- onboarding
- sign in and registration
- account verification
- home dashboard
- task management
- task details
- calendar
- settings

## 🚀 Getting Started

Clone the repository and install the dependencies:

```bash
git clone https://github.com/danielatorresalmeida/To-Do-List-App.git
cd To-Do-List-App
npm install
npm run dev
```

For Firebase authentication and Google Calendar integration, copy `.env.example` to `.env` and provide the required configuration values.

To create a production build:

```bash
npm run build
```

## 🧪 Testing

Run the test suite with:

```bash
npm test
```

For watch mode during development:

```bash
npm run test:watch
```

---

## Google Calendar sync (Firebase Cloud Functions)

**Pending security update (PR #2):** Before deploying the hardened backend, configure `GOOGLE_OAUTH_REDIRECT_URI` to the exact callback URI registered with Google, including the function path; configure `CALENDAR_APP_ORIGINS` as a comma-separated list of exact frontend origins (scheme, hostname and optional port, no path or trailing slash). For example, the GitHub Pages site origin is `https://danielatorresalmeida.github.io`. HTTP origins and callback URLs are allowed only on loopback with `FUNCTIONS_EMULATOR=true`. Do not trust a request Host or forwarded protocol header for callback configuration. Missing or invalid settings prevent completing OAuth. Confirm frontend popup message validation and actual deployed Firestore rules separately. No Firebase changes are made by this PR.
1. Create a Google Cloud OAuth client (Web) and enable the Google Calendar API for the project.
2. Set Cloud Functions env vars (either process envs or Firebase config):
   - `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET`
   - or `firebase functions:config:set google.oauth_client_id="..." google.oauth_client_secret="..."`
3. Add your redirect URI to the OAuth client:
   - `https://<region>-<project-id>.cloudfunctions.net/api/oauth/callback`
   - For local emulators: `http://localhost:5001/<project-id>/us-central1/api/oauth/callback`
4. In your Vite `.env`, set:
   - `VITE_FUNCTIONS_BASE_URL=https://<region>-<project-id>.cloudfunctions.net/api`

## Fixing Google sign-in misconfiguration
If you see "Google sign-in is misconfigured in Firebase", verify these in order:
1. Firebase Authentication:
   - Enable **Google** in `Authentication > Sign-in method`.
2. OAuth consent + OAuth client in Google Cloud:
   - The OAuth client belongs to the same Firebase project.
   - Your OAuth consent screen is configured and published for your test users.
3. Authorized domains in Firebase:
   - Add your app domain in `Authentication > Settings > Authorized domains`.
   - For local dev, ensure `localhost` is present.
4. App Firebase web config:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - Restart the dev server after editing `.env`.
5. If it still fails:
   - Check browser popup blockers.
   - Confirm the browser URL domain exactly matches an authorized domain.

## Enabling Apple sign-in in Firebase
1. In Firebase `Authentication > Sign-in method`, enable **Apple**.
2. In Apple Developer:
   - Create/confirm a Service ID for web sign-in.
   - Configure Sign in with Apple and return URL from Firebase.
   - Create a Sign in with Apple key (Key ID + private key file), and note Team ID.
3. Back in Firebase Apple provider config:
   - Fill Service ID, Team ID, Key ID, and private key.
4. Add your app domain to Firebase authorized domains.
5. Test Apple sign-in in your app.

## Secret-safety guardrails
1. Install local Git hooks once:
   - `npm run hooks:install`
2. Run a full secret scan manually any time:
   - `npm run secrets:scan`
3. Pre-commit automatically scans staged files and blocks commits that contain:
   - Google API keys
   - Google OAuth client secrets/IDs
   - Google OAuth secret assignments
   - Private key blocks

## Responding to Google API key public exposure alerts
If Google Cloud sends a "publicly accessible API key" alert:
1. Decide if the key is expected to be public:
   - Firebase Web API keys are client identifiers, so they are visible in browser apps.
2. Restrict the key in Google Cloud Console (`APIs & Services > Credentials`):
   - Application restrictions: **HTTP referrers (web sites)**
   - Allowed referrers: your production domain(s) and localhost dev URLs only.
   - API restrictions: limit to Firebase/Auth APIs your app uses.
3. Rotate compromised keys:
   - Create a new key with restrictions.
   - Update local `.env` (never commit `.env`).
   - Redeploy.
   - Delete the old key.
4. Verify no sensitive credentials are tracked:
   - `git ls-files .env` should return nothing.
   - `npm run secrets:scan` should pass.
