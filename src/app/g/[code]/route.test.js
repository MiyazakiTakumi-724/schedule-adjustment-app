import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, fakeHeaders } from "@/test/fakes";

vi.mock("next/headers", () => ({ cookies: async () => ({}), headers: async () => fakeHeaders }));
vi.mock("@/lib/prisma", async () => ({ prisma: (await import("@/test/fakes")).fakePrisma }));

const { GET } = await import("./route");
const { hashGuestCode, normalizeGuestCode } = await import("@/lib/guestCode");

const makeRequest = (code) => new Request(`https://example.com/g/${code}`);
const makeParams = (code) => ({ params: Promise.resolve({ code }) });

beforeEach(() => {
  fakeDb.reset({
    events: [
      {
        id: "ev1",
        token: "token-ev1",
        title: "忘年会",
        rangeStart: "2026-12-01",
        rangeEnd: "2026-12-31",
        askTimeOfDay: false,
        createdAt: new Date("2026-11-01T00:00:00Z"),
      },
    ],
    members: [
      {
        id: "m1",
        eventId: "ev1",
        name: "たくみ",
        guestCodeHash: hashGuestCode(normalizeGuestCode("AAAAA-22222")),
        submitted: false,
        createdAt: new Date("2026-11-01T00:00:00Z"),
      },
    ],
  });
  fakeHeaders.set("x-forwarded-for", "203.0.113.5");
});

describe("GET /g/[code]", () => {
  it("sets the member cookie and redirects to the event page with no-store cache", async () => {
    const res = await GET(makeRequest("aaaaa-22222"), makeParams("aaaaa-22222"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://example.com/s/token-ev1");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.cookies.get("m_ev1")?.value).toBe("AAAAA22222");
  });

  it("redirects invalid codes to home without setting cookies", async () => {
    const res = await GET(makeRequest("BBBBB-33333"), makeParams("BBBBB-33333"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://example.com/?code=invalid");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.cookies.getAll()).toHaveLength(0);
  });

  it("locks out after 10 invalid code requests from the same IP", async () => {
    for (let i = 0; i < 10; i++) {
      await GET(makeRequest("BBBBB-33333"), makeParams("BBBBB-33333"));
    }
    const blocked = await GET(makeRequest("AAAAA-22222"), makeParams("AAAAA-22222"));
    expect(blocked.headers.get("location")).toBe("https://example.com/?code=invalid");
    expect(blocked.cookies.get("m_ev1")).toBeUndefined();
  });
});
