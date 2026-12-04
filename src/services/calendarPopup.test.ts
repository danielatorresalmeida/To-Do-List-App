import { describe, expect, it, vi } from "vitest";
import { calendarServiceBase, checkedCalendarAuthorization, isExpectedCalendarMessage, waitForCalendarPopup } from "./calendarPopup";

const base = "https://calendar.example.invalid/api";
const callback = base + "/oauth/callback";
const authorization = (redirect = callback) =>
  "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ redirect_uri: redirect, state: "synthetic" });
const popup = { closed: false } as Window;
const origin = new URL(base).origin;
const message = { origin, source: popup, data: { type: "google-calendar-connected" } };

describe("calendar popup trust", () => {
  it("accepts HTTPS, trims trailing slashes and allows HTTP loopback only", () => {
    expect(calendarServiceBase(base + "/")).toBe(base);
    expect(calendarServiceBase("http://localhost:5001/project/api")).toContain("localhost");
    for (const invalid of ["http://calendar.example.invalid/api","javascript:alert(1)","https://user@calendar.example.invalid/api",
      base + "?query=x", base + "#x"]) expect(() => calendarServiceBase(invalid)).toThrow();
  });
  it("requires Google's exact authorization endpoint and the configured callback", () => {
    expect(checkedCalendarAuthorization(authorization(), base).origin).toBe(origin);
    for (const url of [authorization("https://other.invalid/api/oauth/callback"),
      authorization().replace("accounts.google.com", "accounts.google.com.other.invalid"),
      authorization().replace("/o/oauth2/v2/auth","/other"),
      authorization() + "&redirect_uri=" + encodeURIComponent(callback)]) {
      expect(() => checkedCalendarAuthorization(url, base)).toThrow();
    }
  });
  it("requires both expected origin and window identity, not only the message type", () => {
    expect(isExpectedCalendarMessage(message, popup, origin)).toBe(true);
    expect(isExpectedCalendarMessage({...message, origin:"https://other.invalid"}, popup, origin)).toBe(false);
    expect(isExpectedCalendarMessage({...message, source:{} as Window}, popup, origin)).toBe(false);
    expect(isExpectedCalendarMessage({...message, data:null}, popup, origin)).toBe(false);
    expect(isExpectedCalendarMessage({...message, data:{type:"unrelated"}}, popup, origin)).toBe(false);
  });
  it("ignores an unrelated message without consuming the listener and cleans up on success", async () => {
    vi.useFakeTimers();
    const host = new EventTarget();
    vi.stubGlobal("window", host);
    const remove = vi.spyOn(host,"removeEventListener");
    try {
      const result = waitForCalendarPopup(popup, origin, new AbortController().signal);
      const send = (payload: object) => host.dispatchEvent(Object.assign(new Event("message"), payload));
      send({...message, origin:"https://unrelated.invalid"});
      expect(remove).not.toHaveBeenCalled();
      send(message);
      await expect(result).resolves.toBeUndefined();
      expect(remove).toHaveBeenCalledWith("message",expect.any(Function));
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });
  it("removes pending listeners on abort or timeout", async () => {
    vi.useFakeTimers();
    const host = new EventTarget();
    vi.stubGlobal("window", host);
    const remove = vi.spyOn(host,"removeEventListener");
    try {
      const controller = new AbortController();
      const cancelled = waitForCalendarPopup(popup, origin, controller.signal);
      const cancellation = expect(cancelled).rejects.toThrow("cancelled");
      controller.abort();
      await cancellation;
      const timed = waitForCalendarPopup(popup, origin, new AbortController().signal);
      const timeout = expect(timed).rejects.toThrow("timed out");
      await vi.advanceTimersByTimeAsync(300000);
      await timeout;
      expect(remove).toHaveBeenCalledTimes(2);
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });
});
