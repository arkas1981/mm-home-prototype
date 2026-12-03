import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockQueries: Array<{ sql: string; values: unknown[] }> = [];
let mockClaimChanges = 1;

const mockDb = {
  prepare(sql: string) {
    const runQuery = async (values: unknown[]) => {
      mockQueries.push({ sql, values });
      if (sql.includes("INSERT OR IGNORE") && sql.includes("booking_notifications")) {
        return { meta: { changes: mockClaimChanges } };
      }
      return { meta: { changes: 1 } };
    };
    return {
      bind(...values: unknown[]) {
        return {
          first: async () => null,
          all: async () => ({ results: [], success: true }),
          run: () => runQuery(values),
        };
      },
      first: async () => null,
      all: async () => ({ results: [], success: true }),
      run: () => runQuery([]),
    };
  },
};

vi.mock("cloudflare:workers", () => ({
  env: {
    RESEND_API_KEY: "re_test_mock_key_only",
    DB: mockDb,
  },
}));

import {
  resendPreArrivalEmailManual,
  sendPreArrivalEmail,
  type PreArrivalBookingRow,
} from "@/lib/prearrival-email.server";

const sampleBooking: PreArrivalBookingRow = {
  id: "booking-123",
  code: "MM-TEST01",
  check_in: "2026-12-20",
  check_out: "2026-12-23",
  guests: 4,
  name: "Test Guest",
  email: "guest@example.invalid",
  access_code: "482615",
  checkin_token: "tok-abc-123",
};

describe("Manual pre-arrival email resend", () => {
  beforeEach(() => {
    mockQueries.length = 0;
    mockClaimChanges = 1;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends personalized pre-stay template to current recipient, bypasses booking_notifications guard, and logs provider ID + timestamp", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "re_msg_987654" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await resendPreArrivalEmailManual(sampleBooking);

    expect(result.recipient).toBe("guest@example.invalid");
    expect(result.providerId).toBe("re_msg_987654");
    expect(result.logged).toBe(true);
    expect(Date.parse(result.sentAt)).not.toBeNaN();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    const payload = JSON.parse(String(init?.body)) as {
      to: string[];
      subject: string;
      html: string;
    };
    expect(payload.to).toEqual(["guest@example.invalid"]);
    expect(payload.subject).toContain("MM-TEST01");
    expect(payload.html).toContain("Test Guest");
    expect(payload.html).toContain("/checkin/tok-abc-123");

    // Must NOT touch booking_notifications (preserves automatic schedule & existing records).
    expect(mockQueries.some((q) => q.sql.includes("booking_notifications"))).toBe(false);

    // Must log manual send with provider ID and timestamp.
    const logInsert = mockQueries.find((q) => q.sql.includes("INSERT INTO prearrival_manual_logs"));
    expect(logInsert).toBeDefined();
    expect(logInsert?.values).toContain("re_msg_987654");
    expect(logInsert?.values).toContain("guest@example.invalid");
    expect(logInsert?.values).toContain(result.sentAt);
  });

  it("rejects without calling Resend when access code or check-in token is missing", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(
      resendPreArrivalEmailManual({ ...sampleBooking, access_code: null })
    ).rejects.toThrow(/Access code/i);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces Resend error and does not write a manual send log on provider failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Domain not verified" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(resendPreArrivalEmailManual(sampleBooking)).rejects.toThrow(
      /Resend error \(403\): Domain not verified/
    );

    expect(mockQueries.some((q) => q.sql.includes("INSERT INTO prearrival_manual_logs"))).toBe(
      false
    );
  });

  it("preserves automatic sendPreArrivalEmail already-sent guard via booking_notifications", async () => {
    mockClaimChanges = 0; // Already claimed/sent automatically
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await sendPreArrivalEmail(sampleBooking);

    expect(mockQueries.some((q) => q.sql.includes("booking_notifications"))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});