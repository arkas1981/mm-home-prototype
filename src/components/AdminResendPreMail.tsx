import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import {
  adminPreArrivalStatusD1,
  adminResendPreArrivalD1,
  type AdminPreArrivalStatusResponse,
} from "@/lib/admin-prearrival.functions";
import type { Booking } from "@/lib/booking";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  booking: Booking;
};

type Feedback =
  | {
      kind: "success";
      recipient: string;
      providerId: string;
      sentAt: string;
      logged: boolean;
    }
  | {
      kind: "error";
      message: string;
    };

function formatTimestamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("el-GR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AdminResendPreMail({ booking }: Props) {
  const resendFn = useServerFn(adminResendPreArrivalD1);
  const statusFn = useServerFn(adminPreArrivalStatusD1);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [status, setStatus] = useState<AdminPreArrivalStatusResponse | null>(null);
  const inFlightRef = useRef(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await statusFn({ data: { bookingId: booking.id } });
      setStatus(res);
    } catch {
      setStatus(null);
    }
  }, [booking.id, statusFn]);

  useEffect(() => {
    setFeedback(null);
    setConfirmOpen(false);
    void loadStatus();
  }, [booking.id, loadStatus]);

  const recipient = booking.email.trim();
  const isConfirmed = booking.status === "confirmed";
  const hasAccessCode = Boolean(booking.accessCode && booking.checkinToken);
  const canResend = isConfirmed && Boolean(recipient) && hasAccessCode;

  const blockedReason = !isConfirmed
    ? "Δεν επιτρέπεται αποστολή Pre-mail σε ακυρωμένη κράτηση."
    : !recipient
      ? "Η κράτηση δεν έχει καταχωρημένο email επισκέπτη."
      : !hasAccessCode
        ? "Αποθηκεύστε πρώτα κωδικό εισόδου ώστε να υπάρχει ενεργό link ψηφιακού check-in."
        : null;

  const handleConfirmSend = async () => {
    if (inFlightRef.current || sending || !canResend) return;

    inFlightRef.current = true;
    setSending(true);
    setConfirmOpen(false);
    setFeedback(null);

    try {
      const result = await resendFn({ data: { bookingId: booking.id } });

      if (!result.ok) {
        setFeedback({ kind: "error", message: result.message });
        return;
      }

      setFeedback({
        kind: "success",
        recipient: result.recipient,
        providerId: result.providerId,
        sentAt: result.sentAt,
        logged: result.logged,
      });

      await loadStatus();
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Παρουσιάστηκε σφάλμα κατά την επικοινωνία με τον server.";
      setFeedback({ kind: "error", message });
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="panel p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="font-medium">Pre-arrival Email (Pre-mail)</p>
          <p className="text-xs text-muted-foreground break-all">
            Παραλήπτης: {recipient || "—"}
          </p>
          {status && (
            <p className="text-xs text-muted-foreground">
              Αυτόματο Pre-mail:{" "}
              {status.autoSent ? "Έχει καταγραφεί" : "Δεν έχει σταλεί ακόμη"}
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn-gold w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
          disabled={!canResend || sending}
          onClick={() => setConfirmOpen(true)}
        >
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
          {sending ? "Αποστολή..." : "Επαναποστολή Pre-mail"}
        </button>
      </div>

      {blockedReason && (
        <p className="text-xs text-muted-foreground">{blockedReason}</p>
      )}

      {feedback?.kind === "success" && (
        <div className="rounded-md border border-olive/40 bg-olive/10 p-3 text-xs space-y-1">
          <p className="font-medium flex items-center gap-1.5 text-foreground">
            <CheckCircle2 size={15} className="text-olive shrink-0" />
            Το αίτημα αποστολής έγινε αποδεκτό από τον πάροχο (Resend)
          </p>
          <p className="text-muted-foreground break-all">
            Παραλήπτης: {feedback.recipient}
          </p>
          <p className="text-muted-foreground">
            Ώρα υποβολής: {formatTimestamp(feedback.sentAt)}
          </p>
          <p className="text-muted-foreground break-all">
            Provider ID: {feedback.providerId}
          </p>
          <p className="text-muted-foreground">
            Η τελική παράδοση στα εισερχόμενα εξαρτάται από τον πάροχο email του παραλήπτη.
          </p>
          {!feedback.logged && (
            <p className="text-destructive">
              Σημείωση: Ο πάροχος αποδέχτηκε το email, αλλά δεν ήταν δυνατή η καταγραφή στο ιστορικό D1.
            </p>
          )}
        </div>
      )}

      {feedback?.kind === "error" && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs space-y-1">
          <p className="font-medium flex items-center gap-1.5 text-destructive">
            <AlertCircle size={15} className="shrink-0" />
            Αποτυχία αποστολής Pre-mail
          </p>
          <p className="text-destructive break-words">{feedback.message}</p>
        </div>
      )}

      {status && status.manualLogs.length > 0 && (
        <div className="pt-2 border-t space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Ιστορικό χειροκίνητων επαναποστολών
          </p>
          <div className="space-y-1.5">
            {status.manualLogs.map((entry) => (
              <div
                key={entry.id}
                className="text-xs text-muted-foreground flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b last:border-0 pb-1.5 last:pb-0"
              >
                <span className="break-all">
                  {formatTimestamp(entry.sent_at)} · {entry.recipient}
                </span>
                <span className="font-mono text-[11px] break-all">
                  ID: {entry.provider_id}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Επαναποστολή Pre-mail;</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Θα σταλεί άμεσα το εξατομικευμένο Pre-arrival email για την κράτηση{" "}
                  <strong className="text-foreground">{booking.code}</strong> στον παραλήπτη:
                </p>
                <p className="font-medium text-foreground break-all rounded bg-muted px-3 py-2">
                  {recipient}
                </p>
                <p className="text-xs">
                  Η χειροκίνητη επαναποστολή εκτελείται ακόμη και αν έχει ήδη σταλεί Pre-mail,
                  χωρίς να αλλάζει το αυτόματο πρόγραμμα ή τις υπάρχουσες εγγραφές.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Ακύρωση</AlertDialogCancel>
            <AlertDialogAction disabled={sending} onClick={handleConfirmSend}>
              Αποστολή τώρα
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}