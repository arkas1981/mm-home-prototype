import { createServerFn } from "@tanstack/react-start";
import { getDB } from "./d1.server";
import type {
  ManualPreArrivalLogRow,
  PreArrivalBookingRow,
} from "./prearrival-email.server";

type BookingLookupRow = PreArrivalBookingRow & {
  status: string;
};

export type AdminResendPreArrivalResponse =
  | {
      ok: true;
      recipient: string;
      providerId: string;
      sentAt: string;
      logged: boolean;
    }
  | {
      ok: false;
      error:
        | "invalid"
        | "not_found"
        | "booking_cancelled"
        | "missing_email"
        | "missing_access_code"
        | "provider_error";
      message: string;
    };

export type AdminPreArrivalStatusResponse = {
  autoSent: boolean;
  manualLogs: ManualPreArrivalLogRow[];
};

async function requireAdmin() {
  const { requireAdminSession } = await import("./admin-auth.server");
  await requireAdminSession();
}

export const adminPreArrivalStatusD1 = createServerFn({
  method: "POST",
})
  .inputValidator((data: { bookingId: string }) => data)
  .handler(async ({ data }): Promise<AdminPreArrivalStatusResponse> => {
    await requireAdmin();

    const bookingId = (data.bookingId ?? "").trim();
    if (!bookingId) {
      return { autoSent: false, manualLogs: [] };
    }

    const { getPreArrivalStatus } = await import("./prearrival-email.server");
    return getPreArrivalStatus(bookingId);
  });

export const adminResendPreArrivalD1 = createServerFn({
  method: "POST",
})
  .inputValidator((data: { bookingId: string }) => data)
  .handler(async ({ data }): Promise<AdminResendPreArrivalResponse> => {
    await requireAdmin();

    const bookingId = (data.bookingId ?? "").trim();
    if (!bookingId) {
      return {
        ok: false,
        error: "invalid",
        message: "Μη έγκυρο αναγνωριστικό κράτησης.",
      };
    }

    const db = getDB();

    const booking = await db
      .prepare(`
        SELECT
          id,
          code,
          check_in,
          check_out,
          guests,
          name,
          email,
          access_code,
          checkin_token,
          status
        FROM bookings
        WHERE id = ?
        LIMIT 1
      `)
      .bind(bookingId)
      .first<BookingLookupRow>();

    if (!booking) {
      return {
        ok: false,
        error: "not_found",
        message: "Η κράτηση δεν βρέθηκε στη βάση δεδομένων.",
      };
    }

    if (booking.status !== "confirmed") {
      return {
        ok: false,
        error: "booking_cancelled",
        message:
          "Δεν επιτρέπεται αποστολή Pre-mail σε ακυρωμένη ή μη επιβεβαιωμένη κράτηση.",
      };
    }

    if (!booking.email?.trim()) {
      return {
        ok: false,
        error: "missing_email",
        message: "Η κράτηση δεν διαθέτει καταχωρημένο email επισκέπτη.",
      };
    }

    if (!booking.access_code?.trim() || !booking.checkin_token?.trim()) {
      return {
        ok: false,
        error: "missing_access_code",
        message:
          "Αποθηκεύστε πρώτα κωδικό εισόδου ώστε να υπάρχει ενεργό link ψηφιακού check-in πριν την αποστολή Pre-mail.",
      };
    }

    try {
      const { resendPreArrivalEmailManual } = await import(
        "./prearrival-email.server"
      );
      const result = await resendPreArrivalEmailManual(booking);

      return {
        ok: true,
        recipient: result.recipient,
        providerId: result.providerId,
        sentAt: result.sentAt,
        logged: result.logged,
      };
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Αποτυχία υποβολής Pre-mail στον πάροχο αποστολής.";

      return {
        ok: false,
        error: "provider_error",
        message,
      };
    }
  });