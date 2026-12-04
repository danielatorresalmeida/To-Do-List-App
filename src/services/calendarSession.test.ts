import { describe, expect, it } from "vitest";
import { CALENDAR_TOKEN_KEY, readCalendarSession, writeCalendarSession } from "./calendarSession";

function storage() {
  const values = new Map<string,string>();
  return {
    getItem: (key:string) => values.get(key) ?? null,
    setItem: (key:string,value:string) => { values.set(key,value); },
    removeItem: (key:string) => { values.delete(key); }
  };
}

describe("browser calendar session", () => {
  it("only exposes credentials to the owning UID", () => {
    const s = storage();
    expect(writeCalendarSession(s,"fixture-a","synthetic-token")).toBe(true);
    expect(readCalendarSession(s,"fixture-a")).toBe("synthetic-token");
    expect(readCalendarSession(s,"fixture-b")).toBeNull();
    expect(readCalendarSession(s,null)).toBeNull();
  });
  it("refuses legacy raw tokens and invalid records", () => {
    const s = storage();
    for (const raw of ["old-token", "null", '{"uid":"fixture-a","token":1}', '{"token":"synthetic"}']) {
      s.setItem(CALENDAR_TOKEN_KEY,raw);
      expect(readCalendarSession(s,"fixture-a")).toBeNull();
    }
  });
  it("clears the credential when signing out", () => {
    const s = storage();
    writeCalendarSession(s,"fixture-a","synthetic-token");
    expect(writeCalendarSession(s,null,null)).toBe(true);
    expect(s.getItem(CALENDAR_TOKEN_KEY)).toBeNull();
  });
  it("handles denied session storage without leaking or fabricating a token", () => {
    const fail = () => { throw Error("synthetic denied storage"); };
    expect(readCalendarSession({getItem:fail},"fixture-a")).toBeNull();
    expect(writeCalendarSession({setItem:fail,removeItem:fail},"fixture-a","synthetic-token")).toBe(false);
  });
});
