import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, unwrap } from "@/api/client";
import {
  ChevronDown,
  Info,
  Coffee,
  Smartphone,
  Navigation,
  MapPin,
  X,
  Search,
  Languages,
  Check,
  Calendar,
} from "lucide-react";
import { withCity } from "@/lib/cityLink";
import { SeatVehicle } from "@/pages/SeatVehicle";

export interface ShowtimeSlot {
  id: string;
  screen_name: string;
  starts_at: string;
  language: string;
  format: string;
  availability_status?: "AVAILABLE" | "FAST_FILLING" | "ALMOST_FULL" | "SOLD_OUT";
  available_seats?: number;
  total_seats?: number;
}

export interface VenueGroup {
  venue_id: string;
  venue_name: string;
  city: string;
  address: string | null;
  showtimes: ShowtimeSlot[];
}

const MAX_TICKETS = 10;

function istDateKey(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
}

function istTimeLabel(iso: string): string {
  return new Date(iso)
    .toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
}

function dateTabParts(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return {
    weekday: dt.toLocaleDateString("en-IN", {
      weekday: "short",
      timeZone: "UTC",
    }),
    day: dt.toLocaleDateString("en-IN", { day: "2-digit", timeZone: "UTC" }),
    month: dt.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
  };
}

function matchesCity(vCity?: string | null, targetCity?: string | null): boolean {
  if (!vCity || !targetCity) return false;
  const a = vCity.toLowerCase().trim();
  const b = targetCity.toLowerCase().trim();
  if (a === b) return true;
  if ((a === "bangalore" || a === "bengaluru") && (b === "bangalore" || b === "bengaluru")) return true;
  if ((a === "kochi" || a === "cochin") && (b === "kochi" || b === "cochin")) return true;
  if ((a === "chennai" || a === "madras") && (b === "chennai" || b === "madras")) return true;
  return false;
}

function getCityState(city: string): string {
  const c = (city || "").toLowerCase();
  if (c.includes("bang") || c.includes("beng")) return "Karnataka";
  if (c.includes("chennai") || c.includes("madras")) return "Tamil Nadu";
  if (c.includes("kochi") || c.includes("cochin")) return "Kerala";
  return "India";
}

function CinemaLogoBadge({ venueName }: { venueName: string }) {
  const name = (venueName || "").toLowerCase();
  if (name.includes("pvr")) {
    return (
      <div className="flex flex-col items-center justify-center bg-black px-2 py-1 rounded-md border border-[#F5A623]/40 shadow-xs shrink-0 mt-0.5 min-w-[48px]">
        <span className="text-[11px] font-black tracking-widest text-[#F5A623] font-serif leading-none">PVR</span>
        <span className="text-[5.5px] tracking-widest text-amber-200/90 uppercase font-semibold leading-none mt-0.5">CINEMAS</span>
      </div>
    );
  }
  if (name.includes("ags")) {
    return (
      <div className="flex flex-col items-center justify-center bg-[#D32F2F] text-white px-2 py-1 rounded-md shadow-xs shrink-0 mt-0.5 min-w-[48px] border border-red-700">
        <span className="text-[11px] font-black tracking-wider leading-none">AGS</span>
        <span className="text-[5.5px] tracking-widest text-white/90 uppercase font-semibold leading-none mt-0.5">CINEMAS</span>
      </div>
    );
  }
  if (name.includes("inox")) {
    return (
      <div className="flex flex-col items-center justify-center bg-[#003366] text-white px-2 py-1 rounded-md border border-blue-900 shadow-xs shrink-0 mt-0.5 min-w-[48px]">
        <span className="text-[11px] font-black tracking-wider leading-none">IN<span className="text-[#FFCC00]">O</span>X</span>
        <span className="text-[5.5px] tracking-widest text-blue-200 uppercase font-semibold leading-none mt-0.5">CINEMAS</span>
      </div>
    );
  }
  if (name.includes("cinepolis") || name.includes("cinépolis")) {
    return (
      <div className="flex flex-col items-center justify-center bg-[#0B1E36] text-white px-1.5 py-1 rounded-md border border-blue-950 shadow-xs shrink-0 mt-0.5 min-w-[48px]">
        <div className="flex items-center gap-0.5 leading-none">
          <span className="text-[10px] font-extrabold tracking-tight lowercase">cinépolis</span>
          <span className="text-[#FFD100] text-[6px] font-bold">★</span>
        </div>
        <span className="text-[5px] tracking-wider text-blue-300 uppercase font-semibold leading-none mt-0.5">THEATRES</span>
      </div>
    );
  }
  const shortName = (venueName.trim().split(" ")[0] || "CINEMA").slice(0, 7).toUpperCase();
  return (
    <div className="flex flex-col items-center justify-center bg-vybhz-ink text-white px-2 py-1 rounded-md shadow-xs shrink-0 mt-0.5 min-w-[48px]">
      <span className="text-[9px] font-black tracking-wide uppercase leading-none truncate max-w-[54px]">{shortName}</span>
      <span className="text-[5px] tracking-widest text-gray-300 uppercase font-semibold leading-none mt-0.5">CINEMA</span>
    </div>
  );
}

interface MovieShowtimesPanelProps {
  movieTitle: string;
  movieLanguage?: string;
  venues?: VenueGroup[];
  city: string;
}

export function MovieShowtimesPanel({
  movieTitle,
  movieLanguage,
  venues,
  city,
}: MovieShowtimesPanelProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ticketCount = Math.min(10, Math.max(1, parseInt(searchParams.get("qty") || "2", 10)));

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [langFormatFilter, setLangFormatFilter] = useState<string>(
    () => searchParams.get("filter") || "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [openDropdown, setOpenDropdown] = useState<"langFormat" | null>(null);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [tempTicketCount, setTempTicketCount] = useState(ticketCount);
  const [selectedCinemaInfo, setSelectedCinemaInfo] = useState<VenueGroup | null>(null);

  const [showtimePricingMap, setShowtimePricingMap] = useState<
    Record<string, Array<{ price: string; tier: string; status: string; statusColor: string }>>
  >({});

  useEffect(() => {
    const f = searchParams.get("filter");
    if (f) setLangFormatFilter(f);
  }, [searchParams]);

  const now = Date.now();

  const venuesInCity = useMemo(
    () => (venues ?? []).filter((v) => matchesCity(v.city, city)),
    [venues, city],
  );

  const dateKeys = useMemo(
    () =>
      Array.from(
        new Set(
          venuesInCity.flatMap((v) =>
            v.showtimes
              .filter((s) => new Date(s.starts_at).getTime() > now)
              .map((s) => istDateKey(s.starts_at)),
          ),
        ),
      ).sort(),
    [venuesInCity, now],
  );

  const activeDate = selectedDate ?? dateKeys[0] ?? null;

  const langFormatOptions = useMemo(() => {
    const set = new Set<string>();
    venuesInCity.forEach((v) =>
      v.showtimes
        .filter((s) => new Date(s.starts_at).getTime() > now)
        .forEach((s) => {
          const langs = (s.language || "")
            .split(/[,/&|]+/)
            .map((str) => str.trim())
            .filter(Boolean);
          const fmt = s.format || "2D";
          if (langs.length > 0) {
            langs.forEach((l) =>
              set.add(`${l.charAt(0).toUpperCase() + l.slice(1).toLowerCase()} - ${fmt}`),
            );
          } else {
            set.add(`${(movieLanguage || "Tamil").split(/[,/&|]+/)[0].trim()} - ${fmt}`);
          }
        }),
    );
    return Array.from(set).sort();
  }, [venuesInCity, movieLanguage, now]);

  const venuesForDate = useMemo(() => {
    if (!activeDate) return [];
    return venuesInCity
      .map((v) => ({
        ...v,
        showtimes: v.showtimes
          .filter((s) => new Date(s.starts_at).getTime() > now)
          .filter((s) => istDateKey(s.starts_at) === activeDate)
          .filter((s) => {
            if (!langFormatFilter || langFormatFilter === "all") return true;
            const filterLower = langFormatFilter.toLowerCase().trim();
            const slotLang = (s.language || "").toLowerCase().trim();
            const slotFmt = (s.format || "2D").toLowerCase().trim();
            const slotLangFmt = `${slotLang} - ${slotFmt}`;
            if (slotLangFmt === filterLower || slotLang === filterLower) return true;
            const slotLangs = slotLang.split(/[,/&|]+/).map((l) => l.trim());
            if (slotLangs.includes(filterLower)) return true;
            const parts = filterLower.split("-").map((p) => p.trim());
            if (parts.length === 2) {
              const [reqLang, reqFmt] = parts;
              const matchesLang = slotLangs.includes(reqLang) || slotLang.includes(reqLang);
              const is2D = !slotFmt.includes("3d");
              const matchesFmt =
                reqFmt === "2d" ? is2D : slotFmt.includes(reqFmt) || reqFmt.includes(slotFmt);
              return matchesLang && matchesFmt;
            }
            return false;
          })
          .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()),
      }))
      .filter((v) =>
        searchQuery ? v.venue_name.toLowerCase().includes(searchQuery.toLowerCase()) : true,
      )
      .filter((v) => v.showtimes.length > 0);
  }, [activeDate, venuesInCity, now, langFormatFilter, searchQuery]);

  const fetchShowtimePricing = useCallback(
    async (slotId: string) => {
      if (showtimePricingMap[slotId]) return;
      try {
        const data = await unwrap<any>(api.get(`/showtimes/${slotId}/seat-map`));
        if (!data) return;
        const allSeats: any[] = [];
        if (Array.isArray(data.seats) && data.seats.length > 0) {
          allSeats.push(...data.seats);
        } else if (Array.isArray(data.rows)) {
          data.rows.forEach((r: any) => {
            (r.seats || []).forEach((s: any) => {
              allSeats.push({
                row_label: r.label,
                price_paise: s.price_paise || r.price_paise || 25000,
                is_available: s.status === "AVAILABLE",
              });
            });
          });
        }
        const rawRows: Record<string, { price_paise: number; seats: any[] }> = {};
        allSeats.forEach((seat) => {
          if (!rawRows[seat.row_label]) {
            rawRows[seat.row_label] = { price_paise: seat.price_paise, seats: [] };
          }
          rawRows[seat.row_label].seats.push(seat);
        });
        const tiers: { name: string; price_paise: number; totalSeats: number; availSeats: number }[] = [];
        Object.values(rawRows).forEach((rowData) => {
          const priceRupees = rowData.price_paise / 100;
          const tierName =
            priceRupees >= 350
              ? "RECLINER"
              : priceRupees >= 250
                ? "PRIME PLUS"
                : priceRupees >= 200
                  ? "PRIME"
                  : "CLASSIC";
          let existing = tiers.find((t) => t.price_paise === rowData.price_paise);
          if (!existing) {
            existing = { name: tierName, price_paise: rowData.price_paise, totalSeats: 0, availSeats: 0 };
            tiers.push(existing);
          }
          existing.totalSeats += rowData.seats.length;
          existing.availSeats += rowData.seats.filter((s) => s.is_available).length;
        });
        tiers.sort((a, b) => b.price_paise - a.price_paise);
        const parsedTiers = tiers.map((t) => {
          const isFillingFast = t.totalSeats > 0 && t.availSeats / t.totalSeats < 0.4;
          return {
            price: `₹ ${(t.price_paise / 100).toFixed(2)}`,
            tier: t.name,
            status: isFillingFast ? "Filling Fast" : "Available",
            statusColor: isFillingFast ? "text-[#FFB000]" : "text-[#34A853]",
          };
        });
        if (parsedTiers.length > 0) {
          setShowtimePricingMap((prev) => ({ ...prev, [slotId]: parsedTiers }));
        }
      } catch {
        // non-fatal
      }
    },
    [showtimePricingMap],
  );

  const isSelectedSlotCouple = useMemo(() => {
    if (!selectedSlotId) return false;
    const slot = venuesInCity.flatMap((v) => v.showtimes).find((s) => s.id === selectedSlotId);
    return Boolean(
      slot?.screen_name?.toLowerCase().includes("couple") ||
        slot?.format?.toLowerCase().includes("couple"),
    );
  }, [selectedSlotId, venuesInCity]);

  const handleShowtimeClick = (slotId: string) => {
    setSelectedSlotId(slotId);
    const slot = venuesInCity.flatMap((v) => v.showtimes).find((s) => s.id === slotId);
    const isCouple = Boolean(
      slot?.screen_name?.toLowerCase().includes("couple") ||
        slot?.format?.toLowerCase().includes("couple"),
    );
    let qty = ticketCount;
    if (isCouple && (qty % 2 !== 0 || qty < 2)) {
      qty = Math.max(2, qty % 2 === 1 ? qty + 1 : 2);
    }
    setTempTicketCount(qty);
    setShowTicketModal(true);
    if (!showtimePricingMap[slotId]) {
      fetchShowtimePricing(slotId);
    }
  };

  const handleTicketChangeConfirm = () => {
    setShowTicketModal(false);
    const p = new URLSearchParams(searchParams);
    p.set("qty", tempTicketCount.toString());
    setSearchParams(p, { replace: true });

    if (selectedSlotId) {
      try {
        const parentVenue = venuesInCity.find((v) =>
          v.showtimes.some((s) => s.id === selectedSlotId),
        );
        if (parentVenue) {
          sessionStorage.setItem(
            "vybhz_venue_showtimes",
            JSON.stringify({
              venue_name: parentVenue.venue_name,
              movie_title: movieTitle,
              showtimes: parentVenue.showtimes.map((s) => ({
                id: s.id,
                starts_at: s.starts_at,
                format: s.format,
                screen_name: s.screen_name,
                language: s.language,
              })),
            }),
          );
        }
      } catch {
        // non-fatal
      }
      navigate(withCity(`/showtimes/${selectedSlotId}/seat-map?qty=${tempTicketCount}`, city));
    }
  };

  const currentSlotTiers = useMemo(() => {
    if (selectedSlotId && showtimePricingMap[selectedSlotId]?.length) {
      return showtimePricingMap[selectedSlotId];
    }
    return [
      { tier: "RECLINER", price: "₹500", status: "FILLING FAST", statusColor: "text-[#E5A100]" },
      { tier: "ELITE", price: "₹210", status: "AVAILABLE", statusColor: "text-[#34A853]" },
      { tier: "CLASSIC", price: "₹170", status: "AVAILABLE", statusColor: "text-[#34A853]" },
    ];
  }, [selectedSlotId, showtimePricingMap]);

  if (dateKeys.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-vybhz-line p-10 text-center">
        <Calendar className="h-9 w-9 mx-auto text-vybhz-slate/40 mb-2.5" />
        <p className="text-base font-bold text-vybhz-ink">No showtimes available in {city}</p>
        <p className="text-xs text-vybhz-slate mt-1">
          Try switching your city to check upcoming screenings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Date chips + Format/Search bar */}
      <div className="bg-white rounded-2xl border border-vybhz-line p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Date Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 flex-1">
            {dateKeys.map((dk) => {
              const { weekday, day, month } = dateTabParts(dk);
              const isActive = activeDate === dk;
              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setSelectedDate(dk)}
                  className={`min-w-[64px] px-3 py-2 rounded-xl flex flex-col items-center justify-center transition cursor-pointer shrink-0 border ${
                    isActive
                      ? "bg-vybhz-purple border-vybhz-purple text-white shadow-xs"
                      : "bg-vybhz-bg border-vybhz-line text-vybhz-ink hover:border-vybhz-purple/40"
                  }`}
                >
                  <span className={`text-[10px] font-semibold uppercase ${isActive ? "text-white/85" : "text-vybhz-slate"}`}>
                    {weekday}
                  </span>
                  <span className="text-sm font-extrabold leading-tight">
                    {day} {month}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Cinema & Format Filter */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-vybhz-slate" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cinema..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-vybhz-line bg-vybhz-bg text-xs text-vybhz-ink outline-none focus:border-vybhz-purple"
              />
            </div>

            {langFormatOptions.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((p) => (p === "langFormat" ? null : "langFormat"))}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    langFormatFilter !== "all"
                      ? "bg-vybhz-mist border-vybhz-purple text-vybhz-purple"
                      : "bg-vybhz-bg border-vybhz-line text-vybhz-ink hover:border-vybhz-purple/40"
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{langFormatFilter === "all" ? "All Formats" : langFormatFilter}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === "langFormat" && (
                  <div className="absolute right-0 mt-2 z-40 bg-white border border-vybhz-line rounded-xl shadow-xl py-1.5 min-w-[190px]">
                    <button
                      type="button"
                      onClick={() => {
                        setLangFormatFilter("all");
                        setOpenDropdown(null);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-vybhz-bg cursor-pointer"
                    >
                      <span>All Formats</span>
                      {langFormatFilter === "all" && <Check className="w-3.5 h-3.5 text-vybhz-purple" />}
                    </button>
                    {langFormatOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setLangFormatFilter(opt);
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-vybhz-bg cursor-pointer"
                      >
                        <span>{opt}</span>
                        {langFormatFilter.toLowerCase() === opt.toLowerCase() && (
                          <Check className="w-3.5 h-3.5 text-vybhz-purple" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cinemas & Showtimes List */}
      <div className="bg-white rounded-2xl border border-vybhz-line divide-y divide-vybhz-line overflow-hidden">
        {venuesForDate.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-vybhz-ink">No matching showtimes for this date</p>
            <button
              type="button"
              onClick={() => {
                setLangFormatFilter("all");
                setSearchQuery("");
              }}
              className="mt-3 px-4 py-1.5 rounded-xl bg-vybhz-purple text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          venuesForDate.map((venue) => (
            <div key={venue.venue_id} className="p-4 sm:p-5 space-y-3 hover:bg-vybhz-bg/40 transition">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CinemaLogoBadge venueName={venue.venue_name} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3
                        onClick={() => setSelectedCinemaInfo(venue)}
                        className="text-sm sm:text-base font-bold text-vybhz-ink hover:text-vybhz-purple transition cursor-pointer truncate"
                      >
                        {venue.venue_name}
                      </h3>
                      <Info
                        onClick={() => setSelectedCinemaInfo(venue)}
                        className="h-3.5 w-3.5 text-vybhz-slate shrink-0 cursor-pointer hover:text-vybhz-purple"
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                        <Coffee className="h-2.5 w-2.5" /> F&amp;B
                      </span>
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                        <Smartphone className="h-2.5 w-2.5" /> M-Ticket
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Format + Time Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {venue.showtimes.map((slot) => {
                  const isPast = new Date(slot.starts_at).getTime() < now;
                  const availStatus = slot.availability_status || "AVAILABLE";
                  const isSoldOut = availStatus === "SOLD_OUT";
                  const isAlmostFull = availStatus === "ALMOST_FULL";
                  const isFastFilling = availStatus === "FAST_FILLING";
                  const isDisabled = isPast || isSoldOut;

                  let buttonStyle =
                    "border border-vybhz-line hover:border-vybhz-purple bg-white text-vybhz-ink";
                  if (isDisabled) {
                    buttonStyle = "border border-gray-200 text-gray-300 cursor-not-allowed bg-gray-50";
                  } else if (isAlmostFull) {
                    buttonStyle = "border border-rose-300 bg-rose-50/50 text-rose-700 hover:border-rose-500";
                  } else if (isFastFilling) {
                    buttonStyle = "border border-amber-300 bg-amber-50/50 text-amber-800 hover:border-amber-500";
                  }

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={isDisabled}
                      onMouseEnter={() => fetchShowtimePricing(slot.id)}
                      onClick={() => {
                        if (!isDisabled) handleShowtimeClick(slot.id);
                      }}
                      className={`rounded-xl px-3.5 py-2 min-w-[92px] text-center transition cursor-pointer flex flex-col items-center justify-center ${buttonStyle}`}
                    >
                      <span className="text-xs sm:text-sm font-bold leading-none">
                        {istTimeLabel(slot.starts_at)}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide mt-1 opacity-75">
                        {isSoldOut
                          ? "Housefull"
                          : isAlmostFull
                            ? "Almost Full"
                            : isFastFilling
                              ? "Fast Filling"
                              : slot.format || "2D"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Seat Quantity Modal (Exact BuyTicketsPage flow) */}
      {showTicketModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowTicketModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-[420px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-6 pb-2 text-center">
              <h2 className="text-lg font-bold text-vybhz-ink">How many seats?</h2>
              {isSelectedSlotCouple && (
                <p className="text-xs text-vybhz-pink font-semibold mt-1">
                  Couple Recliner: Select tickets in pairs of 2
                </p>
              )}
            </div>
            <div className="flex items-center justify-center py-4">
              <SeatVehicle count={tempTicketCount} />
            </div>
            <div className="flex items-center justify-between px-6 pt-2 pb-5">
              {Array.from({ length: MAX_TICKETS }, (_, i) => i + 1).map((n) => {
                const isOddOnCouple = isSelectedSlotCouple && n % 2 !== 0;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={isOddOnCouple}
                    onClick={() => setTempTicketCount(n)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold transition ${
                      isOddOnCouple
                        ? "opacity-30 cursor-not-allowed text-gray-300"
                        : tempTicketCount === n
                          ? "bg-vybhz-purple text-white shadow-md font-bold cursor-pointer"
                          : "text-vybhz-ink hover:bg-vybhz-bg cursor-pointer"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-vybhz-line px-6 py-4">
              <div className="flex items-center justify-around text-center gap-3">
                {currentSlotTiers.map((t, idx) => (
                  <div key={idx} className="flex flex-col items-center">
                    <span className="text-[11px] font-semibold text-vybhz-slate uppercase">{t.tier}</span>
                    <span className="text-sm font-bold text-vybhz-ink mt-0.5">{t.price}</span>
                    <span className={`text-[10px] font-bold uppercase mt-0.5 ${t.statusColor}`}>
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-4 bg-white border-t border-vybhz-line">
              <button
                type="button"
                onClick={handleTicketChangeConfirm}
                className="w-full bg-vybhz-purple hover:bg-vybhz-pink text-white font-bold rounded-xl py-3 text-sm transition cursor-pointer"
              >
                Select Seats
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinema Info Modal */}
      {selectedCinemaInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedCinemaInfo(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-[440px] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-vybhz-line">
              <h3 className="text-base font-bold text-vybhz-ink truncate pr-4">
                {selectedCinemaInfo.venue_name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedCinemaInfo(null)}
                className="w-7 h-7 rounded-full bg-vybhz-bg hover:bg-vybhz-mist flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-vybhz-purple shrink-0 mt-0.5" />
                <p className="text-xs text-vybhz-slate leading-relaxed">
                  {selectedCinemaInfo.address ||
                    `${selectedCinemaInfo.venue_name}, ${selectedCinemaInfo.city}, ${getCityState(selectedCinemaInfo.city)}`}
                </p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  selectedCinemaInfo.venue_name + ", " + selectedCinemaInfo.city,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-vybhz-purple p-1.5 rounded-full hover:bg-vybhz-mist shrink-0"
              >
                <Navigation className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
