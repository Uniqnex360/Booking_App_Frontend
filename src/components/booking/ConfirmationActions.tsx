import { useRef } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, Download, Ticket, ArrowLeft } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { QRCodeSVG } from "qrcode.react";
import { formatISTDate, formatISTTime } from "@/utils/dateFormatter";

interface ConfirmationActionsProps {
  title: string;
  startsAt?: string | null;
  endsAt?: string | null;
  venue?: string | null;
  seatsOrQty?: string | null;
  refCode?: string | null;
  qrValue?: string | null;
  backPath: string;
  backLabel: string;
}

function toICSDateUTC(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

export function ConfirmationActions({
  title,
  startsAt,
  endsAt,
  venue,
  seatsOrQty,
  refCode,
  qrValue,
  backPath,
  backLabel,
}: ConfirmationActionsProps) {
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const isNative = Capacitor.isNativePlatform();
  const start = startsAt ? new Date(startsAt) : null;
  const showCalendar = Boolean(
    !isNative && start && !Number.isNaN(start.getTime()),
  );
  const showDownload = !isNative;
  const qrCodeText = qrValue || refCode || title || "VYBHZ";

  const handleAddToCalendar = () => {
    if (!start || Number.isNaN(start.getTime())) return;
    const endParsed = endsAt ? new Date(endsAt) : null;
    const end =
      endParsed && !Number.isNaN(endParsed.getTime()) && endParsed > start
        ? endParsed
        : new Date(start.getTime() + 3 * 60 * 60 * 1000);

    const uid = `${refCode || Date.now()}@vybhz.com`;
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Vybhz//Booking Platform//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${toICSDateUTC(new Date())}`,
      `DTSTART:${toICSDateUTC(start)}`,
      `DTEND:${toICSDateUTC(end)}`,
      `SUMMARY:${escapeICS(title || "Vybhz Booking")}`,
      ...(venue ? [`LOCATION:${escapeICS(venue)}`] : []),
      ...(refCode ? [`DESCRIPTION:${escapeICS(`Booking ID: ${refCode}`)}`] : []),
      "END:VEVENT",
      "END:VCALENDAR",
    ];

    const blob = new Blob([lines.join("\r\n")], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "vybhz-booking")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadTicket = async () => {
    const svgEl = qrContainerRef.current?.querySelector("svg");
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);

    const qrImg = new Image();
    qrImg.onload = () => {
      const width = 720;
      const height = 420;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(svgUrl);
        return;
      }

      // Background
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // Top brand bar
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, "#E4007F");
      grad.addColorStop(1, "#6A00D7");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, 72);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("VybHz E-Ticket", 32, 46);

      if (refCode) {
        ctx.font = "bold 16px monospace";
        ctx.textAlign = "right";
        ctx.fillText(`ID: ${refCode}`, width - 32, 44);
        ctx.textAlign = "left";
      }

      // Left details
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 24px sans-serif";
      const displayTitle = title.length > 34 ? `${title.slice(0, 31)}...` : title;
      ctx.fillText(displayTitle, 32, 128);

      ctx.fillStyle = "#475569";
      ctx.font = "18px sans-serif";
      let y = 172;
      if (venue) {
        const displayVenue = venue.length > 42 ? `${venue.slice(0, 39)}...` : venue;
        ctx.fillText(displayVenue, 32, y);
        y += 38;
      }
      if (startsAt) {
        const dateStr = formatISTDate(startsAt, {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const timeStr = formatISTTime(startsAt);
        ctx.fillStyle = "#6A00D7";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(`${dateStr} • ${timeStr} IST`, 32, y);
        y += 38;
      }
      if (seatsOrQty) {
        ctx.fillStyle = "#0F172A";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(seatsOrQty, 32, y);
        y += 38;
      }
      if (refCode) {
        ctx.fillStyle = "#475569";
        ctx.font = "15px monospace";
        ctx.fillText(`Booking ID: ${refCode}`, 32, 370);
      }

      // Right QR box
      ctx.fillStyle = "#F8F9FF";
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 2;
      ctx.fillRect(width - 252, 104, 220, 220);
      ctx.strokeRect(width - 252, 104, 220, 220);
      ctx.drawImage(qrImg, width - 236, 120, 188, 188);

      ctx.fillStyle = "#475569";
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Scan at entrance", width - 142, 348);
      ctx.textAlign = "left";

      URL.revokeObjectURL(svgUrl);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const pngUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `vybhz-ticket-${refCode || "pass"}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(pngUrl);
      }, "image/png");
    };
    qrImg.src = svgUrl;
  };

  return (
    <div className="mt-5 space-y-2.5">
      {/* Hidden QR SVG source for PNG ticket generation on web */}
      {showDownload && (
        <div ref={qrContainerRef} className="hidden" aria-hidden="true">
          <QRCodeSVG value={qrCodeText} size={188} level="M" />
        </div>
      )}

      {showCalendar && (
        <button
          type="button"
          onClick={handleAddToCalendar}
          className="w-full flex items-center justify-center gap-2 bg-white hover:bg-vybhz-mist text-vybhz-ink border border-vybhz-line font-semibold py-3 px-4 rounded-xl text-sm transition cursor-pointer shadow-2xs"
        >
          <CalendarPlus className="h-4 w-4 text-vybhz-purple shrink-0" />
          <span>Add to Calendar</span>
        </button>
      )}

      {showDownload && (
        <button
          type="button"
          onClick={handleDownloadTicket}
          className="w-full flex items-center justify-center gap-2 bg-white hover:bg-vybhz-mist text-vybhz-ink border border-vybhz-line font-semibold py-3 px-4 rounded-xl text-sm transition cursor-pointer shadow-2xs"
        >
          <Download className="h-4 w-4 text-vybhz-purple shrink-0" />
          <span>Download Ticket</span>
        </button>
      )}

      <Link
        to="/profile?tab=orders"
        className="w-full flex items-center justify-center gap-2 bg-vybhz-purple hover:bg-vybhz-pink text-white font-bold py-3 px-4 rounded-xl text-sm transition shadow-md shadow-vybhz-purple/20"
      >
        <Ticket className="h-4 w-4 shrink-0" />
        <span>View My Bookings</span>
      </Link>

      <Link
        to={backPath}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold text-vybhz-slate hover:text-vybhz-purple transition"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{backLabel}</span>
      </Link>
    </div>
  );
}
