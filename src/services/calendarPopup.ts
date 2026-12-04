// Browser-side calendar OAuth trust boundary; independent of Firebase.
export function calendarServiceBase(raw: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Invalid calendar service URL."); }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol === "https:" || (loopback && url.protocol === "http:"))) {
    throw new Error("Calendar service requires HTTPS (except a local emulator).");
  }
  return url.href.replace(/\/+$/, "");
}

export function checkedCalendarAuthorization(raw: string, base: string) {
  const expectedCallback = calendarServiceBase(base) + "/oauth/callback";
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Invalid Google authorization URL."); }
  if (url.origin !== "https://accounts.google.com" ||
      url.username || url.password || url.hash ||
      url.pathname !== "/o/oauth2/v2/auth" ||
      url.searchParams.getAll("redirect_uri").length !== 1 ||
      url.searchParams.get("redirect_uri") !== expectedCallback) {
    throw new Error("Google authorization callback does not match the configured calendar service.");
  }
  return { url: url.href, origin: new URL(expectedCallback).origin };
}

export function isExpectedCalendarMessage(
  event: Pick<MessageEvent, "origin" | "source" | "data">,
  popup: Window,
  origin: string
): boolean {
  return event.origin === origin && event.source === popup &&
    event.data?.type === "google-calendar-connected";
}

// Ignore unrelated messages; only the expected popup can finish the attempt.
// The caller still needs to query authenticated server status.
export function waitForCalendarPopup(popup: Window, origin: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    let poll: ReturnType<typeof setInterval>;
    const finish = (error?: Error) => {
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener("message", onMessage);
      signal.removeEventListener("abort", onAbort);
      if (error) reject(error); else resolve();
    };
    const onMessage = (event: MessageEvent) => {
      if (isExpectedCalendarMessage(event, popup, origin)) finish();
    };
    const onAbort = () => finish(new Error("Calendar connection cancelled."));
    if (signal.aborted) { reject(new Error("Calendar connection cancelled.")); return; }
    window.addEventListener("message", onMessage);
    signal.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => finish(new Error("Calendar connection timed out. Please try again.")), 5 * 60 * 1000);
    poll = setInterval(() => {
      if (popup.closed) finish(new Error("Calendar connection window closed before confirmation."));
    }, 500);
  });
}
