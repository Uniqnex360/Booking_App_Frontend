import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CheckCircle2 } from "lucide-react";
import { api, unwrap } from "@/api/client";
import { Capacitor } from "@capacitor/core";
import { PageLoader } from "./PageLoader";
import { BookingCard } from "./BookingCard";
import { ConfirmationActions } from "@/components/booking/ConfirmationActions";

export default function ConfirmationPage() {
  const [params] = useSearchParams();
  const id = params.get("id") ?? "";
  const ref = params.get("ref") ?? "";

  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const data = await unwrap<any>(
          api.get(`/bookings/${id}`, { params: ref ? { ref } : undefined })
        );
        setBooking(data);
      } catch {
        setBooking(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const isDining = booking?.category === "dining";
  const isEvent = booking?.type === "EVENT" || Boolean(booking?.category);
  const isConfirmed = booking?.status === "CONFIRMED";
  const backLabel = isDining ? "Back to dining" : isEvent ? "Back to events" : "Back to movies";
  const backPath = isDining ? "/dining" : isEvent ? "/events" : "/movies";

  const headingText = isDining
    ? isConfirmed
      ? "Table Reserved!"
      : "Reservation Pending"
    : "Booking Confirmed!";
  const subtitleText = isDining
    ? isConfirmed
      ? "Your table reservation is confirmed. Show this QR code at the venue."
      : "Your reservation details are below."
    : "Show this QR code at the entrance.";

  const adapted = booking
    ? {
        ...booking,
        type: booking.type || (booking.tier_id || booking.event_id ? "EVENT" : "MOVIE"),
        image_url: booking.poster_url ?? booking.image_url ?? null,
        total_price:
          typeof booking.paid_paise === "number"
            ? booking.paid_paise / 100
            : typeof booking.total_paise === "number"
              ? booking.total_paise / 100
              : (booking.total_price ?? 0),
      }
    : null;

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
      <Header />

      <main className="flex-grow flex items-start justify-center px-3 sm:px-6 py-4 sm:py-8 pt-[calc(84px+env(safe-area-inset-top,0px))] sm:pt-[calc(104px+env(safe-area-inset-top,0px))] lg:pt-[calc(144px+env(safe-area-inset-top,0px))]">
        <div className="max-w-[440px] w-full">
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-4 shadow-2xs">
              <CheckCircle2 className="w-9 h-9 text-emerald-600" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-vybhz-ink tracking-tight mb-1.5">
              {headingText}
            </h1>
            <p className="text-vybhz-slate text-sm">{subtitleText}</p>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-vybhz-line shadow-sm p-8 py-14 flex items-center justify-center">
              <PageLoader fullScreen={false} />
            </div>
          ) : !adapted ? (
            <div className="bg-white rounded-2xl border border-vybhz-line shadow-sm p-8 text-center">
              <p className="text-vybhz-slate text-sm">
                We couldn't load your ticket. Please check your bookings.
              </p>
              <Link
                to="/profile?tab=orders"
                className="mt-4 inline-block text-vybhz-purple font-semibold hover:underline"
              >
                Go to My Bookings
              </Link>
            </div>
          ) : (
            <>
              <BookingCard booking={adapted} />

              <ConfirmationActions
                title={booking.movie_title || booking.title || "Vybhz Booking"}
                startsAt={booking.starts_at || booking.booking_date}
                endsAt={booking.ends_at}
                venue={booking.cinema_name || booking.venue_name || booking.venue}
                seatsOrQty={
                  booking.seat_codes?.length
                    ? `Seats: ${booking.seat_codes.join(", ")}`
                    : `${booking.quantity || booking.guests || 1} ${(booking.quantity || booking.guests || 1) === 1 ? "Ticket" : "Tickets"}`
                }
                refCode={booking.ref_code}
                qrValue={booking.barcode || booking.ref_code || booking.id}
                backPath={backPath}
                backLabel={backLabel}
              />
            </>
          )}
        </div>
      </main>

      {!loading && !Capacitor.isNativePlatform() && (
        <div className="hidden md:block">
          <Footer />
        </div>
      )}
    </div>
  );
}
