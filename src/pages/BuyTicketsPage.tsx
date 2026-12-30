import { useEffect, useMemo, useState, useCallback } from "react";
import {
  useNavigate,
  useParams,
  useSearchParams,
  useLocation,
  Link,
} from "react-router-dom";

import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { api, unwrap } from "@/api/client";
import {
  ChevronDown,
  Heart,
  MapPin,
  Search,
  X,
  Info,
  Coffee,
  Smartphone,
  Navigation,
  Accessibility,
  Car,
  Utensils,
  PartyPopper,
  ArrowLeft,
  Languages,
  Check,
} from "lucide-react";
import { withCity } from "@/lib/cityLink";
import { LoadingPage } from "./LoadingPage";
import { SeatVehicle } from "./SeatVehicle";
import { AgeRestrictionModal } from "@/components/common/AgeRestrictionModal";

// --- Interfaces & Utility functions ---
interface ShowtimeSlot {
  id: string;
  screen_name: string;
  starts_at: string;
  language: string;
  format: string;
  availability_status?: "AVAILABLE" | "FAST_FILLING" | "ALMOST_FULL" | "SOLD_OUT";
  available_seats?: number;
  total_seats?: number;
}

interface VenueGroup {
  venue_id: string;
  venue_name: string;
  city: string;
  address: string | null;
  showtimes: ShowtimeSlot[];
}

interface MovieDetail {
  id: string;
  title: string;
  language: string;
  duration_min: number;
  certificate: string;
  genre: string;
  venues?: VenueGroup[];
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

  // PVR Cinemas Logo
  if (name.includes("pvr")) {
    return (
      <div
        className="flex flex-col items-center justify-center bg-black px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border border-[#F5A623]/40 shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px]"
        title="PVR Cinemas"
      >
        <span className="text-[10px] sm:text-[12px] font-black tracking-widest text-[#F5A623] font-serif leading-none">
          PVR
        </span>
        <span className="text-[5.5px] sm:text-[6px] tracking-widest text-amber-200/90 uppercase font-sans font-semibold leading-none mt-0.5">
          CINEMAS
        </span>
      </div>
    );
  }

  // AGS Cinemas Logo
  if (name.includes("ags")) {
    return (
      <div
        className="flex flex-col items-center justify-center bg-[#D32F2F] text-white px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px] border border-red-700"
        title="AGS Cinemas"
      >
        <span className="text-[10px] sm:text-[12px] font-black tracking-wider leading-none font-sans text-white">
          AGS
        </span>
        <span className="text-[5.5px] sm:text-[6px] tracking-widest text-white/90 uppercase font-sans font-semibold leading-none mt-0.5">
          CINEMAS
        </span>
      </div>
    );
  }

  // INOX Logo
  if (name.includes("inox")) {
    return (
      <div
        className="flex flex-col items-center justify-center bg-[#003366] text-white px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border border-blue-900 shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px]"
        title="INOX"
      >
        <span className="text-[10px] sm:text-[12px] font-black tracking-wider text-white leading-none font-sans">
          IN<span className="text-[#FFCC00]">O</span>X
        </span>
        <span className="text-[5.5px] sm:text-[6px] tracking-widest text-blue-200 uppercase font-sans font-semibold leading-none mt-0.5">
          CINEMAS
        </span>
      </div>
    );
  }

  // Cinépolis Logo
  if (name.includes("cinepolis") || name.includes("cinépolis")) {
    return (
      <div
        className="flex flex-col items-center justify-center bg-[#0B1E36] text-white px-1.5 py-0.5 sm:py-1 rounded-md border border-blue-950 shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px]"
        title="Cinépolis"
      >
        <div className="flex items-center gap-0.5 leading-none">
          <span className="text-[9px] sm:text-[11px] font-extrabold tracking-tight text-white font-sans lowercase">
            cinépolis
          </span>
          <span className="text-[#FFD100] text-[6px] sm:text-[7px] font-bold">★</span>
        </div>
        <span className="text-[5px] sm:text-[5.5px] tracking-wider text-blue-300 uppercase font-sans font-semibold leading-none mt-0.5">
          THEATRES
        </span>
      </div>
    );
  }

  // Sathyam Cinemas Logo
  if (name.includes("sathyam") || name.includes("spi")) {
    return (
      <div
        className="flex flex-col items-center justify-center bg-[#4A0E17] text-white px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border border-[#6B1422] shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px]"
        title="Sathyam Cinemas"
      >
        <span className="text-[8.5px] sm:text-[10px] font-black tracking-widest text-[#FFD700] uppercase font-sans leading-none">
          SATHYAM
        </span>
        <span className="text-[5px] sm:text-[5.5px] tracking-widest text-amber-100 uppercase font-sans font-semibold leading-none mt-0.5">
          CINEMAS
        </span>
      </div>
    );
  }

  // Independent / Other Cinemas: stylized brand initial badge
  const words = venueName.trim().split(" ");
  const shortName = (words[0] || "CINEMA").slice(0, 7).toUpperCase();
  return (
    <div
      className="flex flex-col items-center justify-center bg-gray-900 text-white px-1.5 py-0.5 sm:py-1 rounded-md shadow-xs shrink-0 mt-0.5 min-w-[46px] sm:min-w-[54px] border border-gray-800"
      title={venueName}
    >
      <span className="text-[9px] sm:text-[10px] font-black tracking-wide text-white uppercase font-sans leading-none truncate max-w-[50px] sm:max-w-[58px]">
        {shortName}
      </span>
      <span className="text-[5px] sm:text-[5.5px] tracking-widest text-gray-300 uppercase font-sans font-semibold leading-none mt-0.5">
        CINEMA
      </span>
    </div>
  );
}

type PreferredTime = "any" | "morning" | "afternoon" | "evening" | "night";

function istHour(iso: string): number {
  return Number(
    new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false,
    }),
  );
}
const PRICE_RANGES = [
  { label: "₹0 - ₹200", min: 0, max: 200 },
  { label: "₹201 - ₹300", min: 201, max: 300 },
  { label: "₹301 - ₹400", min: 301, max: 400 },
  { label: "₹401 - ₹500", min: 401, max: 500 },
  { label: "₹501 - ₹600", min: 501, max: 600 },
  { label: "₹601 - ₹700", min: 601, max: 700 },
];
function matchesPriceRange(
  tiers: Array<{ price: string }> | undefined,
  selectedRanges: { min: number; max: number }[],
): boolean {
  if (selectedRanges.length === 0) return true;
  if (!tiers || tiers.length === 0) return true; // pricing not fetched yet, don't hide
  return tiers.some((t) => {
    const price = parseFloat(t.price.replace(/[^0-9.]/g, ""));
    return selectedRanges.some((r) => price >= r.min && price <= r.max);
  });
}
function matchesPreferredTime(iso: string, pref: PreferredTime): boolean {
  if (pref === "any") return true;
  const h = istHour(iso);
  if (pref === "morning") return h < 12;
  if (pref === "afternoon") return h >= 12 && h < 16;
  if (pref === "evening") return h >= 16 && h < 21;
  return h >= 21;
}

export default function BuyTicketsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const city = searchParams.get("city") || "Kochi";

  const ticketCount = Math.min(
    10,
    Math.max(1, parseInt(searchParams.get("qty") || "2", 10)),
  );

  const initialMovie = (location.state as any)?.movie as MovieDetail | null;
  const [movie, setMovie] = useState<MovieDetail | null>(initialMovie);
  const [loading, setLoading] = useState(!initialMovie);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [tempTicketCount, setTempTicketCount] = useState(ticketCount);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [langFormatFilter, setLangFormatFilter] = useState<string>(
    () => searchParams.get("filter") || "all",
  );
  useEffect(() => {
    const filterFromUrl = searchParams.get("filter");
    if (filterFromUrl) {
      setLangFormatFilter(filterFromUrl);
    }
  }, [searchParams]);
  const [preferredTime, setPreferredTime] = useState<PreferredTime>("any");
  const [openDropdown, setOpenDropdown] = useState<
    "langFormat" | "time" | "price" | "special" | "other" | "sort" | null
  >(null);
  const [showSubtitleNotice, setShowSubtitleNotice] = useState(true);
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<
    { min: number; max: number }[]
  >([]);
  const [selectedSpecialFormats, setSelectedSpecialFormats] = useState<
    string[]
  >([]);
  const [selectedOtherFilters, setSelectedOtherFilters] = useState<string[]>(
    [],
  );
  const [sortBy, setSortBy] = useState<"relevance" | "popularity" | "distance">(
    "relevance",
  );
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [selectedCinemaInfo, setSelectedCinemaInfo] =
    useState<VenueGroup | null>(null);

  const [showtimePricingMap, setShowtimePricingMap] = useState<
    Record<
      string,
      Array<{
        price: string;
        tier: string;
        status: string;
        statusColor: string;
      }>
    >
  >({});

  const now = Date.now();

  const venuesInCity = useMemo(() => {
    return (movie?.venues ?? []).filter(
      (v) => matchesCity(v.city, city),
    );
  }, [movie, city]);

  const dateKeys = useMemo(() => {
    return Array.from(
      new Set(
        venuesInCity.flatMap((v) =>
          v.showtimes
            .filter((s) => new Date(s.starts_at).getTime() > now)
            .map((s) => istDateKey(s.starts_at)),
        ),
      ),
    ).sort();
  }, [venuesInCity, now]);

  const activeDate = selectedDate ?? dateKeys[0] ?? null;

  const distinctLanguages = useMemo(() => {
    const set = new Set<string>();
    if (movie?.language) {
      movie.language.split(/[,/&|]+/).forEach((l) => {
        const clean = l.trim();
        if (clean) set.add(clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase());
      });
    }
    venuesInCity.forEach((v) =>
      v.showtimes.forEach((s) => {
        if (s.language) {
          s.language.split(/[,/&|]+/).forEach((l: string) => {
            const clean = l.trim();
            if (clean) set.add(clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase());
          });
        }
      })
    );
    return Array.from(set).sort();
  }, [venuesInCity, movie?.language]);

  const langFormatOptions = useMemo(() => {
    const set = new Set<string>();
    venuesInCity.forEach((v) =>
      v.showtimes
        .filter((s) => new Date(s.starts_at).getTime() > now)
        .forEach((s) => {
          const langs = (s.language || "")
            .split(/[,/&|]+/)
            .map((str: string) => str.trim())
            .filter(Boolean);
          const fmt = s.format || "2D";
          if (langs.length > 0) {
            langs.forEach((l) => set.add(`${l.charAt(0).toUpperCase() + l.slice(1).toLowerCase()} - ${fmt}`));
          } else {
            set.add(`${(movie?.language || "Tamil").split(/[,/&|]+/)[0].trim()} - ${fmt}`);
          }
        }),
    );
    return Array.from(set).sort();
  }, [venuesInCity, movie?.language, now]);

  const genres = useMemo(() => {
    if (!movie?.genre) return ["Action", "Thriller"];
    if (Array.isArray(movie.genre)) return movie.genre;
    return movie.genre
      .split(",")
      .map((g) => g.trim())
      .filter(Boolean);
  }, [movie?.genre]);

  const venuesForDate = useMemo(() => {
    if (!activeDate) return [];
    let list = venuesInCity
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

            if (slotLangFmt === filterLower) return true;
            if (slotLang === filterLower) return true;

            const slotLangs = slotLang.split(/[,/&|]+/).map((l: string) => l.trim());
            if (slotLangs.includes(filterLower)) return true;

            const parts = filterLower.split("-").map((p) => p.trim());
            if (parts.length === 2) {
              const [reqLang, reqFmt] = parts;
              const matchesLang = slotLangs.includes(reqLang) || slotLang.includes(reqLang);
              const is2D = !slotFmt.includes("3d");
              const matchesFmt =
                reqFmt === "2d"
                  ? is2D
                  : slotFmt.includes(reqFmt) || reqFmt.includes(slotFmt);
              return matchesLang && matchesFmt;
            }
            return false;
          })
          .filter((s) => {
            if (selectedSpecialFormats.length === 0) return true;
            return selectedSpecialFormats.some((fmt) => {
              const fmtLower = fmt.toLowerCase().trim();
              const sFormatLower = (s.format || "").toLowerCase().trim();
              const sScreenLower = (s.screen_name || "").toLowerCase().trim();
              if (fmtLower.includes("couple")) {
                return (
                  sScreenLower.includes("couple") ||
                  sFormatLower.includes("couple")
                );
              }
              if (fmtLower === "4k") {
                return sFormatLower.includes("4k") || sScreenLower.includes("4k");
              }
              if (fmtLower === "imax") {
                return sFormatLower.includes("imax") || sScreenLower.includes("imax");
              }
              if (fmtLower.includes("dolby") || fmtLower.includes("atmos")) {
                return (
                  sFormatLower.includes("dolby") ||
                  sFormatLower.includes("atmos") ||
                  sScreenLower.includes("dolby") ||
                  sScreenLower.includes("atmos")
                );
              }
              return (
                sFormatLower.includes(fmtLower) ||
                sScreenLower.includes(fmtLower)
              );
            });
          })
          .filter((s) =>
            matchesPriceRange(showtimePricingMap[s.id], selectedPriceRanges),
          )
          .filter((s) => matchesPreferredTime(s.starts_at, preferredTime))
          .sort(
            (a, b) =>
              new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
          ),
      }))
      .filter((v) =>
        searchQuery
          ? v.venue_name.toLowerCase().includes(searchQuery.toLowerCase())
          : true,
      )
      .filter((v) => v.showtimes.length > 0);

    if (sortBy === "popularity") {
      list = [...list].sort((a, b) => b.showtimes.length - a.showtimes.length);
    } else if (sortBy === "distance") {
      list = [...list].sort((a, b) => a.venue_name.localeCompare(b.venue_name));
    }
    return list;
  }, [
    activeDate,
    venuesInCity,
    now,
    langFormatFilter,
    selectedSpecialFormats,
    selectedPriceRanges,
    preferredTime,
    searchQuery,
    sortBy,
    showtimePricingMap,
  ]);

  const fetchShowtimePricing = useCallback(
    async (slotId: string) => {
      if (showtimePricingMap[slotId]) return;
      try {
        const data = await unwrap<any>(
          api.get(`/showtimes/${slotId}/seat-map`),
        );
        if (data) {
          const allSeats: any[] = [];
          if (
            data.seats &&
            Array.isArray(data.seats) &&
            data.seats.length > 0
          ) {
            allSeats.push(...data.seats);
          } else if (data.rows && Array.isArray(data.rows)) {
            data.rows.forEach((r: any) => {
              if (r.seats && Array.isArray(r.seats)) {
                r.seats.forEach((s: any) => {
                  allSeats.push({
                    row_label: r.label,
                    price_paise: s.price_paise || r.price_paise || 25000,
                    is_available: s.status === "AVAILABLE",
                  });
                });
              }
            });
          }

          const rawRows: Record<string, { price_paise: number; seats: any[] }> =
            {};
          allSeats.forEach((seat) => {
            if (!rawRows[seat.row_label]) {
              rawRows[seat.row_label] = {
                price_paise: seat.price_paise,
                seats: [],
              };
            }
            rawRows[seat.row_label].seats.push(seat);
          });

          const tiers: {
            name: string;
            price_paise: number;
            totalSeats: number;
            availSeats: number;
          }[] = [];
          Object.entries(rawRows).forEach(([_, rowData]) => {
            let tierName = "CLASSIC";
            const priceRupees = rowData.price_paise / 100;
            if (priceRupees >= 350) tierName = "RECLINER";
            else if (priceRupees >= 250) tierName = "PRIME PLUS";
            else if (priceRupees >= 200) tierName = "PRIME";

            let existing = tiers.find(
              (t) => t.price_paise === rowData.price_paise,
            );
            if (!existing) {
              existing = {
                name: tierName,
                price_paise: rowData.price_paise,
                totalSeats: 0,
                availSeats: 0,
              };
              tiers.push(existing);
            }
            existing.totalSeats += rowData.seats.length;
            existing.availSeats += rowData.seats.filter(
              (s) => s.is_available,
            ).length;
          });

          tiers.sort((a, b) => b.price_paise - a.price_paise);

          const parsedTiers = tiers.map((t) => {
            const isFillingFast =
              t.totalSeats > 0 && t.availSeats / t.totalSeats < 0.4;
            return {
              price: `₹ ${(t.price_paise / 100).toFixed(2)}`,
              tier: t.name,
              status: isFillingFast ? "Filling Fast" : "Available",
              statusColor: isFillingFast ? "text-[#FFB000]" : "text-[#34A853]",
            };
          });

          if (parsedTiers.length > 0) {
            setShowtimePricingMap((prev) => ({
              ...prev,
              [slotId]: parsedTiers,
            }));
          }
        }
      } catch (err) {
        console.error("Failed to fetch showtime pricing", err);
      }
    },
    [showtimePricingMap],
  );

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        if (!initialMovie) {
          setLoading(true);
        }
        const data = await unwrap<MovieDetail>(api.get(`/movies/${id}`));
        setMovie(data);
      } catch (err) {
        console.error("Failed to load movie", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMovie();
  }, [id, initialMovie]);

  useEffect(() => {
    // Only prefetch all showtimes if the user has actively selected a price filter;
    // otherwise pricing is lazy-loaded on hover/focus to prevent request flooding.
    if (selectedPriceRanges.length === 0 || !venuesForDate || venuesForDate.length === 0) return;
    venuesForDate.forEach((v) => {
      v.showtimes.forEach((slot) => {
        if (!showtimePricingMap[slot.id]) {
          fetchShowtimePricing(slot.id);
        }
      });
    });
  }, [venuesForDate, fetchShowtimePricing, showtimePricingMap, selectedPriceRanges]);

  const formatRuntime = (mins?: number) => {
    if (!mins) return "2h 17m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  };

  const toggleFavorite = (venueId: string) => {
    setFavorites((prev) => ({
      ...prev,
      [venueId]: !prev[venueId],
    }));
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(withCity(`/movies/${id}`, city));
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
              movie_title: movie?.title,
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
      } catch (err) {
        console.error("Failed to cache venue showtimes", err);
      }

      navigate(
        withCity(
          `/showtimes/${selectedSlotId}/seat-map?qty=${tempTicketCount}`,
          city,
        ),
      );
    }
  };

  const [showAgeWarningModal, setShowAgeWarningModal] = useState(false);
  const [pendingSlotId, setPendingSlotId] = useState<string | null>(null);
  const [ageVerified, setAgeVerified] = useState(false);

  const isSelectedSlotCouple = useMemo(() => {
    if (!selectedSlotId) return false;
    const slot = venuesInCity
      .flatMap((v) => v.showtimes)
      .find((s) => s.id === selectedSlotId);
    return Boolean(
      slot?.screen_name?.toLowerCase().includes("couple") ||
      slot?.format?.toLowerCase().includes("couple"),
    );
  }, [selectedSlotId, venuesInCity]);

  const proceedWithSlot = (slotId: string) => {
    setSelectedSlotId(slotId);
    const slot = venuesInCity
      .flatMap((v) => v.showtimes)
      .find((s) => s.id === slotId);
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

  const handleShowtimeClick = (slotId: string) => {
    proceedWithSlot(slotId);
  };

  const currentSlotTiers = useMemo(() => {
    if (selectedSlotId && showtimePricingMap[selectedSlotId]?.length) {
      return showtimePricingMap[selectedSlotId];
    }
    return [
      {
        tier: "RECLINER",
        price: "₹500",
        status: "FILLING FAST",
        statusColor: "text-[#E5A100]",
      },
      {
        tier: "ELITE",
        price: "₹210",
        status: "AVAILABLE",
        statusColor: "text-[#34A853]",
      },
      {
        tier: "CLASSIC",
        price: "₹170",
        status: "AVAILABLE",
        statusColor: "text-[#34A853]",
      },
    ];
  }, [selectedSlotId, showtimePricingMap]);

  const toggleDropdown = (
    name: "langFormat" | "time" | "price" | "special" | "other" | "sort",
  ) => setOpenDropdown((cur) => (cur === name ? null : name));

  const handleOpenCityModal = () => {
    window.dispatchEvent(new CustomEvent("open-city-modal"));
  };

  const activeFormatDisplay = useMemo(() => {
    if (!langFormatFilter || langFormatFilter === "all") {
      return "All Languages";
    }
    const matched = langFormatOptions.find(
      (o) => o.toLowerCase() === langFormatFilter.toLowerCase(),
    );
    if (matched) return matched;
    const matchedLang = distinctLanguages.find(
      (l) => l.toLowerCase() === langFormatFilter.toLowerCase(),
    );
    if (matchedLang) return `${matchedLang} (All Formats)`;
    return langFormatFilter;
  }, [langFormatFilter, langFormatOptions, distinctLanguages]);

  if (loading) {
    return <LoadingPage showFooter={false} />;
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-vybhz-mist flex flex-col">
        <Header />
        <div className="flex-grow flex justify-center items-center py-20 text-gray-500">
          Shows not found.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-vybhz-mist flex flex-col font-sans overflow-x-clip">
      {" "}
      <Header />
      <div className="bg-white border-b border-gray-200 pt-[calc(84px+env(safe-area-inset-top,0px))] sm:pt-[calc(100px+env(safe-area-inset-top,0px))] lg:pt-[calc(144px+env(safe-area-inset-top,0px))] pb-3 sm:pb-5 lg:pb-6">
        <div className="max-w-[1240px] mx-auto px-4">
          <div className="hidden sm:block mb-2 sm:mb-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 px-2.5 py-1 -ml-2.5 rounded-lg text-xs sm:text-sm font-semibold text-gray-600 hover:text-vybhz-purple hover:bg-gray-100 active:scale-95 transition group cursor-pointer"
              title="Back to Movie Details"
            >
              <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition text-gray-600 group-hover:text-vybhz-purple" />
              <span>Back to Movie Details</span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="sm:hidden p-1 -ml-1 text-gray-700 hover:text-vybhz-purple hover:bg-gray-100 active:scale-95 rounded-lg transition shrink-0"
              title="Back to Movie Details"
              aria-label="Back to Movie Details"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-2xl lg:text-3xl font-bold text-gray-900 leading-tight truncate sm:whitespace-normal">
                {movie.title} <span className="font-normal text-gray-500 text-xs sm:text-lg">({movie.language})</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1 sm:mt-2.5 text-[10px] sm:text-xs text-gray-500 font-medium">
            {movie.certificate && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] sm:text-xs font-bold border ${
                  movie.certificate?.toUpperCase() === "A"
                    ? "border-red-500 bg-red-50 text-red-600"
                    : "border-gray-300 text-gray-600"
                }`}
              >
                {movie.certificate?.toUpperCase() === "A"
                  ? "A • 18+"
                  : movie.certificate}
              </span>
            )}
            <span>•</span>
            <span>{formatRuntime(movie.duration_min)}</span>
            {genres.length > 0 && (
              <>
                <span>•</span>
                <span className="truncate max-w-[180px] sm:max-w-none">{genres.join(", ")}</span>
              </>
            )}
          </div>

          {movie.certificate?.toUpperCase() === "A" && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] sm:text-xs text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
              <span className="font-bold">18+ Only:</span>
              <span className="truncate sm:whitespace-normal">Valid government ID required at entry</span>
            </div>
          )}
        </div>
      </div>
      {dateKeys.length === 0 ? (
        <div className="max-w-[1240px] mx-auto px-4">
          <div className="text-center py-16 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto text-gray-300 mb-3" />
            <p className="text-lg font-medium text-gray-800">
              No showtimes available in {city}
            </p>
            <p className="text-sm text-gray-400 mt-1 mb-6">
              Try selecting a different city
            </p>

            <div className="text-center py-4 bg-white rounded-xl border border-gray-100 shadow-2xs max-w-md mx-auto">
              <button
                type="button"
                onClick={handleBack}
                className="text-xs text-vybhz-purple hover:underline font-semibold mb-3 transition cursor-pointer block mx-auto"
              >
                ← Back to Movie Details
              </button>
              <button
                type="button"
                onClick={handleOpenCityModal}
                className="border border-vybhz-purple text-vybhz-purple hover:bg-vybhz-purple hover:text-white px-5 py-2 rounded-md text-xs font-semibold transition cursor-pointer"
              >
                Change Location
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="sticky top-[calc(72px+env(safe-area-inset-top,0px))] sm:top-[calc(88px+env(safe-area-inset-top,0px))] lg:top-[calc(128px+env(safe-area-inset-top,0px))] z-40 bg-white border-b border-gray-200 shadow-xs lg:h-[74px]">
            <div className="max-w-[1400px] mx-auto px-3 sm:px-4 flex flex-col lg:flex-row lg:items-center lg:justify-between h-full">
              <div className="flex items-stretch h-[56px] sm:h-[64px] lg:h-full lg:border-r border-gray-200 lg:pr-8 lg:mr-6 min-w-0 w-full lg:flex-1 gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleBack}
                  className="self-center h-[38px] sm:h-[46px] px-2 sm:px-2.5 flex items-center justify-center rounded-lg text-gray-700 hover:text-vybhz-purple hover:bg-gray-100 active:scale-95 transition cursor-pointer shrink-0 border border-gray-200 bg-white shadow-2xs"
                  title="Back to Movie Details"
                  aria-label="Back to Movie Details"
                >
                  <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
                <div className="flex items-stretch h-full gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  {dateKeys.map((dk) => {
                    const { weekday, day, month } = dateTabParts(dk);
                    const isActive = activeDate === dk;
                    return (
                      <button
                        key={dk}
                        onClick={() => setSelectedDate(dk)}
                        className={`w-[48px] sm:w-[62px] h-full py-1 sm:py-2 flex flex-col items-center justify-center rounded-none transition cursor-pointer shrink-0 ${
                          isActive
                            ? "bg-vybhz-purple text-white shadow-xs"
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        <span
                          className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${
                            isActive ? "text-white/90" : "text-gray-500"
                          }`}
                        >
                          {weekday}
                        </span>
                        <span
                          className={`text-xs sm:text-base font-bold leading-none my-0.5 sm:my-1 ${
                            isActive ? "text-white" : "text-gray-900"
                          }`}
                        >
                          {day}
                        </span>
                        <span
                          className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-wider ${
                            isActive ? "text-white/90" : "text-gray-500"
                          }`}
                        >
                          {month}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
<div className="flex items-center h-[36px] sm:h-[44px] lg:h-full w-full lg:w-auto lg:shrink-0 overflow-x-auto lg:overflow-visible border-t border-gray-100 lg:border-t-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden text-[11px] sm:text-xs">                <div className="relative h-full flex items-center border-r border-gray-200 px-3 sm:px-4">
                  <button
                    onClick={() => toggleDropdown("langFormat")}
                    className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 h-full whitespace-nowrap cursor-pointer hover:text-vybhz-purple transition"
                  >
                    <Languages className="w-3.5 h-3.5 text-gray-500" />
                    <span>{activeFormatDisplay}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-gray-500 transition-transform ${
                        openDropdown === "langFormat" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {langFormatFilter !== "all" && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-vybhz-purple" />
                  )}

                  {openDropdown === "langFormat" && (
                    <div className="fixed left-2 right-2 top-[216px] lg:absolute lg:left-0 lg:right-auto lg:top-full z-50 bg-white border border-gray-200 rounded-xl shadow-xl py-2 min-w-[210px] max-h-[340px] overflow-y-auto">
                      <div className="px-3.5 py-1 text-[10px] uppercase font-bold text-gray-400">
                        Language & Format
                      </div>
                      <button
                        onClick={() => {
                          setLangFormatFilter("all");
                          setOpenDropdown(null);
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition cursor-pointer ${
                          langFormatFilter === "all"
                            ? "text-vybhz-purple font-bold bg-vybhz-purple/5"
                            : "text-gray-700 font-medium"
                        }`}
                      >
                        <span>All Languages & Formats</span>
                        {langFormatFilter === "all" && <Check className="w-3.5 h-3.5 text-vybhz-purple" />}
                      </button>

                      {distinctLanguages.length > 0 && (
                        <>
                          <div className="px-3.5 pt-2.5 pb-1 text-[10px] uppercase font-bold text-gray-400 border-t border-gray-100 mt-1">
                            Filter by Language
                          </div>
                          {distinctLanguages.map((lang) => {
                            const isSelected = langFormatFilter.toLowerCase() === lang.toLowerCase();
                            return (
                              <button
                                key={lang}
                                onClick={() => {
                                  setLangFormatFilter(lang);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition cursor-pointer ${
                                  isSelected
                                    ? "text-vybhz-purple font-bold bg-vybhz-purple/5"
                                    : "text-gray-700 font-medium"
                                }`}
                              >
                                <span>{lang} (All Formats)</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-vybhz-purple" />}
                              </button>
                            );
                          })}
                        </>
                      )}

                      {langFormatOptions.length > 0 && (
                        <>
                          <div className="px-3.5 pt-2.5 pb-1 text-[10px] uppercase font-bold text-gray-400 border-t border-gray-100 mt-1">
                            Specific Formats
                          </div>
                          {langFormatOptions.map((opt) => {
                            const isSelected = langFormatFilter.toLowerCase() === opt.toLowerCase();
                            return (
                              <button
                                key={opt}
                                onClick={() => {
                                  setLangFormatFilter(opt);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition cursor-pointer ${
                                  isSelected
                                    ? "text-vybhz-purple font-bold bg-vybhz-purple/5"
                                    : "text-gray-700 font-medium"
                                }`}
                              >
                                <span>{opt}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-vybhz-purple" />}
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center border-r border-gray-200 px-4 hover:bg-gray-50 transition">
                  <button
                    onClick={() => toggleDropdown("price")}
                    className={`flex items-center gap-1 text-xs text-gray-700 hover:text-gray-900 h-full whitespace-nowrap cursor-pointer font-normal ${
                      selectedPriceRanges.length > 0
                        ? "text-vybhz-purple font-semibold"
                        : ""
                    }`}
                  >
                    <span>Price Range</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                        openDropdown === "price" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openDropdown === "price" && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="fixed left-2 right-2 top-[216px] lg:absolute lg:left-0 lg:right-auto lg:top-full z-50 bg-white border border-gray-200 rounded-b-md shadow-xl py-2 min-w-[200px]"
                    >
                      {PRICE_RANGES.map((range) => {
                        const isChecked = selectedPriceRanges.some(
                          (r) => r.min === range.min && r.max === range.max,
                        );
                        return (
                          <div
                            key={range.label}
                            onClick={() => {
                              setSelectedPriceRanges((prev) =>
                                prev.some(
                                  (r) =>
                                    r.min === range.min && r.max === range.max,
                                )
                                  ? prev.filter(
                                      (r) =>
                                        !(
                                          r.min === range.min &&
                                          r.max === range.max
                                        ),
                                    )
                                  : [...prev, range],
                              );
                            }}
                            className="flex items-center justify-between px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 cursor-pointer select-none"
                          >
                            <span>{range.label}</span>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="h-4 w-4 rounded border-gray-300 text-vybhz-purple focus:ring-vybhz-purple accent-vybhz-purple pointer-events-none cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center border-r border-gray-200 px-4 hover:bg-gray-50 transition">
                  <button
                    onClick={() => toggleDropdown("special")}
                    className={`flex items-center gap-1 text-xs text-gray-700 hover:text-gray-900 h-full whitespace-nowrap cursor-pointer font-normal ${
                      selectedSpecialFormats.length > 0
                        ? "text-vybhz-purple font-semibold"
                        : ""
                    }`}
                  >
                    <span>Special Formats</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                        openDropdown === "special" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openDropdown === "special" && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="fixed left-2 right-2 top-[216px] lg:absolute lg:left-0 lg:right-auto lg:top-full z-50 bg-white border border-gray-200 rounded-b-md shadow-xl py-2 min-w-[180px]"
                    >
                      {["4K", "IMAX", "Dolby Atmos", "Couple Recliners"].map((fmt) => {
                        const isChecked = selectedSpecialFormats.includes(fmt);
                        return (
                          <div
                            key={fmt}
                            onClick={() => {
                              setSelectedSpecialFormats((prev) =>
                                prev.includes(fmt)
                                  ? prev.filter((s) => s !== fmt)
                                  : [...prev, fmt],
                              );
                            }}
                            className="flex items-center justify-between px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 cursor-pointer select-none"
                          >
                            <span>{fmt}</span>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="h-4 w-4 rounded border-gray-300 text-vybhz-purple focus:ring-vybhz-purple accent-vybhz-purple pointer-events-none cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center border-r border-gray-200 px-4 hover:bg-gray-50 transition">
                  <button
                    onClick={() => toggleDropdown("other")}
                    className={`flex items-center gap-1 text-xs text-gray-700 hover:text-gray-900 h-full whitespace-nowrap cursor-pointer font-normal ${
                      selectedOtherFilters.length > 0
                        ? "text-vybhz-purple font-semibold"
                        : ""
                    }`}
                  >
                    <span>Other Filters</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                        openDropdown === "other" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openDropdown === "other" && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="fixed left-2 right-2 top-[216px] lg:absolute lg:left-0 lg:right-auto lg:top-full z-50 bg-white border border-gray-200 rounded-b-md shadow-xl py-2 min-w-[210px]"
                    >
                      {[
                        "Cancellation available",
                        "M-Ticket",
                        "Food & Beverage",
                      ].map((filterName) => {
                        const isChecked =
                          selectedOtherFilters.includes(filterName);
                        return (
                          <div
                            key={filterName}
                            onClick={() => {
                              setSelectedOtherFilters((prev) =>
                                prev.includes(filterName)
                                  ? prev.filter((o) => o !== filterName)
                                  : [...prev, filterName],
                              );
                            }}
                            className="flex items-center justify-between px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 cursor-pointer select-none"
                          >
                            <span>{filterName}</span>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="h-4 w-4 rounded border-gray-300 text-vybhz-purple focus:ring-vybhz-purple accent-vybhz-purple pointer-events-none cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center border-r border-gray-200 px-4 hover:bg-gray-50 transition">
                  <button
                    onClick={() => toggleDropdown("time")}
                    className={`flex items-center gap-1 text-xs text-gray-700 hover:text-gray-900 h-full whitespace-nowrap cursor-pointer font-normal ${
                      preferredTime !== "any"
                        ? "text-vybhz-purple font-semibold"
                        : ""
                    }`}
                  >
                    <span>
                      {preferredTime === "any"
                        ? "Preferred Time"
                        : preferredTime.charAt(0).toUpperCase() +
                          preferredTime.slice(1)}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                        openDropdown === "time" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openDropdown === "time" && (
                    <div className="fixed left-2 right-2 top-[216px] lg:absolute lg:right-0 lg:left-auto lg:top-full z-50 bg-white border border-gray-200 rounded-b-md shadow-xl py-1 min-w-[220px]">
                      {(
                        [
                          "any",
                          "morning",
                          "afternoon",
                          "evening",
                          "night",
                        ] as PreferredTime[]
                      ).map((key) => {
                        const labels: Record<PreferredTime, string> = {
                          any: "Any Time",
                          morning: "Morning (Before 12 PM)",
                          afternoon: "Afternoon (12 PM - 4 PM)",
                          evening: "Evening (4 PM - 9 PM)",
                          night: "Night (After 9 PM)",
                        };
                        return (
                          <button
                            key={key}
                            onClick={() => {
                              setPreferredTime(key);
                              setOpenDropdown(null);
                            }}
                            className={`w-full text-left px-4 py-2.5 text-xs hover:bg-gray-50 ${
                              preferredTime === key
                                ? "text-vybhz-purple font-semibold"
                                : "text-gray-700"
                            }`}
                          >
                            {labels[key]}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center border-r border-gray-200 px-4 hover:bg-gray-50 transition">
                  <button
                    onClick={() => toggleDropdown("sort")}
                    className="flex items-center gap-1 text-xs text-gray-700 hover:text-gray-900 h-full whitespace-nowrap cursor-pointer font-normal"
                  >
                    <span>Sort By</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
                        openDropdown === "sort" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openDropdown === "sort" && (
                    <div className="fixed left-2 right-2 top-[216px] lg:absolute lg:right-0 lg:left-auto lg:top-full z-50 bg-white border border-gray-200 rounded-b-md shadow-xl py-3 min-w-[240px]">
                      {[
                        {
                          id: "relevance",
                          title: "Relevance",
                          subtitle: "Best options for you first",
                        },
                        {
                          id: "popularity",
                          title: "Popularity",
                          subtitle: "Show most popular first",
                        },
                        {
                          id: "distance",
                          title: "Distance",
                          subtitle: "Show nearest first",
                        },
                      ].map((opt) => {
                        const isSelected = sortBy === opt.id;
                        return (
                          <div
                            key={opt.id}
                            onClick={() => {
                              setSortBy(opt.id as any);
                              setOpenDropdown(null);
                            }}
                            className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition"
                          >
                            <div>
                              <div className="text-xs font-bold text-gray-900">
                                {opt.title}
                              </div>
                              <div className="text-[11px] text-gray-400 mt-0.5">
                                {opt.subtitle}
                              </div>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? "border-vybhz-purple bg-vybhz-purple"
                                  : "border-gray-300"
                              }`}
                            >
                              {isSelected && (
                                <div className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative h-full flex items-center px-4 hover:bg-gray-50 transition">
                  {isSearchOpen ? (
                    <div className="flex items-center bg-gray-100 rounded-full px-2.5 py-1">
                      <Search className="h-3.5 w-3.5 text-gray-400 mr-1.5" />
                      <input
                        type="text"
                        placeholder="Search cinema..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus
                        className="bg-transparent text-xs text-gray-900 placeholder:text-gray-400 outline-none w-32 sm:w-40"
                      />
                      <button
                        onClick={() => {
                          setSearchQuery("");
                          setIsSearchOpen(false);
                        }}
                        className="text-gray-400 hover:text-gray-600 p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsSearchOpen(true)}
                      className="p-1 text-gray-600 hover:text-gray-900 cursor-pointer flex items-center"
                      title="Search Cinema"
                    >
                      <Search className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-vybhz-mist border-b border-gray-200">
            <div className="max-w-[1240px] mx-auto px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-end sm:justify-between gap-3 text-[10px] sm:text-xs text-gray-500">
              {showSubtitleNotice ? (
                <div className="hidden sm:flex items-center gap-1.5">
                  <span className="border border-gray-300 rounded px-1 text-[9px] sm:text-[10px] font-bold text-gray-500 bg-white">
                    SUB
                  </span>
                  <span className="text-[10px] sm:text-xs text-gray-500 truncate">
                    indicates subtitle language
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSubtitleNotice(false)}
                    className="text-gray-400 hover:text-gray-600 ml-0.5 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                  </button>
                </div>
              ) : null}

              <div className="flex items-center gap-3 sm:gap-4 text-[10px] sm:text-[11px] font-semibold shrink-0">
                <span className="flex items-center gap-1 sm:gap-1.5 text-gray-600">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#1EA83C]" />
                  AVAILABLE
                </span>
                <span className="flex items-center gap-1 sm:gap-1.5 text-gray-600">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#FFB000]" />
                  FAST FILLING
                </span>
              </div>
            </div>
          </div>

          <div className="max-w-[1240px] mx-auto px-3 sm:px-4 py-2 sm:py-4 w-full">
            <div className="flex flex-col bg-white rounded-lg border border-gray-200 divide-y divide-gray-100 shadow-xs">
              {venuesForDate.length === 0 ? (
                <div className="text-center py-12 sm:py-16 text-gray-500">
                  <p className="font-semibold text-sm sm:text-base">
                    No shows available for selected filters
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Try changing date, language, or preferred time.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setLangFormatFilter("all");
                        setPreferredTime("any");
                        setSelectedPriceRanges([]);
                        setSelectedSpecialFormats([]);
                        setSelectedOtherFilters([]);
                        setSearchQuery("");
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-vybhz-purple text-white rounded-lg hover:bg-vybhz-purple transition shadow-xs"
                    >
                      Clear All Filters
                    </button>
                    {dateKeys.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextDate =
                            dateKeys.find((d) => d !== activeDate) ||
                            dateKeys[1];
                          if (nextDate) setSelectedDate(nextDate);
                        }}
                        className="px-4 py-2 text-xs font-semibold border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                      >
                        Check Other Dates
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="bg-gray-50/80 border-b border-gray-100 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between text-[10px] sm:text-[11px] text-gray-500 font-medium">
                    <div className="flex items-center gap-3 sm:gap-5">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#34A853]" />
                        <span>Available</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        <span>Fast Filling</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                        <span>Almost Full</span>
                      </span>
                    </div>
                    <span className="hidden sm:inline text-gray-400">Live Seat Availability</span>
                  </div>
                  {venuesForDate.map((venue) => {
                  const isFav = Boolean(favorites[venue.venue_id]);

                  return (
                    <div
                      key={venue.venue_id}
                      className="p-3 sm:p-5 flex flex-col gap-2 sm:gap-3 hover:bg-gray-50/50 transition"
                    >
                      <div className="flex items-start justify-between gap-3 sm:gap-4">
                        <div className="flex items-start gap-2 sm:gap-2.5 min-w-0">
                          <CinemaLogoBadge venueName={venue.venue_name} />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3
                                onClick={() => setSelectedCinemaInfo(venue)}
                                className="text-xs sm:text-base font-bold text-gray-900 hover:text-vybhz-purple transition leading-snug cursor-pointer truncate sm:whitespace-normal"
                              >
                                {venue.venue_name}
                              </h3>
                              <Info
                                onClick={() => setSelectedCinemaInfo(venue)}
                                className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-gray-400 shrink-0 cursor-pointer hover:text-gray-600"
                              />
                            </div>
                            <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5">
                              Cancellation available
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavorite(venue.venue_id)}
                          className="text-gray-300 hover:text-vybhz-purple p-1 transition cursor-pointer shrink-0"
                          title="Bookmark Cinema"
                        >
                          <Heart
                            className={`h-4 w-4 sm:h-5 sm:w-5 ${
                              isFav ? "fill-vybhz-purple text-vybhz-purple" : ""
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <div
                          className="flex items-center gap-1 bg-[#FFF8E7] text-[#FF9800] border border-[#FFE8B3] rounded px-1.5 py-0.5 sm:px-2 sm:py-1 text-[9px] sm:text-xs font-semibold"
                          title="Food & Beverage Available"
                        >
                          <Coffee className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                          <span className="whitespace-nowrap text-[9px] sm:text-[10px] font-bold">
                            F&amp;B
                          </span>
                        </div>

                        <div
                          className="flex items-center gap-1 bg-[#E8F8EE] text-[#1EA83C] border border-[#C5F0D5] rounded px-1.5 py-0.5 sm:px-2 sm:py-1 text-[9px] sm:text-xs font-semibold"
                          title="M-Ticket Available"
                        >
                          <Smartphone className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                          <span className="whitespace-nowrap text-[9px] sm:text-[10px] font-bold">
                            M-Ticket
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
                        {venue.showtimes.map((slot) => {
                          const isPast =
                            new Date(slot.starts_at).getTime() < now;
                          const fmt = (slot.format || "").toUpperCase();
                          const isCouple =
                            slot.screen_name.toLowerCase().includes("couple") ||
                            slot.format.toLowerCase().includes("couple");
                          const availStatus = slot.availability_status || "AVAILABLE";
                          const isSoldOut = availStatus === "SOLD_OUT";
                          const isAlmostFull = availStatus === "ALMOST_FULL";
                          const isFastFilling = availStatus === "FAST_FILLING";
                          const isDisabled = isPast || isSoldOut;

                          let buttonStyle = "border border-[#34A853] border-l-[3px] sm:border-l-[4px] border-l-[#34A853] bg-white hover:bg-[#34A853]/5 shadow-2xs";
                          if (isDisabled) {
                            buttonStyle = "border border-gray-200 text-gray-300 cursor-not-allowed bg-gray-50";
                          } else if (isAlmostFull) {
                            buttonStyle = "border border-rose-300 border-l-[3px] sm:border-l-[4px] border-l-rose-500 bg-rose-50/40 hover:bg-rose-50 shadow-2xs";
                          } else if (isFastFilling) {
                            buttonStyle = "border border-amber-300 border-l-[3px] sm:border-l-[4px] border-l-amber-500 bg-amber-50/40 hover:bg-amber-50 shadow-2xs";
                          } else if (isCouple) {
                            buttonStyle = "border border-[#34A853] border-l-[3px] sm:border-l-[4px] border-l-[#34A853] bg-[#f0fdf4] hover:bg-[#dcfce7] shadow-2xs";
                          }

                          const fallbackPricing = isCouple
                            ? [
                                {
                                  price: "₹ 450.00",
                                  tier: "COUPLE RECLINER",
                                  status: "Available",
                                  statusColor: "text-[#34A853]",
                                },
                              ]
                            : fmt.includes("LUXE")
                              ? [
                                  {
                                    price: "₹ 650.00",
                                    tier: "LUXE PRIME",
                                    status: isFastFilling ? "Filling Fast" : "Available",
                                    statusColor: isFastFilling ? "text-amber-500" : "text-[#34A853]",
                                  },
                                  {
                                    price: "₹ 500.00",
                                    tier: "LUXE",
                                    status: "Available",
                                    statusColor: "text-[#34A853]",
                                  },
                                ]
                              : [
                                  {
                                    price: "₹ 390.00",
                                    tier: "RECLINER",
                                    status: isAlmostFull ? "Almost Full" : isFastFilling ? "Filling Fast" : "Available",
                                    statusColor: isAlmostFull ? "text-rose-500" : isFastFilling ? "text-amber-500" : "text-[#34A853]",
                                  },
                                  {
                                    price: "₹ 290.00",
                                    tier: "PRIME PLUS",
                                    status: "Available",
                                    statusColor: "text-[#34A853]",
                                  },
                                  {
                                    price: "₹ 190.00",
                                    tier: "CLASSIC",
                                    status: "Available",
                                    statusColor: "text-[#34A853]",
                                  },
                                ];
                          const pricingTiers =
                            showtimePricingMap[slot.id] || fallbackPricing;

                          return (
                            <div
                              key={slot.id}
                              className="relative group"
                              onMouseEnter={() => fetchShowtimePricing(slot.id)}
                              onTouchStart={() => fetchShowtimePricing(slot.id)}
                              onFocus={() => fetchShowtimePricing(slot.id)}
                            >
                              {!isPast && (
                                <div className="absolute bottom-full left-0 mb-2 hidden group-hover:flex flex-col bg-white rounded-xl shadow-2xl border border-gray-100 p-3 min-w-[210px] z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
                                  <div className="text-[10px] font-bold text-center mb-1 pb-1 border-b border-gray-100 flex items-center justify-center gap-1.5">
                                    {isCouple ? (
                                      <span className="text-purple-700">💑 Screen 4 (Couple Recliners) • ₹900 / pair</span>
                                    ) : isAlmostFull ? (
                                      <span className="text-rose-600">🔴 Almost Full ({slot.available_seats || 0} seats left)</span>
                                    ) : isFastFilling ? (
                                      <span className="text-amber-600">🟠 Fast Filling</span>
                                    ) : isSoldOut ? (
                                      <span className="text-gray-400">⚪ Housefull</span>
                                    ) : (
                                      <span className="text-emerald-600">🟢 Available</span>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-around gap-4 text-center">
                                    {pricingTiers.map((tierItem, idx) => (
                                      <div
                                        key={idx}
                                        className="flex flex-col items-center"
                                      >
                                        <span className="font-bold text-xs sm:text-[13px] text-gray-900 tracking-tight">
                                          {tierItem.price}
                                        </span>
                                        <span className="text-[9px] font-semibold text-gray-700 uppercase mt-0.5 whitespace-nowrap">
                                          {tierItem.tier}
                                        </span>
                                        <span
                                          className={`text-[9px] font-semibold mt-0.5 whitespace-nowrap ${tierItem.statusColor}`}
                                        >
                                          {tierItem.status}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                  <div className="absolute -bottom-1.5 left-6 w-3 h-3 bg-white rotate-45 border-r border-b border-gray-100" />{" "}
                                </div>
                              )}

                              <button
                                onClick={() => {
                                  if (!isDisabled) handleShowtimeClick(slot.id);
                                }}
                                disabled={isDisabled}
                                className={`relative rounded px-2.5 sm:px-3 py-1 min-w-[78px] sm:min-w-[102px] h-[34px] sm:h-[40px] text-center transition cursor-pointer flex flex-col items-center justify-center leading-none ${buttonStyle}`}
                              >
                                <div className="flex items-center justify-center gap-1 leading-none">
                                  <span
                                    className={`text-[11px] sm:text-[13px] font-bold leading-none ${
                                      isDisabled
                                        ? "text-gray-300"
                                        : isAlmostFull
                                          ? "text-rose-900"
                                          : isFastFilling
                                            ? "text-amber-950"
                                            : "text-gray-900"
                                    }`}
                                  >
                                    {istTimeLabel(slot.starts_at)}
                                  </span>
                                  <span
                                    className={`text-[7px] sm:text-[8px] font-semibold border px-0.5 sm:px-1 rounded-xs leading-none font-sans ${
                                      isAlmostFull
                                        ? "border-rose-300 text-rose-700"
                                        : isFastFilling
                                          ? "border-amber-300 text-amber-700"
                                          : isCouple
                                            ? "border-purple-200 text-purple-700 bg-purple-50"
                                            : "border-gray-400 text-gray-600"
                                    }`}
                                  >
                                    {slot.language
                                      ? slot.language
                                          .substring(0, 3)
                                          .toUpperCase()
                                      : "ENG"}
                                  </span>
                                </div>
                                <div
                                  className={`text-[7.5px] sm:text-[8px] font-bold uppercase tracking-wider leading-none mt-0.5 sm:mt-1 flex items-center justify-center gap-0.5 ${
                                    isDisabled
                                      ? "text-gray-300"
                                      : isAlmostFull
                                        ? "text-rose-600 font-extrabold"
                                        : isFastFilling
                                          ? "text-amber-600 font-extrabold"
                                          : isCouple
                                            ? "text-purple-700"
                                            : "text-gray-500"
                                  }`}
                                >
                                  {isSoldOut
                                    ? "Housefull"
                                    : isAlmostFull
                                      ? slot.available_seats !== undefined
                                        ? `${slot.available_seats} Left`
                                        : "Almost Full"
                                      : isFastFilling
                                        ? "Fast Filling"
                                        : isCouple
                                          ? "💑 COUPLE"
                                          : slot.format || "2D"}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
            </div>
          </div>

          <div className="text-center py-6 bg-white border-t border-gray-100 mt-6">
            <button
              type="button"
              onClick={handleOpenCityModal}
              className="text-xs text-gray-500 hover:text-vybhz-purple font-medium mb-3 transition cursor-pointer block mx-auto"
            >
              Unable to find what you are looking for?
            </button>
            <button
              type="button"
              onClick={handleOpenCityModal}
              className="border border-vybhz-purple text-vybhz-purple hover:bg-vybhz-purple hover:text-white px-5 py-2 rounded-md text-xs font-semibold transition cursor-pointer"
            >
              Change Location
            </button>
          </div>

          <div className="max-w-[1240px] mx-auto px-4 py-4">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 font-normal">
              <Link to="/" className="hover:text-gray-900 transition">
                Home
              </Link>
              <span className="text-gray-400">→</span>
              <span className="hover:text-gray-900 cursor-pointer">
                Movies in {city}
              </span>
              <span className="text-gray-400">→</span>
              <span className="hover:text-gray-900 cursor-pointer">
                {movie.language} Movies
              </span>
              <span className="text-gray-400">→</span>
              <span className="text-gray-800 font-medium">{movie.title}</span>
            </div>
          </div>

          <div className="bg-[#404046] text-white py-4 px-4 sm:px-8 mt-4">
            <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <PartyPopper className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                    <span className="text-sm sm:text-base font-bold text-white whitespace-nowrap">
                      Become a Partner
                    </span>
                    <span className="text-xs text-gray-300">
                      Got a show, event, activity or a great experience? Partner
                      with us &amp; get listed on Vybhz
                    </span>
                  </div>
                </div>
              </div>
              <Link
                to="/partner/become"
                className="bg-vybhz-purple hover:bg-vybhz-pink text-white font-semibold text-xs px-5 py-2.5 rounded-md transition shrink-0 cursor-pointer shadow-xs whitespace-nowrap"
              >
                Contact today!
              </Link>
            </div>
          </div>
        </>
      )}
      {showTicketModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowTicketModal(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-[420px] overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-6 pb-2 text-center">
              <h2 className="text-lg font-bold text-gray-900">
                How many seats?
              </h2>
              {isSelectedSlotCouple && (
                <p className="text-xs text-[#be185d] font-semibold mt-1">
                  Couple Recliner: Select tickets in pairs of 2 (2, 4, 6, 8, 10)
                </p>
              )}
            </div>

            <div className="flex items-center justify-center py-4">
              <SeatVehicle count={tempTicketCount} />
            </div>

            <div className="flex items-center justify-between px-6 pt-2 pb-5 overflow-hidden select-none">
              {Array.from({ length: MAX_TICKETS }, (_, i) => i + 1).map((n) => {
                const isOddOnCouple = isSelectedSlotCouple && n % 2 !== 0;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={isOddOnCouple}
                    onClick={() => setTempTicketCount(n)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold transition shrink-0 ${
                      isOddOnCouple
                        ? "opacity-30 cursor-not-allowed text-gray-300"
                        : tempTicketCount === n
                          ? "bg-vybhz-purple text-white shadow-md font-bold cursor-pointer"
                          : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-gray-100 px-6 py-4">
              <div className="flex items-center justify-around text-center gap-3">
                {currentSlotTiers.map((t, idx) => {
                  const displayPrice = t.price.startsWith("₹")
                    ? t.price.replace("₹ ", "₹").split(".")[0]
                    : `₹${t.price}`;
                  const isFillingFast = t.status
                    .toLowerCase()
                    .includes("filling");
                  return (
                    <div key={idx} className="flex flex-col items-center">
                      <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                        {t.tier}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-gray-900 mt-0.5">
                        {displayPrice}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase mt-0.5 ${
                          isFillingFast ? "text-[#E5A100]" : "text-[#34A853]"
                        }`}
                      >
                        {t.status.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-vybhz-mist border-t border-gray-100 py-2.5 px-4 text-center text-xs text-gray-600 flex items-center justify-center flex-wrap gap-1">
              <span>Book the</span>
              <span className="inline-block w-3.5 h-3.5 border-2 border-[#E5A100] rounded-xs bg-[#FFF8E7] mx-0.5" />
              <span className="font-bold text-gray-800">Bestseller Seats</span>
              <span>in this cinema at no extra cost!</span>
            </div>

            <div className="p-4 bg-white">
              <button
                type="button"
                onClick={handleTicketChangeConfirm}
                className="w-full bg-vybhz-purple hover:bg-vybhz-purple text-white font-bold rounded-lg py-3 text-sm sm:text-base transition cursor-pointer shadow-xs"
              >
                Select Seats
              </button>
            </div>
          </div>
        </div>
      )}
      {openDropdown && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setOpenDropdown(null)}
        />
      )}
      {selectedCinemaInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedCinemaInfo(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-[460px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-gray-100 bg-white">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 pr-4 truncate">
                {selectedCinemaInfo.venue_name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedCinemaInfo(null)}
                className="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 transition cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative w-full h-44 bg-slate-100 overflow-hidden border-b border-gray-100">
              <iframe
                title="Cinema Location Map"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  selectedCinemaInfo.venue_name +
                    ", " +
                    selectedCinemaInfo.city,
                )}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
              />
            </div>

            <div className="p-5 bg-white">
              <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="flex items-start gap-2.5 min-w-0">
                  <MapPin className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {selectedCinemaInfo.address ||
                      `${selectedCinemaInfo.venue_name}, M.G. Road, ${selectedCinemaInfo.city}, ${getCityState(selectedCinemaInfo.city)}, India`}
                  </p>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    selectedCinemaInfo.venue_name +
                      ", " +
                      selectedCinemaInfo.city,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#129B9B] hover:text-[#0e7d7d] p-1.5 rounded-full hover:bg-teal-50 transition shrink-0"
                  title="Open Directions"
                >
                  <Navigation className="h-4 w-4" />
                </a>
              </div>

              <div
                onClick={() => toggleFavorite(selectedCinemaInfo.venue_id)}
                className="flex items-center gap-2.5 py-3.5 border-b border-gray-100 cursor-pointer group select-none"
              >
                <Heart
                  className={`h-4 w-4 transition ${
                    favorites[selectedCinemaInfo.venue_id]
                      ? "fill-vybhz-purple text-vybhz-purple"
                      : "text-gray-400 group-hover:text-vybhz-purple"
                  }`}
                />
                <span className="text-xs font-semibold text-gray-700 group-hover:text-gray-900">
                  {favorites[selectedCinemaInfo.venue_id]
                    ? "Added to your favorite cinemas"
                    : "Tap to add to your favorite cinemas"}
                </span>
              </div>

              <div className="pt-4">
                <h4 className="text-xs font-bold text-gray-900 tracking-wide uppercase mb-3">
                  Available Facilities
                </h4>
                <div className="flex items-start gap-8">
                  <div className="flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center mb-1.5 text-gray-700">
                      <Accessibility className="h-5 w-5 text-gray-700" />
                    </div>
                    <span className="text-[10px] font-semibold text-gray-600 leading-tight">
                      Wheel Chair
                      <br />
                      Facility
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center mb-1.5 text-gray-700">
                      <Car className="h-5 w-5 text-gray-700" />
                    </div>
                    <span className="text-[10px] font-semibold text-gray-600 leading-tight">
                      Parking
                      <br />
                      Facility
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center mb-1.5 text-gray-700">
                      <Utensils className="h-5 w-5 text-gray-700" />
                    </div>
                    <span className="text-[10px] font-semibold text-gray-600 leading-tight">
                      Food
                      <br />
                      Court
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}
