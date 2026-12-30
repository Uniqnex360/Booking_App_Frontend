import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ChevronLeft, Loader2, ShieldCheck, Ticket } from "lucide-react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { useAuth } from "@/hooks/useAuth";
import { formatRupees } from "@/utils/currencyFormatter";
import { payForBooking, preloadRazorpayScript } from "@/lib/razorpayCheckout";
import {
  PaymentMethodSelector,
  type RazorpayMethod,
} from "@/components/checkout/PaymentMethodSelector";
import {
  isValidIndianMobile,
  sanitizeMobileNumber,
  getSavedContactDetails,
} from "@/utils/validators";
import { FoodStep } from "./FoodStep";
import type { FnbItem } from "./FoodStep";
import { TermsModal } from "./TermsModal";
import AuthModal from "./AuthModal";
import { LoadingPage } from "./LoadingPage";

type Contact = { email: string; phone: string };

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeFormatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  try {
    const normalized = typeof dateStr === "string" ? dateStr.replace(" ", "T") : dateStr;
    const d = new Date(normalized);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return String(dateStr || "");
  }
}

export default function FoodPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const initialBooking = location.state?.booking || null;
  const [booking, setBooking] = useState<any>(initialBooking);
  const [menu, setMenu] = useState<FnbItem[]>([]);
  const [noMenu, setNoMenu] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<RazorpayMethod>("upi");

  // Contact inputs on Summary view
  const savedInitContact = getSavedContactDetails();
  const [contactEmail, setContactEmail] = useState(
    initialBooking?.contact_email ||
      savedInitContact.email ||
      user?.email ||
      "",
  );
  const [contactPhone, setContactPhone] = useState(
    sanitizeMobileNumber(
      initialBooking?.contact_phone ||
        savedInitContact.phone ||
        (user as any)?.phone ||
        "",
    ),
  );

  const seatMapUrl = booking
    ? `/showtimes/${booking.showtime_id}/seat-map`
    : "/";

  // Initial load: fetch booking & FnB menu in parallel with instant state hydration
  useEffect(() => {
    preloadRazorpayScript();
    let isCancelled = false;

    (async () => {
      try {
        const bookingPromise = unwrap<any>(api.get(`/bookings/${bookingId}`));
        const knownShowtimeId = initialBooking?.showtime_id;
        const menuPromise = knownShowtimeId
          ? unwrap<{ items: FnbItem[] }>(api.get(`/showtimes/${knownShowtimeId}/fnb-menu`)).catch(() => ({ items: [] }))
          : null;

        const [b, menuData] = await Promise.all([
          bookingPromise,
          menuPromise ||
            bookingPromise.then((latestBooking) =>
              unwrap<{ items: FnbItem[] }>(
                api.get(`/showtimes/${latestBooking.showtime_id}/fnb-menu`),
              ).catch(() => ({ items: [] })),
            ),
        ]);

        if (isCancelled) return;

        setBooking((prev: any) => ({ ...prev, ...b }));

        const saved = getSavedContactDetails();
        const resolvedEmail =
          b.contact_email || saved.email || user?.email || "";
        const resolvedPhone = sanitizeMobileNumber(
          b.contact_phone || saved.phone || (user as any)?.phone || "",
        );

        setContactEmail((prev: string) => prev || resolvedEmail);
        setContactPhone((prev: string) => prev || resolvedPhone);

        const pre: Record<string, number> = {};
        (b.fnb_lines || []).forEach((l: any) => {
          pre[l.item_id] = l.quantity;
        });
        setCart(pre);

        const m = (menuData as any)?.items ?? [];
        if (!Array.isArray(m) || m.length === 0) {
          setNoMenu(true);
          setShowSummary(true);
        } else {
          setMenu(m);
        }
      } catch {
        if (!isCancelled) {
          toast.error("Booking not found or expired.");
          navigate("/", { replace: true });
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [bookingId]);

  const goBackToSeatMap = () => {
    api.delete(`/bookings/hold/${bookingId}`).catch(() => {});
    navigate(seatMapUrl, { replace: true });
  };

  const knownContact = (): Contact => {
    const saved = getSavedContactDetails();
    return {
      email:
        contactEmail ||
        booking?.contact_email ||
        saved.email ||
        user?.email ||
        "",
      phone:
        sanitizeMobileNumber(contactPhone) ||
        sanitizeMobileNumber(booking?.contact_phone) ||
        sanitizeMobileNumber(saved.phone) ||
        sanitizeMobileNumber((user as any)?.phone) ||
        "",
    };
  };

  const startPay = () => {
    const c = knownContact();
    const cleanPhone = sanitizeMobileNumber(c.phone);
    if (!/^\S+@\S+\.\S+$/.test(c.email)) {
      toast.error("Please enter a valid email address for receiving your tickets.");
      setShowContact(true);
      return;
    }
    if (!isValidIndianMobile(cleanPhone)) {
      toast.error("Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.");
      setShowContact(true);
      return;
    }
    // Save sanitized contact details safely to storage
    localStorage.setItem(
      "vybhz_contact_details",
      JSON.stringify({ email: c.email, phone: cleanPhone }),
    );

    const isTermsAccepted =
      sessionStorage.getItem(`terms_accepted_${bookingId}`) === "true" ||
      (location.state as any)?.terms_accepted === true;

    if (!isTermsAccepted) {
      setShowTerms(true);
      return;
    }

    goPay({ email: c.email, phone: cleanPhone });
  };

  const goPay = async (contact: Contact) => {
    if (saving) return;
    setSaving(true);
    try {
      // Sync FnB cart and contact details in parallel to eliminate sequential network latency
      const syncTasks: Promise<any>[] = [];
      if (Object.keys(cart).length > 0) {
        syncTasks.push(
          api.put(`/bookings/${bookingId}/fnb`, {
            items: Object.entries(cart)
              .filter(([, q]) => q > 0)
              .map(([item_id, quantity]) => ({ item_id, quantity })),
          }).catch(() => {})
        );
      }
      syncTasks.push(
        api.patch(`/bookings/${bookingId}/contact`, {
          contact_email: contact.email,
          contact_phone: contact.phone,
        }).catch(() => {})
      );

      if (syncTasks.length > 0) {
        await Promise.all(syncTasks);
      }

      const movieTitle = booking?.movie_title || booking?.title || "Movie";
      const seatCodes = (booking?.seat_codes || []).join(", ");
      const fnbAddonsPaise = Object.entries(cart).reduce((acc, [id, q]) => {
        const item = menu.find((m) => m.id === id);
        return acc + (item ? item.price_paise * q : 0);
      }, 0);
      const totalPayablePaise =
        (booking?.total_paise || booking?.ticket_paise || 0) + fnbAddonsPaise;

      const res = await payForBooking({
        bookingId: bookingId!,
        description: `${movieTitle}${seatCodes ? ` - Seats: ${seatCodes}` : ""}`,
        prefill: {
          name: user?.full_name,
          email: contact.email,
          contact: contact.phone,
        },
        preferredMethod: totalPayablePaise > 0 ? paymentMethod : undefined,
        onConfirming: () => setIsConfirming(true),
      });

      if (res.kind === "DISMISSED") {
        setIsConfirming(false);
        toast.warning(
          "Payment cancelled. Seats are still on hold for a short time.",
        );
        return;
      }

      setIsConfirming(true);
      let refCode = (res as any).refCode || "";
      if (!refCode) {
        try {
          const done = await unwrap<any>(api.get(`/bookings/${bookingId}`));
          refCode = done?.ref_code ?? "";
        } catch {
          // Proceed anyway
        }
      }
      navigate(
        `/confirmation?id=${bookingId}&ref=${encodeURIComponent(refCode)}`,
        { replace: true },
      );
    } catch (e: any) {
      if (e?.afterPayment) {
        toast.error(
          `Payment done but confirmation failed. Contact support with Payment ID: ${e.paymentId}`,
          { duration: 15000 },
        );
      } else if (
        e?.code === "HOLD_EXPIRED" ||
        e?.code === "BOOKING_NOT_PAYABLE" ||
        e?.code === "BOOKING_NOT_FOUND"
      ) {
        toast.error("Hold expired. Please select seats again.");
        navigate(seatMapUrl, { replace: true });
      } else if (e?.code === "HOLD_TOO_SHORT") {
        toast.error(
          "Not enough hold time left to pay. Please select seats again.",
        );
        goBackToSeatMap();
      } else {
        toast.error(e?.message || "Payment failed.");
      }
    } finally {
      setSaving(false);
      setIsConfirming(false);
    }
  };

  if (!booking) {
    return <LoadingPage showFooter={false} />;
  }

  return (
    <>
      {/* ── 1. Food Step View (Shown only when menu items exist and summary is not open) ── */}
      {!noMenu && !showSummary && !isConfirming && (
        <FoodStep
          isOpen
          title={booking.movie_title || booking.title}
          subtitle={`${
            booking.cinema_name || booking.venue_name || booking.screen_name || "Cinema"
          } | ${safeFormatDateTime(booking.starts_at)}`}
          ticketPaise={booking.ticket_paise}
          menu={menu}
          cart={cart}
          setCart={setCart}
          onBack={goBackToSeatMap}
          onProceed={() => setShowSummary(true)}
          loading={saving}
        />
      )}

      {/* ── 2. Order Summary View (Shown when noMenu is true, or user clicked Proceed from food) ── */}
      {(noMenu || showSummary) && !isConfirming && (
        <div className="min-h-screen bg-vybhz-bg flex flex-col font-sans text-vybhz-ink">
          {/* Header with Safe Area Padding */}
          <header className="bg-white border-b border-vybhz-line sticky top-0 z-30 shadow-2xs pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3">
            <div className="max-w-[960px] mx-auto px-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!noMenu) {
                      setShowSummary(false);
                    } else {
                      goBackToSeatMap();
                    }
                  }}
                  className="p-1.5 hover:bg-vybhz-bg rounded-full cursor-pointer text-vybhz-ink transition"
                  title="Back"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-vybhz-ink truncate">
                    {booking.movie_title || booking.title}
                  </p>
                  <p className="text-[11px] text-vybhz-slate truncate">
                    {booking.cinema_name ||
                      booking.venue_name ||
                      booking.screen_name ||
                      "Cinema"}{" "}
                    | {safeFormatDateTime(booking.starts_at)}
                  </p>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="max-w-[960px] mx-auto w-full px-4 py-6 grid gap-5 md:grid-cols-[1fr_380px] pb-24">
            {/* Left Column: Contact Details */}
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-vybhz-line p-5 space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-vybhz-ink">
                    Your Contact Details
                  </h2>
                  <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" /> For M-Tickets
                  </span>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-vybhz-slate block mb-1">
                    Email Address
                  </label>
                  <input
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value.trim())}
                    placeholder="name@example.com"
                    type="email"
                    className="w-full border border-vybhz-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-vybhz-purple focus:ring-2 focus:ring-vybhz-purple/15"
                  />
                  {contactEmail.length > 0 && !/^\S+@\S+\.\S+$/.test(contactEmail) && (
                    <p className="text-[11px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      Please enter a valid email address
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-vybhz-slate block mb-1">
                    Mobile Number
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-xs font-bold text-vybhz-slate border-r border-vybhz-line pr-2">
                      +91
                    </span>
                    <input
                      value={contactPhone}
                      onChange={(e) =>
                        setContactPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      placeholder="10-digit mobile number"
                      inputMode="tel"
                      maxLength={10}
                      className="w-full pl-14 pr-3.5 py-2.5 text-sm border border-vybhz-line rounded-xl outline-none focus:border-vybhz-purple focus:ring-2 focus:ring-vybhz-purple/15"
                    />
                  </div>
                  {contactPhone.length > 0 && !isValidIndianMobile(contactPhone) && (
                    <p className="text-[11px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      {contactPhone.length < 10
                        ? `10-digit mobile number required (${10 - contactPhone.length} more digit${10 - contactPhone.length === 1 ? "" : "s"})`
                        : "Mobile number must start with 6, 7, 8, or 9"}
                    </p>
                  )}
                </div>
                <p className="text-[11px] text-vybhz-slate">
                  Your verified e-ticket and booking reference will be sent to
                  these details.
                </p>
              </div>
            </div>

            {/* Right Column: Order Breakdown & Payment Button */}
            <div className="bg-white rounded-2xl border border-vybhz-line h-fit shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-vybhz-line text-base font-bold text-vybhz-ink flex items-center gap-2">
                <Ticket className="h-4 w-4 text-vybhz-purple" />
                <span>Order Summary</span>
              </div>
              <div className="p-5 space-y-3 text-xs">
                {/* Tickets */}
                <div className="flex justify-between gap-3">
                  <span className="text-vybhz-slate">
                    Tickets ({(booking.seat_codes || []).join(", ")})
                  </span>
                  <span className="font-semibold text-vybhz-ink">
                    {formatRupees(booking.ticket_paise || 0)}
                  </span>
                </div>

                {/* Food items (if any added) */}
                {Object.entries(cart)
                  .filter(([, q]) => q > 0)
                  .map(([itemId, q]) => {
                    const menuItem = menu.find((m) => m.id === itemId);
                    return (
                      <div key={itemId} className="flex justify-between gap-3 text-vybhz-slate">
                        <span>
                          {menuItem?.name || "Snack"} × {q}
                        </span>
                        <span className="font-semibold text-vybhz-ink">
                          {formatRupees((menuItem?.price_paise || 0) * q)}
                        </span>
                      </div>
                    );
                  })}

                {/* Convenience fee */}
                {(booking.convenience_fee_paise || 0) > 0 && (
                  <div className="space-y-1 pt-2 border-t border-vybhz-line text-vybhz-slate">
                    <div className="flex justify-between">
                      <span>Convenience Fees &amp; Taxes</span>
                      <span className="font-semibold text-vybhz-ink">
                        {formatRupees(booking.convenience_fee_paise || 0)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Amount Payable */}
                <div className="border-t border-dashed border-vybhz-line pt-3 flex justify-between text-sm">
                  <span className="font-bold text-vybhz-ink">Total Amount</span>
                  <span className="font-extrabold text-vybhz-purple text-base">
                    {formatRupees(
                      (booking.total_paise || booking.ticket_paise || 0) +
                        Object.entries(cart).reduce((acc, [id, q]) => {
                          const item = menu.find((m) => m.id === id);
                          return acc + (item ? item.price_paise * q : 0);
                        }, 0),
                    )}
                  </span>
                </div>

                {/* Payment Method Selector (hidden for free bookings & native Capacitor) */}
                <PaymentMethodSelector
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  visible={
                    (booking.total_paise || booking.ticket_paise || 0) +
                      Object.entries(cart).reduce((acc, [id, q]) => {
                        const item = menu.find((m) => m.id === id);
                        return acc + (item ? item.price_paise * q : 0);
                      }, 0) >
                    0
                  }
                />
              </div>

              {/* Action buttons */}
              <div className="p-5 pt-0 space-y-2.5">
                <p className="text-[11px] text-vybhz-slate leading-tight">
                  By proceeding, you agree to our{" "}
                  <button
                    type="button"
                    onClick={() => setShowTerms(true)}
                    className="text-vybhz-purple underline font-medium hover:text-vybhz-pink cursor-pointer"
                  >
                    Terms of Service
                  </button>{" "}
                  and{" "}
                  <button
                    type="button"
                    onClick={() => setShowTerms(true)}
                    className="text-vybhz-purple underline font-medium hover:text-vybhz-pink cursor-pointer"
                  >
                    Cancellation Policy
                  </button>
                  .
                </p>
                <button
                  type="button"
                  onClick={startPay}
                  disabled={saving}
                  className="w-full bg-gradient-to-r from-vybhz-pink to-vybhz-purple hover:opacity-95 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-vybhz-purple/20 transition"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                    </>
                  ) : (
                    <>
                      {(booking.total_paise || booking.ticket_paise || 0) +
                        Object.entries(cart).reduce((acc, [id, q]) => {
                          const item = menu.find((m) => m.id === id);
                          return acc + (item ? item.price_paise * q : 0);
                        }, 0) >
                      0
                        ? `Pay ${formatRupees(
                            (booking.total_paise || booking.ticket_paise || 0) +
                              Object.entries(cart).reduce((acc, [id, q]) => {
                                const item = menu.find((m) => m.id === id);
                                return acc + (item ? item.price_paise * q : 0);
                              }, 0),
                          )} →`
                        : "Confirm Free Booking"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </main>
        </div>
      )}

      {/* ── Modals ── */}
      <TermsModal
        isOpen={showTerms}
        amountLabel={formatRupees(
          (booking.total_paise || booking.ticket_paise || 0) +
            Object.entries(cart).reduce((acc, [id, q]) => {
              const item = menu.find((m) => m.id === id);
              return acc + (item ? item.price_paise * q : 0);
            }, 0),
        )}
        onClose={() => setShowTerms(false)}
        onAccept={() => {
          setShowTerms(false);
          sessionStorage.setItem(`terms_accepted_${bookingId}`, "true");
          const c = knownContact();
          const cleanPhone = sanitizeMobileNumber(c.phone);
          goPay({ email: c.email, phone: cleanPhone });
        }}
      />

      <AuthModal
        isOpen={showContact}
        initialEmail={knownContact().email}
        initialPhone={knownContact().phone}
        onClose={() => setShowContact(false)}
        onSubmit={(d: Contact) => {
          setShowContact(false);
          setContactEmail(d.email);
          setContactPhone(d.phone);
          localStorage.setItem("vybhz_contact_details", JSON.stringify(d));
          goPay(d);
        }}
      />

      {/* Confirming Overlay */}
      {isConfirming && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-3 bg-[#0f1117] text-white px-6 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
          <p className="text-lg font-semibold">Confirming your payment...</p>
          <p className="text-sm text-white/80">
            Please do not close or refresh this page.
          </p>
        </div>
      )}
    </>
  );
}
