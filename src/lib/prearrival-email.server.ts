import {
  env,
} from "cloudflare:workers";

import {
  getDB,
} from "./d1.server";

import logoAsset from "@/assets/mmhome-logo.png";

type EmailEnv = {
  RESEND_API_KEY?:
    string;
};

type BookingRow = {
  id:
    string;

  code:
    string;

  check_in:
    string;

  check_out:
    string;

  guests:
    number;

  name:
    string;

  email:
    string;

  access_code:
    | string
    | null;

  checkin_token:
    | string
    | null;
};

const SITE_URL =
  "https://mmhome.gr";

const LOGO_URL =
  `${SITE_URL}${
    logoAsset.startsWith("/")
      ? ""
      : "/"
  }${logoAsset}`;

const HERO_URL =
  "https://mmhome.gr/prearrival-hero.png";

const DIRECTIONS_URL =
  "https://www.google.com/maps/dir/?api=1&destination=39.550449832990786%2C21.765204641597695";

const WIFI_NAME =
  "MM_HOME";

const WIFI_PASSWORD =
  "kub4y9ucysfu7XCA";

const WIFI_DATA =
  `WIFI:T:WPA;S:${WIFI_NAME};P:${WIFI_PASSWORD};;`;

const WIFI_QR_URL =
  `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    WIFI_DATA
  )}`;

function todayAthens() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone:
          "Europe/Athens",

        year:
          "numeric",

        month:
          "2-digit",

        day:
          "2-digit",
      }
    ).formatToParts(
      new Date()
    );

  const year =
    parts.find(
      (p) =>
        p.type ===
        "year"
    )?.value;

  const month =
    parts.find(
      (p) =>
        p.type ===
        "month"
    )?.value;

  const day =
    parts.find(
      (p) =>
        p.type ===
        "day"
    )?.value;

  return `${year}-${month}-${day}`;
}

function currentAthensHour() {
  return Number(
    new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone:
          "Europe/Athens",

        hour:
          "2-digit",

        hour12:
          false,
      }
    ).format(
      new Date()
    )
  );
}

function addDays(
  date:
    string,

  days:
    number
) {
  const d =
    new Date(
      `${date}T12:00:00Z`
    );

  d.setUTCDate(
    d.getUTCDate() +
      days
  );

  return d
    .toISOString()
    .slice(
      0,
      10
    );
}

function formatDate(
  iso:
    string,

  locale:
    | "el-GR"
    | "en-GB"
) {
  return new Date(
    `${iso}T12:00:00`
  ).toLocaleDateString(
    locale,
    {
      day:
        "numeric",

      month:
        "long",

      year:
        "numeric",
    }
  );
}

function escapeHtml(
  value:
    string
) {
  return value
    .replaceAll(
      "&",
      "&amp;"
    )
    .replaceAll(
      "<",
      "&lt;"
    )
    .replaceAll(
      ">",
      "&gt;"
    )
    .replaceAll(
      '"',
      "&quot;"
    )
    .replaceAll(
      "'",
      "&#039;"
    );
}

function resendKey() {
  const key =
    (
      env as unknown as
        EmailEnv
    ).RESEND_API_KEY;

  if (
    !key ||
    !key.startsWith(
      "re_"
    )
  ) {
    throw new Error(
      "RESEND_API_KEY missing or invalid"
    );
  }

  return key;
}

async function claim(
  bookingId:
    string
) {
  const db =
    getDB();

  const result =
    await db
      .prepare(`
        INSERT OR IGNORE
        INTO booking_notifications (
          booking_id,
          kind
        )
        VALUES (
          ?,
          'guest_prearrival_2d'
        )
      `)
      .bind(
        bookingId
      )
      .run();

  return Boolean(
    result.meta?.changes
  );
}

async function release(
  bookingId:
    string
) {
  const db =
    getDB();

  await db
    .prepare(`
      DELETE FROM booking_notifications
      WHERE
        booking_id = ?
        AND kind = 'guest_prearrival_2d'
    `)
    .bind(
      bookingId
    )
    .run();
}

function buildEmailHtml(
  booking:
    BookingRow
) {
  const name =
    escapeHtml(
      booking.name
    );

  const code =
    escapeHtml(
      booking.code
    );

  const token =
    booking.checkin_token ??
    "";

  const checkinUrl =
    `${SITE_URL}/checkin/${encodeURIComponent(
      token
    )}`;

  const checkInEl =
    formatDate(
      booking.check_in,
      "el-GR"
    );

  const checkOutEl =
    formatDate(
      booking.check_out,
      "el-GR"
    );

  const checkInEn =
    formatDate(
      booking.check_in,
      "en-GB"
    );

  const checkOutEn =
    formatDate(
      booking.check_out,
      "en-GB"
    );

  return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8">

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  >

  <title>MM Home</title>
</head>

<body
  style="
    margin:0;
    padding:0;
    background:#f6f3ee;
    font-family:Arial,Helvetica,sans-serif;
    color:#2f2a25;
  "
>
  <table
    role="presentation"
    width="100%"
    cellpadding="0"
    cellspacing="0"
    border="0"
    style="
      width:100%;
      background:#f6f3ee;
      padding:24px 10px;
    "
  >
    <tr>
      <td align="center">

        <table
          role="presentation"
          width="640"
          cellpadding="0"
          cellspacing="0"
          border="0"
          style="
            width:100%;
            max-width:640px;
            background:#ffffff;
            border-radius:14px;
            overflow:hidden;
            border:1px solid #e9e1d6;
          "
        >

          <tr>
            <td style="padding:0;">
              <img
                src="${HERO_URL}"
                alt="MM Home"
                width="640"
                style="
                  display:block;
                  width:100%;
                  max-width:640px;
                  height:auto;
                  border:0;
                "
              >
            </td>
          </tr>

          <!-- GREEK -->
          <tr>
            <td
              style="
                padding:30px 28px 10px;
              "
            >

              <div
                style="
                  text-align:center;
                  font-family:Georgia,'Times New Roman',serif;
                  font-size:28px;
                  line-height:1.2;
                  color:#7a592e;
                  font-weight:bold;
                "
              >
                Η διαμονή σας στο MM Home πλησιάζει
              </div>

              <p
                style="
                  margin:26px 0 10px;
                  font-size:16px;
                  line-height:1.6;
                "
              >
                Αγαπητέ/ή ${name},
              </p>

              <p
                style="
                  margin:0 0 22px;
                  font-size:16px;
                  line-height:1.7;
                "
              >
                Χαιρόμαστε που σύντομα θα σας
                υποδεχτούμε στο
                <strong>MM Home</strong>
                στα Τρίκαλα!
              </p>

              <!-- BOOKING DETAILS -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f7f3ec;
                  border-radius:10px;
                  margin:0 0 26px;
                "
              >
                <tr>
                  <td
                    style="
                      padding:18px 20px;
                    "
                  >
                    <table
                      role="presentation"
                      width="100%"
                      cellpadding="0"
                      cellspacing="0"
                      border="0"
                    >
                      <tr>
                        <td
                          style="
                            padding:5px 0;
                            color:#766858;
                            font-size:13px;
                          "
                        >
                          Κωδικός κράτησης
                        </td>

                        <td
                          align="right"
                          style="
                            padding:5px 0;
                            font-size:15px;
                            font-weight:bold;
                          "
                        >
                          ${code}
                        </td>
                      </tr>

                      <tr>
                        <td
                          style="
                            padding:8px 0;
                            color:#766858;
                            font-size:13px;
                          "
                        >
                          Άφιξη
                        </td>

                        <td
                          align="right"
                          style="
                            padding:8px 0;
                            font-size:15px;
                          "
                        >
                          <strong>
                            ${checkInEl}
                          </strong>

                          <br>

                          <span
                            style="
                              color:#766858;
                              font-size:13px;
                            "
                          >
                            check-in από τις 15:00
                          </span>
                        </td>
                      </tr>

                      <tr>
                        <td
                          style="
                            padding:8px 0;
                            color:#766858;
                            font-size:13px;
                          "
                        >
                          Αναχώρηση
                        </td>

                        <td
                          align="right"
                          style="
                            padding:8px 0;
                            font-size:15px;
                          "
                        >
                          <strong>
                            ${checkOutEl}
                          </strong>

                          <br>

                          <span
                            style="
                              color:#766858;
                              font-size:13px;
                            "
                          >
                            check-out έως τις 11:00
                          </span>
                        </td>
                      </tr>

                      <tr>
                        <td
                          style="
                            padding:8px 0;
                            color:#766858;
                            font-size:13px;
                          "
                        >
                          Επισκέπτες
                        </td>

                        <td
                          align="right"
                          style="
                            padding:8px 0;
                            font-size:15px;
                            font-weight:bold;
                          "
                        >
                          ${booking.guests}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- DIGITAL CHECK-IN -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f4f7f5;
                  border:1px solid #dbe6e1;
                  border-radius:12px;
                  margin:0 0 26px;
                "
              >
                <tr>
                  <td
                    align="center"
                    style="
                      padding:24px 20px;
                    "
                  >
                    <div
                      style="
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:21px;
                        font-weight:bold;
                        color:#365f51;
                        margin-bottom:10px;
                      "
                    >
                      Ψηφιακό check-in
                    </div>

                    <div
                      style="
                        font-size:14px;
                        line-height:1.7;
                        color:#625b54;
                        margin-bottom:18px;
                      "
                    >
                      Αποδεχτείτε τους όρους διαμονής
                      για να ολοκληρώσετε το check-in
                      και να εμφανιστεί ο προσωπικός
                      κωδικός εισόδου σας.
                    </div>

                    <table
                      role="presentation"
                      cellpadding="0"
                      cellspacing="0"
                      border="0"
                    >
                      <tr>
                        <td
                          bgcolor="#365f51"
                          style="
                            border-radius:8px;
                          "
                        >
                          <a
                            href="${checkinUrl}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:15px 28px;
                              color:#ffffff;
                              text-decoration:none;
                              font-size:15px;
                              font-weight:bold;
                            "
                          >
                            Ολοκλήρωση ψηφιακού check-in
                          </a>
                        </td>
                      </tr>
                    </table>

                    <div
                      style="
                        margin-top:14px;
                        color:#887d70;
                        font-size:11px;
                        line-height:1.5;
                      "
                    >
                      Ο σύνδεσμος είναι προσωπικός
                      και αφορά αποκλειστικά τη συγκεκριμένη κράτηση.
                    </div>
                  </td>
                </tr>
              </table>

              <!-- ARRIVAL -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#fff8ed;
                  border:1px solid #ead9bf;
                  border-radius:12px;
                  margin:0 0 26px;
                "
              >
                <tr>
                  <td
                    style="
                      padding:22px 20px;
                    "
                  >
                    <div
                      style="
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:20px;
                        font-weight:bold;
                        color:#7a592e;
                        margin-bottom:10px;
                      "
                    >
                      Άφιξη και υποδοχή
                    </div>

                    <div
                      style="
                        font-size:14px;
                        line-height:1.7;
                        color:#4d463f;
                      "
                    >
                      Παρακαλούμε να μας ενημερώσετε περίπου
                      <strong>1 ώρα πριν από την άφιξή σας</strong>,
                      ώστε να κανονίσουμε την παράδοση του
                      κλειδιού της κεντρικής εισόδου της
                      πολυκατοικίας και να σας κάνουμε μια
                      σύντομη ξενάγηση στο MM Home.
                    </div>

                    <div
                      style="
                        font-size:14px;
                        line-height:1.7;
                        color:#4d463f;
                        margin-top:12px;
                      "
                    >
                      Η <strong>εξόφληση της διαμονής</strong>
                      θα πραγματοποιηθεί κατά την άφιξή σας.
                    </div>
                  </td>
                </tr>
              </table>

              <!-- LOCATION -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  margin-bottom:18px;
                "
              >
                <tr>
                  <td
                    style="
                      width:38px;
                      vertical-align:top;
                      font-size:22px;
                    "
                  >
                    📍
                  </td>

                  <td
                    style="
                      font-size:15px;
                      line-height:1.6;
                    "
                  >
                    <strong>
                      MM Home
                    </strong>

                    <br>

                    Ασκληπιού 44, Τρίκαλα
                  </td>
                </tr>
              </table>

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  margin:0 0 28px;
                "
              >
                <tr>
                  <td align="center">
                    <table
                      role="presentation"
                      cellpadding="0"
                      cellspacing="0"
                      border="0"
                    >
                      <tr>
                        <td
                          bgcolor="#8a642f"
                          style="
                            border-radius:8px;
                          "
                        >
                          <a
                            href="${DIRECTIONS_URL}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:14px 26px;
                              font-size:15px;
                              line-height:1;
                              color:#ffffff;
                              text-decoration:none;
                              font-weight:bold;
                            "
                          >
                            📍 Οδηγίες μετάβασης
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- WIFI -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f7f3ec;
                  border-radius:12px;
                  margin:0 0 28px;
                "
              >
                <tr>
                  <td
                    align="center"
                    style="
                      padding:24px 20px;
                    "
                  >
                    <div
                      style="
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:22px;
                        font-weight:bold;
                        color:#7a592e;
                        margin-bottom:6px;
                      "
                    >
                      Wi-Fi
                    </div>

                    <div
                      style="
                        font-size:14px;
                        line-height:1.6;
                        color:#766858;
                        margin-bottom:18px;
                      "
                    >
                      Σαρώστε το QR code για να συνδεθείτε.
                    </div>

                    <img
                      src="${WIFI_QR_URL}"
                      alt="MM Home Wi-Fi QR"
                      width="220"
                      style="
                        display:block;
                        width:220px;
                        height:220px;
                        max-width:100%;
                        margin:0 auto;
                        border:10px solid #ffffff;
                        border-radius:12px;
                      "
                    >

                    <div
                      style="
                        margin-top:18px;
                        font-size:13px;
                        color:#766858;
                      "
                    >
                      Δίκτυο
                    </div>

                    <div
                      style="
                        margin-top:3px;
                        font-size:17px;
                        font-weight:bold;
                      "
                    >
                      ${WIFI_NAME}
                    </div>

                    <div
                      style="
                        margin-top:14px;
                        font-size:13px;
                        color:#766858;
                      "
                    >
                      Κωδικός
                    </div>

                    <div
                      style="
                        margin-top:4px;
                        font-size:18px;
                        font-weight:bold;
                        letter-spacing:0.03em;
                      "
                    >
                      ${WIFI_PASSWORD}
                    </div>
                  </td>
                </tr>
              </table>

              <!-- CONTACT -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#fbf8f3;
                  border-radius:10px;
                  margin-bottom:24px;
                "
              >
                <tr>
                  <td
                    colspan="2"
                    style="
                      padding:18px 20px 4px;
                      font-size:14px;
                      line-height:1.7;
                    "
                  >
                    Για οποιαδήποτε απορία, είτε πριν από
                    την άφιξή σας είτε κατά τη διάρκεια της
                    διαμονής σας, μπορείτε να επικοινωνήσετε
                    μαζί μας <strong>οποιαδήποτε ώρα</strong>.
                  </td>
                </tr>

                <tr>
                  <td
                    style="
                      padding:14px 20px 18px;
                      font-size:14px;
                      line-height:1.7;
                    "
                  >
                    <strong>
                      Τηλέφωνο / Viber
                    </strong>

                    <br>

                    +30 698 468 4411
                  </td>

                  <td
                    style="
                      padding:14px 20px 18px;
                      font-size:14px;
                      line-height:1.7;
                    "
                  >
                    <strong>
                      Email
                    </strong>

                    <br>

                    <a
                      href="mailto:info@mmhome.gr"
                      style="
                        color:#8a642f;
                      "
                    >
                      info@mmhome.gr
                    </a>
                  </td>
                </tr>
              </table>

              <p
                style="
                  text-align:center;
                  font-size:15px;
                  line-height:1.7;
                  margin:26px 0 12px;
                "
              >
                Σας ευχόμαστε καλό ταξίδι και
                ανυπομονούμε να σας καλωσορίσουμε!
              </p>

            </td>
          </tr>

          <tr>
            <td
              style="
                padding:10px 28px;
              "
            >
              <div
                style="
                  border-top:1px solid #ded4c7;
                "
              ></div>
            </td>
          </tr>

          <!-- ENGLISH -->
          <tr>
            <td
              style="
                padding:20px 28px 34px;
              "
            >

              <div
                style="
                  text-align:center;
                  font-family:Georgia,'Times New Roman',serif;
                  font-size:25px;
                  color:#7a592e;
                  font-weight:bold;
                  line-height:1.25;
                "
              >
                Your stay at MM Home is coming soon
              </div>

              <p
                style="
                  margin:24px 0 10px;
                  font-size:15px;
                "
              >
                Dear ${name},
              </p>

              <p
                style="
                  margin:0 0 20px;
                  font-size:15px;
                  line-height:1.7;
                "
              >
                We are looking forward to welcoming
                you to <strong>MM Home</strong>
                in Trikala.
              </p>

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f7f3ec;
                  border-radius:10px;
                "
              >
                <tr>
                  <td
                    style="
                      padding:18px 20px;
                      font-size:14px;
                      line-height:1.8;
                    "
                  >
                    <strong>
                      Booking code:
                    </strong>

                    ${code}

                    <br>

                    <strong>
                      Check-in:
                    </strong>

                    ${checkInEn}
                    — from 15:00

                    <br>

                    <strong>
                      Check-out:
                    </strong>

                    ${checkOutEn}
                    — by 11:00
                  </td>
                </tr>
              </table>

              <!-- DIGITAL CHECK-IN EN -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f4f7f5;
                  border:1px solid #dbe6e1;
                  border-radius:12px;
                  margin:24px 0;
                "
              >
                <tr>
                  <td
                    align="center"
                    style="
                      padding:24px 20px;
                    "
                  >
                    <div
                      style="
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:21px;
                        font-weight:bold;
                        color:#365f51;
                        margin-bottom:10px;
                      "
                    >
                      Digital check-in
                    </div>

                    <div
                      style="
                        font-size:14px;
                        line-height:1.7;
                        color:#625b54;
                        margin-bottom:18px;
                      "
                    >
                      Accept the stay terms to
                      complete digital check-in
                      and reveal your personal
                      door access code.
                    </div>

                    <table
                      role="presentation"
                      cellpadding="0"
                      cellspacing="0"
                      border="0"
                    >
                      <tr>
                        <td
                          bgcolor="#365f51"
                          style="
                            border-radius:8px;
                          "
                        >
                          <a
                            href="${checkinUrl}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:15px 28px;
                              color:#ffffff;
                              text-decoration:none;
                              font-size:15px;
                              font-weight:bold;
                            "
                          >
                            Complete digital check-in
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- ARRIVAL EN -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#fff8ed;
                  border:1px solid #ead9bf;
                  border-radius:12px;
                  margin:0 0 24px;
                "
              >
                <tr>
                  <td
                    style="
                      padding:22px 20px;
                      font-size:14px;
                      line-height:1.7;
                    "
                  >
                    <strong
                      style="
                        display:block;
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:20px;
                        color:#7a592e;
                        margin-bottom:10px;
                      "
                    >
                      Arrival & welcome
                    </strong>

                    Please contact us approximately
                    <strong>1 hour before your arrival</strong>
                    so we can arrange the handover of the
                    key to the building's main entrance and
                    give you a brief introduction to MM Home.

                    <br><br>

                    The <strong>remaining balance for your stay</strong>
                    will be settled upon arrival.
                  </td>
                </tr>
              </table>

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  margin:24px 0;
                "
              >
                <tr>
                  <td align="center">
                    <table
                      role="presentation"
                      cellpadding="0"
                      cellspacing="0"
                      border="0"
                    >
                      <tr>
                        <td
                          bgcolor="#8a642f"
                          style="
                            border-radius:8px;
                          "
                        >
                          <a
                            href="${DIRECTIONS_URL}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:14px 26px;
                              color:#ffffff;
                              text-decoration:none;
                              font-size:15px;
                              font-weight:bold;
                            "
                          >
                            Directions to MM Home
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- WIFI EN -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  width:100%;
                  background:#f7f3ec;
                  border-radius:12px;
                  margin:0 0 26px;
                "
              >
                <tr>
                  <td
                    align="center"
                    style="
                      padding:24px 20px;
                    "
                  >
                    <div
                      style="
                        font-family:Georgia,'Times New Roman',serif;
                        font-size:22px;
                        font-weight:bold;
                        color:#7a592e;
                        margin-bottom:6px;
                      "
                    >
                      Wi-Fi
                    </div>

                    <div
                      style="
                        font-size:14px;
                        color:#766858;
                        margin-bottom:18px;
                      "
                    >
                      Scan the QR code to connect.
                    </div>

                    <img
                      src="${WIFI_QR_URL}"
                      alt="MM Home Wi-Fi QR"
                      width="220"
                      style="
                        display:block;
                        width:220px;
                        height:220px;
                        max-width:100%;
                        margin:0 auto;
                        border:10px solid #ffffff;
                        border-radius:12px;
                      "
                    >

                    <div
                      style="
                        margin-top:18px;
                        font-size:13px;
                        color:#766858;
                      "
                    >
                      Network
                    </div>

                    <div
                      style="
                        margin-top:3px;
                        font-size:17px;
                        font-weight:bold;
                      "
                    >
                      ${WIFI_NAME}
                    </div>

                    <div
                      style="
                        margin-top:14px;
                        font-size:13px;
                        color:#766858;
                      "
                    >
                      Password
                    </div>

                    <div
                      style="
                        margin-top:4px;
                        font-size:18px;
                        font-weight:bold;
                      "
                    >
                      ${WIFI_PASSWORD}
                    </div>
                  </td>
                </tr>
              </table>

              <p
                style="
                  font-size:14px;
                  line-height:1.7;
                "
              >
                If you have any questions, either before
                your arrival or during your stay, you can
                contact us <strong>at any time</strong>.
              </p>

            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td
              align="center"
              style="
                padding:24px 20px 28px;
                background:#f7f3ec;
              "
            >
              <img
                src="${LOGO_URL}"
                alt="MM Home"
                width="72"
                style="
                  display:block;
                  width:72px;
                  height:auto;
                  border:0;
                  margin:0 auto 8px;
                "
              >

              <div
                style="
                  font-family:Georgia,'Times New Roman',serif;
                  font-size:19px;
                  font-weight:bold;
                  color:#7a592e;
                "
              >
                MM Home
              </div>

              <div
                style="
                  margin-top:4px;
                  color:#857565;
                  font-size:12px;
                  font-style:italic;
                "
              >
                Your Home Away From Home
              </div>

              <div
                style="
                  margin-top:10px;
                  color:#8b837b;
                  font-size:11px;
                "
              >
                Ασκληπιού 44, Τρίκαλα
                ·
                +30 698 468 4411
                ·
                info@mmhome.gr
              </div>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

export type PreArrivalBookingRow =
  BookingRow;

export type ManualPreArrivalLogRow = {
  id: string;
  booking_id: string;
  booking_code: string;
  recipient: string;
  provider: string;
  provider_id: string;
  sent_at: string;
};

export type ManualPreArrivalResult = {
  recipient: string;
  providerId: string;
  sentAt: string;
  logged: boolean;
};

async function ensureManualLogsTable() {
  const db = getDB();

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS prearrival_manual_logs (
        id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL,
        booking_code TEXT NOT NULL,
        recipient TEXT NOT NULL,
        provider TEXT NOT NULL DEFAULT 'resend',
        provider_id TEXT NOT NULL,
        sent_at TEXT NOT NULL
      )
    `)
    .run();
}

async function sendPreArrivalViaResend(
  booking: BookingRow
): Promise<{
  recipient: string;
  providerId: string;
}> {
  const recipient =
    booking.email.trim();

  const html =
    buildEmailHtml(
      booking
    );

  const response =
    await fetch(
      "https://api.resend.com/emails",
      {
        method:
          "POST",

        headers: {
          Authorization:
            `Bearer ${resendKey()}`,

          "Content-Type":
            "application/json",
        },

        body:
          JSON.stringify({
            from:
              "MM Home <info@mmhome.gr>",

            to: [
              recipient,
            ],

            reply_to:
              "info@mmhome.gr",

            subject:
              `Η διαμονή σας στο MM Home πλησιάζει · ${booking.code}`,

            html,
          }),
      }
    );

  const rawBody =
    await response.text();

  if (
    !response.ok
  ) {
    console.error(
      `Pre-arrival email error [${response.status}]:`,
      rawBody
    );

    let detail =
      rawBody;

    try {
      const parsed =
        JSON.parse(
          rawBody
        ) as {
          message?: string;
          name?: string;
        };

      if (
        parsed.message
      ) {
        detail =
          parsed.message;
      }
    } catch {
      // Keep raw body when response is not JSON.
    }

    throw new Error(
      `Resend error (${response.status}): ${detail || "Could not send pre-arrival email"}`
    );
  }

  let providerId =
    "";

  try {
    const parsed =
      JSON.parse(
        rawBody
      ) as {
        id?: unknown;
      };

    if (
      typeof parsed.id ===
        "string" &&
      parsed.id.trim()
    ) {
      providerId =
        parsed.id.trim();
    }
  } catch {
    // Non-JSON 2xx response handled below.
  }

  if (
    !providerId
  ) {
    throw new Error(
      "Resend returned an unexpected response without a message ID."
    );
  }

  return {
    recipient,
    providerId,
  };
}

export async function sendPreArrivalEmail(
  booking:
    BookingRow
) {
  if (
    !booking.access_code ||
    !booking.checkin_token
  ) {
    console.warn(
      `Pre-arrival email skipped for ${booking.code}: access code or check-in token missing.`
    );

    return;
  }

  const claimed =
    await claim(
      booking.id
    );

  if (
    !claimed
  ) {
    return;
  }

  try {
    await sendPreArrivalViaResend(
      booking
    );
  } catch (
    error
  ) {
    await release(
      booking.id
    );

    throw error;
  }
}

/*
 * Explicit admin-initiated manual resend.
 *
 * Bypasses only the scheduled timing window and the
 * booking_notifications already-sent guard.
 *
 * Does NOT modify booking_notifications, preserving
 * the automatic schedule and existing notification rows.
 */
export async function resendPreArrivalEmailManual(
  booking: BookingRow
): Promise<ManualPreArrivalResult> {
  const recipient =
    (booking.email ?? "").trim();

  if (!recipient) {
    throw new Error(
      "Missing guest email address."
    );
  }

  if (
    !booking.access_code?.trim() ||
    !booking.checkin_token?.trim()
  ) {
    throw new Error(
      "Access code and digital check-in token are required before sending Pre-mail."
    );
  }

  const { providerId } =
    await sendPreArrivalViaResend({
      ...booking,
      email: recipient,
    });

  const sentAt =
    new Date().toISOString();

  console.log(
    JSON.stringify({
      event:
        "manual_prearrival_resend",
      bookingId:
        booking.id,
      bookingCode:
        booking.code,
      recipient,
      provider:
        "resend",
      providerId,
      sentAt,
    })
  );

  let logged =
    false;

  try {
    await ensureManualLogsTable();

    const db =
      getDB();

    await db
      .prepare(`
        INSERT INTO prearrival_manual_logs (
          id,
          booking_id,
          booking_code,
          recipient,
          provider,
          provider_id,
          sent_at
        )
        VALUES (?, ?, ?, ?, 'resend', ?, ?)
      `)
      .bind(
        crypto.randomUUID(),
        booking.id,
        booking.code,
        recipient,
        providerId,
        sentAt
      )
      .run();

    logged = true;
  } catch (logError) {
    console.error(
      `Manual pre-arrival resend succeeded (providerId=${providerId}) but failed to write D1 log:`,
      logError
    );
  }

  return {
    recipient,
    providerId,
    sentAt,
    logged,
  };
}

export async function getPreArrivalStatus(
  bookingId: string
): Promise<{
  autoSent: boolean;
  manualLogs: ManualPreArrivalLogRow[];
}> {
  const db = getDB();

  const autoRow =
    await db
      .prepare(`
        SELECT 1 AS found
        FROM booking_notifications
        WHERE
          booking_id = ?
          AND kind = 'guest_prearrival_2d'
        LIMIT 1
      `)
      .bind(bookingId)
      .first<{ found: number }>();

  let manualLogs: ManualPreArrivalLogRow[] =
    [];

  try {
    const logsResult =
      await db
        .prepare(`
          SELECT
            id,
            booking_id,
            booking_code,
            recipient,
            provider,
            provider_id,
            sent_at
          FROM prearrival_manual_logs
          WHERE booking_id = ?
          ORDER BY sent_at DESC
          LIMIT 10
        `)
        .bind(bookingId)
        .all<ManualPreArrivalLogRow>();

    manualLogs =
      logsResult.results ?? [];
  } catch {
    // Table may not exist yet before first manual send or migration.
    manualLogs = [];
  }

  return {
    autoSent: Boolean(autoRow),
    manualLogs,
  };
}

export async function runPreArrivalEmails() {
  if (
    currentAthensHour() !==
    10
  ) {
    return;
  }

  const today =
    todayAthens();

  const targetDate =
    addDays(
      today,
      2
    );

  const db =
    getDB();

  const result =
    await db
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
          checkin_token
        FROM bookings
        WHERE
          status = 'confirmed'
          AND payment_status = 'paid'

          AND check_in >= ?
          AND check_in <= ?

          AND email IS NOT NULL
          AND email <> ''

          AND access_code IS NOT NULL
          AND access_code <> ''

          AND checkin_token IS NOT NULL
          AND checkin_token <> ''

        ORDER BY
          check_in ASC
      `)
      .bind(
        today,
        targetDate
      )
      .all<
        BookingRow
      >();

  for (
    const booking
    of result.results ??
      []
  ) {
    try {
      await sendPreArrivalEmail(
        booking
      );
    } catch (
      error
    ) {
      console.error(
        `Pre-arrival email failed for ${booking.code}:`,
        error
      );
    }
  }
}
