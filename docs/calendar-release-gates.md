# Calendar integration release gates

The draft security changes do not modify any deployed Firebase project, Google account, OAuth credentials or user task data.

## Server and popup

- Configure the exact HTTPS callback in Google Cloud and in `GOOGLE_OAUTH_REDIRECT_URI`. The client checks that it matches `VITE_FUNCTIONS_BASE_URL` plus `/oauth/callback`. For a custom callback on a different origin, design and review an explicit client configuration before enabling it.
- Configure `CALENDAR_APP_ORIGINS` with exact origins; GitHub Pages origins do not include repository paths. The browser checks both popup identity and callback origin, and confirms authenticated server status before displaying success.
- A callback closes or times out cleanly; verify actual provider behavior, including popup blocking and cross-origin opener policies, in an approved test environment.
- Client-only mode requires reauthentication of the existing Google-linked Firebase user. Other account types need configured server mode, not silent account switching. Old unbound session tokens require reconnection. Browser tokens are scoped to a UID and cleared on logout; session storage is still readable by scripts in the same origin and is not equivalent to a secure backend credential store.

## Firestore deployment blocker

The repository's firebase.json currently declares only Functions. Deployed Firestore rules have not been inspected. The server uses Admin SDK collections `calendarAuthStates` and `calendarTokens`; no client should directly read, list, create, update or delete either collection. Check the actual Firebase project and other applications that might share it before modifying rules.

The intended rule fragment, for review in the existing ruleset (not a deployable complete ruleset), is:

```
match /calendarAuthStates/{document=**} {
  allow read, write: if false;
}
match /calendarTokens/{document=**} {
  allow read, write: if false;
}
```

A matching permissive wildcard elsewhere can still grant access; verify the entire ruleset. Test anonymous and authenticated users, cross-user access and all operation types in the emulator. Verify that trusted server operations still work. Do not copy credentials into test fixtures or deploy rules without approval.

## Browser task data is separate from authentication

The existing task list uses the shared browser-local `tasks` key, and the auto-sync preference is also shared. Signing out clears the calendar credential, not stored tasks. Routes currently allow access to the browser-local demonstration. This is not a multi-user isolation boundary. Do not advertise authenticated per-user task persistence, or enable this for multiple real users on a shared browser, before deciding how existing local tasks are assigned or exported.

A future change should partition storage by UID, retain legacy data without automatically assigning it to an account, require an explicit import decision, scope auto-sync preferences, cancel stale in-flight synchronizations on identity changes and test sign-in/sign-out/account-switch scenarios. Do not delete, move or sync existing real tasks as part of this draft.

The CI suite uses synthetic fixtures and mocked messages/storage. A successful build or test run is not evidence that production credentials, Firestore authorization, real OAuth or token revocation have been validated.
