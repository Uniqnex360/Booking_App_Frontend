import { useState, useEffect, useRef } from "react";
import {
  Link,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { withCity } from "@/lib/cityLink";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { api, getAccessToken, unwrap } from "@/api/client";
import {
  registerDevicePushNotifications,
  showSystemNotification,
} from "@/lib/pushNotifications";
import {
  MapPin,
  Menu,
  User,
  LayoutDashboard,
  Building2,
  ShieldCheck,
  Users,
  Sparkles,
  X,
  Search,
  ChevronDown,
  Film,
  Music,
  Loader2,
  ChevronRight,
  Ticket,
  Heart,
  Headphones,
  Settings,
  Gift,
  ArrowLeft,
  Mail,
  Phone,
  MessageSquare,
  Copy,
  Check,
  ExternalLink,
  Bell,
  Tv,
  CreditCard,
  HeartHandshake,
  Trash2,
} from "lucide-react";
import { detectCity, SUPPORTED_CITIES } from "@/utils/geolocation";
import { CitySelectionModal } from "@/components/common/CitySelectionModal";
import { GlobalSearchModal } from "@/components/common/GlobalSearchModal";
import { toast } from "sonner";

const CITY_STORAGE_KEY = "vybhz_selected_city";

const navLinks = [
  { href: "/movies", label: "Movies" },
  { href: "/events", label: "Events" },
  { href: "/restaurants", label: "Dining" },
  { href: "/fashion", label: "Fashion & Offers" },
];

interface SearchResults {
  movies: any[];
  events: any[];
  restaurants: any[];
}

const FAQ_ITEMS = [
  {
    category: "cancellation",
    q: "How do I cancel my tickets and get a refund?",
    a: "You can cancel eligible movie or event tickets directly under 'Your Orders'. If the cinema or event policy permits cancellations, refunds are automatically credited to your original payment method within 5-7 working days.",
  },
  {
    category: "booking",
    q: "I haven't received my booking confirmation email or SMS.",
    a: "Confirmation emails and SMS are dispatched instantaneously. You can always view and download your valid e-ticket under 'Your Orders'. If needed, you can also click 'Resend Confirmation' from your order details.",
  },
  {
    category: "payment",
    q: "Money was deducted from my account but booking failed.",
    a: "If payment was deducted but a booking reference was not generated, the banking network will auto-reverse the complete transaction back to your bank account or card within 2 to 4 business days.",
  },
  {
    category: "booking",
    q: "Can I change my seat selection or timing after booking?",
    a: "As per cinema and organizer booking protocols, seats and timings cannot be swapped once confirmed. You may cancel your existing booking (if cancellation is enabled) and book the new timing.",
  },
  {
    category: "booking",
    q: "How do I book tickets for live events and concerts?",
    a: "Navigate to Events, choose your desired event, click 'Book Now', select your preferred ticket tier (VIP, General, etc.) and number of tickets, and complete payment for instant e-ticket generation.",
  },
  {
    category: "account",
    q: "How do I update my profile or phone number?",
    a: "Click on your profile avatar in the header and select 'Edit Profile'. From there, you can update your name, contact phone number, and avatar.",
  },
  {
    category: "payment",
    q: "What payment methods are supported on Vybhz?",
    a: "We accept all major Credit/Debit Cards (Visa, Mastercard, RuPay), UPI (Google Pay, PhonePe, Paytm), Net Banking, and digital wallets.",
  },
];

function getStoredCity(): string | null {
  try {
    return (
      localStorage.getItem(CITY_STORAGE_KEY) ||
      localStorage.getItem("vyhbz_selected_city")
    );
  } catch {
    return null;
  }
}

function storeCity(city: string) {
  try {
    localStorage.setItem(CITY_STORAGE_KEY, city);
  } catch {}
}

interface DrawerNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  type: "booking" | "offer" | "update";
  link?: string;
}

const DEFAULT_NOTIFICATIONS: DrawerNotification[] = [
  {
    id: "notif-2",
    title: "Weekend Movie Carnival 🍿",
    description: "Get 25% instant off on IMAX & 4DX experiences. Use promo code WEEKEND25 at checkout.",
    time: "1 day ago",
    read: false,
    type: "offer",
    link: "/movies",
  },
  {
    id: "notif-3",
    title: "Live Concerts Alert 🎸",
    description: "Brand new musical nights & live concerts announced in your city. Early bird passes live!",
    time: "3 days ago",
    read: true,
    type: "update",
    link: "/events",
  },
];

export interface HeaderProps {
  hideLocation?: boolean;
}

export function Header({ hideLocation }: HeaderProps = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut, openAuthModal } = useAuth() as any;

  const isAnyAdminRole = (r?: string) =>
    r === "ADMIN" ||
    r === "SUPER_ADMIN" ||
    r === "OPERATIONS_ADMIN" ||
    r === "FINANCE_ADMIN" ||
    r === "SUPPORT_ADMIN";

  const isAdmin =
    isAnyAdminRole(user?.role) ||
    location.pathname.startsWith("/admin");

  const showLocation = !hideLocation && !isAdmin;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  useEffect(() => {
    const handleOpenCityModal = () => setIsCityModalOpen(true);
    window.addEventListener("open-city-modal", handleOpenCityModal);
    return () => window.removeEventListener("open-city-modal", handleOpenCityModal);
  }, []);

  const displayCityName = (c: string) => {
    if (c?.toLowerCase() === "bangalore" || c?.toLowerCase() === "bengaluru") {
      return "Bengaluru";
    }
    return c || "Kochi";
  };
  const [drawerTab, setDrawerTab] = useState<"main" | "notifications" | "help" | "settings" | "rewards" | "playCard" | "bookAChange">("main");

  const [bookingNotifEnabled, setBookingNotifEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("vybhz_booking_notifications_enabled");
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const handleToggleBookingNotif = (enabled: boolean) => {
    setBookingNotifEnabled(enabled);
    try {
      localStorage.setItem("vybhz_booking_notifications_enabled", JSON.stringify(enabled));
    } catch {}
    if (enabled && user) {
      registerDevicePushNotifications().catch(() => {});
    }
    toast.success(
      enabled
        ? "Booking notifications enabled"
        : "Booking notifications muted"
    );
  };

  const [notifications, setNotifications] = useState<DrawerNotification[]>(() => {
    try {
      const saved = localStorage.getItem("vybhz_notifications");
      if (saved) {
        const parsed: DrawerNotification[] = JSON.parse(saved);
        return parsed.filter((n) => n.id !== "notif-1");
      }
    } catch {}
    return DEFAULT_NOTIFICATIONS;
  });

  useEffect(() => {
    if (!user || !bookingNotifEnabled) return;
    registerDevicePushNotifications().catch(() => {});
  }, [user, bookingNotifEnabled]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await unwrap<{
          items?: DrawerNotification[];
          notifications?: DrawerNotification[];
          unread_count: number;
        }>(api.get("/notifications"));
        const remoteList = data?.items || data?.notifications;
        if (cancelled || !remoteList) return;
        setNotifications((prev) => {
          const localPromos = prev.filter((n) => n.id.startsWith("notif-"));
          const merged = [...remoteList, ...localPromos];
          try {
            localStorage.setItem("vybhz_notifications", JSON.stringify(merged));
          } catch {}
          return merged;
        });
      } catch {
        // Silently fall back to cached notifications if offline or unauthenticated
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, drawerOpen, location.pathname]);

  useEffect(() => {
    if (!user) return;
    const token = getAccessToken();
    if (!token || typeof EventSource === "undefined") return;

    const isLocal = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const rawApi = isLocal ? "http://localhost:9001/v1" : (import.meta.env.VITE_API_BASE_URL || "http://localhost:9001/v1");
    const baseUrl = rawApi.replace(/\/$/, "");
    const streamUrl = `${baseUrl}/notifications/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(streamUrl);

    es.onmessage = (event) => {
      try {
        const incoming: DrawerNotification = JSON.parse(event.data);
        if (!incoming?.id) return;

        setNotifications((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          const updated = [incoming, ...prev];
          try {
            localStorage.setItem("vybhz_notifications", JSON.stringify(updated));
          } catch {}
          return updated;
        });

        if (bookingNotifEnabled) {
          toast.success(incoming.title, {
            description: incoming.description,
          });
          showSystemNotification(
            incoming.title,
            incoming.description,
            incoming.link
          ).catch(() => {});
        }
      } catch {}
    };

    return () => {
      es.close();
    };
  }, [user, bookingNotifEnabled]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    try {
      localStorage.setItem("vybhz_notifications", JSON.stringify(updated));
    } catch {}
    if (user) {
      api.post("/notifications/read-all").catch(() => {});
    }
    toast.success("All notifications marked as read");
  };

  const handleClearNotifications = () => {
    setNotifications([]);
    try {
      localStorage.setItem("vybhz_notifications", JSON.stringify([]));
    } catch {}
    if (user) {
      api.delete("/notifications").catch(() => {});
    }
    toast.info("Cleared all notifications");
  };

  const handleNotificationClick = (notif: DrawerNotification) => {
    const updated = notifications.map((n) =>
      n.id === notif.id ? { ...n, read: true } : n
    );
    setNotifications(updated);
    try {
      localStorage.setItem("vybhz_notifications", JSON.stringify(updated));
    } catch {}

    if (user && !notif.id.startsWith("notif-")) {
      api.patch(`/notifications/${notif.id}/read`).catch(() => {});
    }

    if (notif.link) {
      setDrawerOpen(false);
      navigate(withCity(notif.link, city));
    }
  };
  const [faqCategory, setFaqCategory] = useState<"all" | "booking" | "cancellation" | "payment" | "account">("all");
  const [faqSearch, setFaqSearch] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [searchParams, setSearchParams] = useSearchParams();

  const cityFromUrl = searchParams.get("city");
  const city = cityFromUrl || getStoredCity() || "Kochi";

  const setCity = (next: string) => {
    storeCity(next);
    const p = new URLSearchParams(searchParams);
    p.set("city", next);
    setSearchParams(p, { replace: true });
  };

  useEffect(() => {
    const DISCOVERY_PATHS = ["/", "/movies", "/events", "/dining", "/restaurants"];
    const onDiscovery = DISCOVERY_PATHS.some((p) =>
      p === "/" ? location.pathname === "/" : location.pathname.startsWith(p),
    );
    if (!onDiscovery) return;

    if (cityFromUrl) {
      storeCity(cityFromUrl);
      return;
    }

    const stored = getStoredCity();
    if (stored) {
      const p = new URLSearchParams(searchParams);
      p.set("city", stored);
      setSearchParams(p, { replace: true });
      return;
    }

    detectCity().then((c) => {
      if (!c) return;
      if (
        !getStoredCity() &&
        !new URLSearchParams(window.location.search).get("city")
      ) {
        storeCity(c);
        const p = new URLSearchParams(window.location.search);
        p.set("city", c);
        setSearchParams(p, { replace: true });
      }
    });
  }, [location.pathname]);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    movies: [],
    events: [],
    restaurants: [],
  });
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowDropdown(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) {
      setResults({ movies: [], events: [], restaurants: [] });
      setShowDropdown(false);
      return;
    }

    setShowDropdown(true);
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const [moviesRes, eventsRes] = await Promise.all([
          unwrap<any[]>(
            api.get("/movies", { params: { city, date: today } }),
          ).catch(() => []),
          unwrap<any>(api.get("/events")).catch(() => []),
        ]);

        const rawEvents = Array.isArray(eventsRes)
          ? eventsRes
          : eventsRes.items || [];

        const filteredMovies = moviesRes
          .filter(
            (m: any) =>
              m.title.toLowerCase().includes(q) ||
              (m.language && m.language.toLowerCase().includes(q)),
          )
          .slice(0, 4);

        const filteredEvents = rawEvents
          .filter(
            (e: any) =>
              e.title.toLowerCase().includes(q) ||
              (e.category && e.category.toLowerCase().includes(q)),
          )
          .slice(0, 4);

        setResults({
          movies: filteredMovies,
          events: filteredEvents,
          restaurants: [],
        });
      } catch (err) {
        console.error("Global search error", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, city]);

  const hasResults =
    results.movies.length > 0 ||
    results.events.length > 0 ||
    results.restaurants.length > 0;

  const displayName = !user?.full_name || user.full_name === "Phone User" ? "User" : user.full_name;

  const initials = (displayName || user?.email || "U")
    .split(" ")
    .map((w: string) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleProfileNavigation = (path: string) => {
    setDrawerOpen(false);
    navigate(path);
  };

  const handleCopyVoucher = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Coupon ${code} copied to clipboard!`);
    setTimeout(() => setCopiedCode(null), 3000);
  };

  const filteredFaqs = FAQ_ITEMS.filter((item) => {
    const matchesCategory = faqCategory === "all" || item.category === faqCategory;
    const matchesQuery =
      !faqSearch.trim() ||
      item.q.toLowerCase().includes(faqSearch.toLowerCase()) ||
      item.a.toLowerCase().includes(faqSearch.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <header className="vybhz-app-header fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 shadow-sm transition-all duration-300 font-sans pt-[env(safe-area-inset-top,0px)]">
      <div className="mx-auto flex max-w-[1240px] items-center gap-2 sm:gap-6 px-3 sm:px-4 h-[72px] sm:h-[88px]">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            to={withCity("/", city)}
            onClick={() => {
              window.scrollTo({ top: 0, left: 0, behavior: "instant" });
              document.documentElement.scrollTop = 0;
              document.body.scrollTop = 0;
            }}
            className="flex items-center shrink-0 py-1"
          >
            <img
              src="/logo.png"
              alt="Vybhz"
              className="h-[52px] sm:h-16 md:h-20 w-auto object-contain hover:scale-105 transition-transform"
            />
          </Link>

          {/* Mobile Location Selector */}
          {showLocation && (
            <button
              type="button"
              onClick={() => setIsCityModalOpen(true)}
              className="md:hidden flex items-center gap-1 text-xs font-semibold text-gray-800 bg-gray-100 hover:bg-gray-200 active:scale-95 px-2.5 py-1.5 rounded-full transition cursor-pointer select-none shrink-0 border border-gray-200/80 shadow-2xs"
              title="Select City"
            >
              <MapPin className="h-3.5 w-3.5 text-[#6D28D9] shrink-0" />
              <span className="max-w-[85px] sm:max-w-[120px] truncate">{displayCityName(city)}</span>
              <ChevronDown className="h-3 w-3 text-gray-500 shrink-0" />
            </button>
          )}
        </div>

        <div
          onClick={() => setIsSearchModalOpen(true)}
          className="relative hidden md:flex flex-1 max-w-[550px] lg:max-w-[620px] ml-4 cursor-pointer group"
        >
          <div className="flex w-full items-center bg-gray-50 group-hover:bg-white border border-gray-200 group-hover:border-gray-300 rounded-md transition shadow-inner shadow-gray-100/50 py-2.5 px-3">
            <Search className="h-4 w-4 text-gray-400 mr-3 shrink-0" />
            <span className="text-sm text-gray-400 select-none truncate">
              Search for Movies, Events...
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0 ml-auto">
          {/* Desktop City Selector */}
          {showLocation && (
            <button
              type="button"
              onClick={() => setIsCityModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-[#6D28D9] transition-colors cursor-pointer select-none py-1 px-1.5 rounded-md hover:bg-gray-50"
            >
              <MapPin className="h-4 w-4 text-[#6D28D9] shrink-0" />
              <span>{displayCityName(city)}</span>
              <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
            </button>
          )}

          {/* Desktop User / Sign In */}
          <div className="hidden md:flex items-center">
            {user ? (
              <button
                onClick={() => {
                  setDrawerTab("main");
                  setDrawerOpen(true);
                }}
                className="flex items-center gap-2 rounded-full hover:bg-gray-100 p-1 pr-2.5 transition cursor-pointer"
              >
                <Avatar className="h-7 w-7 border border-gray-200">
                  <AvatarFallback className="bg-[#6D28D9]/10 text-xs font-bold text-[#6D28D9]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-gray-800 max-w-[85px] truncate">
                  {displayName.split(" ")[0]}
                </span>
              </button>
            ) : (
              <Button
                onClick={() => openAuthModal("get-started")}
                className="rounded text-xs font-semibold h-8 px-4 bg-[#6D28D9] hover:bg-[#8B5CF6] text-white shadow-none transition cursor-pointer"
              >
                Sign in
              </Button>
            )}
          </div>

          {/* Desktop Menu (Hamburger) */}
          <button
            onClick={() => {
              setDrawerTab("main");
              setDrawerOpen(true);
            }}
            className="hidden md:flex text-gray-700 hover:text-[#6D28D9] p-1.5 rounded-lg hover:bg-gray-100 transition cursor-pointer"
            title="Menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* Mobile Quick Portal Pill for Theatre Partner, Partner, or Admin */}
          {user?.role === "THEATRE_PARTNER" && (
            <Link
              to="/theatre/dashboard"
              className="md:hidden flex items-center gap-1 text-[11px] font-bold text-white bg-[#6D28D9] hover:bg-[#8B5CF6] active:scale-95 px-2.5 py-1.5 rounded-full shadow-xs transition shrink-0"
              title="Theatre Partner Portal"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Portal</span>
            </Link>
          )}
          {user?.role === "PARTNER" && (
            <Link
              to="/partner/dashboard"
              className="md:hidden flex items-center gap-1 text-[11px] font-bold text-white bg-[#6D28D9] hover:bg-[#8B5CF6] active:scale-95 px-2.5 py-1.5 rounded-full shadow-xs transition shrink-0"
              title="Partner Dashboard"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Portal</span>
            </Link>
          )}
          {isAnyAdminRole(user?.role) && (
            <Link
              to="/admin"
              className="md:hidden flex items-center gap-1 text-[11px] font-bold text-white bg-[#6D28D9] hover:bg-[#8B5CF6] active:scale-95 px-2.5 py-1.5 rounded-full shadow-xs transition shrink-0"
              title="Admin Portal"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          )}

          {/* Mobile Only: Single Profile Icon Button */}
          <button
            type="button"
            onClick={() => {
              setDrawerTab("main");
              setDrawerOpen(true);
            }}
            className="md:hidden flex items-center justify-center p-1 rounded-full hover:bg-gray-100 active:scale-95 transition cursor-pointer text-gray-700"
            title="Profile & Menu"
            aria-label="Profile and Menu"
          >
            {user ? (
              <Avatar className="h-8 w-8 border border-gray-200 shadow-2xs">
                <AvatarFallback className="bg-[#6D28D9]/10 text-xs font-bold text-[#6D28D9]">
                  {initials}
                </AvatarFallback>
              </Avatar>
            ) : (
              <div className="h-8 w-8 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-600">
                <User className="h-4.5 w-4.5" />
              </div>
            )}
          </button>
        </div>
      </div>

      <div className="hidden lg:block bg-[#F5F5FA] border-t border-gray-200">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-4 h-10">
          <div className="flex items-center gap-6">
            {navLinks.map((link, i) => (
              <Link
                key={`${link.href}-${i}`}
                to={withCity(link.href, city)}
                onClick={() => {
                  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
                  document.documentElement.scrollTop = 0;
                  document.body.scrollTop = 0;
                }}
                className={`text-[13px] font-medium transition-colors hover:text-[#6D28D9] ${
                  location.pathname.startsWith(link.href)
                    ? "text-[#6D28D9] font-semibold"
                    : "text-gray-600"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
          {user?.role === "THEATRE_PARTNER" ? (
            <Link
              to="/theatre/dashboard"
              className="flex items-center gap-1.5 text-[13px] font-semibold text-[#6D28D9] bg-[#6D28D9]/5 hover:bg-[#6D28D9]/10 px-2.5 py-1 rounded-full transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Theatre Dashboard</span>
            </Link>
          ) : user?.role === "PARTNER" ? (
            <Link
              to="/partner/dashboard"
              className="flex items-center gap-1.5 text-[13px] font-semibold text-[#6D28D9] bg-[#6D28D9]/5 hover:bg-[#6D28D9]/10 px-2.5 py-1 rounded-full transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Partner Dashboard</span>
            </Link>
          ) : isAnyAdminRole(user?.role) ? (
            <Link
              to="/admin"
              className="flex items-center gap-1.5 text-[13px] font-semibold text-[#6D28D9] bg-[#6D28D9]/5 hover:bg-[#6D28D9]/10 px-2.5 py-1 rounded-full transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Admin Portal</span>
            </Link>
          ) : (
            <Link
              to="/partner/become"
              className="text-[13px] font-medium text-gray-600 hover:text-[#6D28D9] transition-colors"
            >
              Become a Partner
            </Link>
          )}
        </div>
      </div>



      <Sheet open={drawerOpen} onOpenChange={(open) => {
        setDrawerOpen(open);
        if (!open) {
          setTimeout(() => setDrawerTab("main"), 200);
        }
      }}>
        <SheetContent
          side="right"
          hideDefaultClose
          className="w-full sm:w-[420px] p-0 flex flex-col bg-white border-l border-gray-200 z-[100] outline-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
        >
          {drawerTab === "main" && (
            <div className="flex flex-col h-full animate-in fade-in duration-200">
              {/* Dedicated Safe Top Header Bar with Close Button */}
              <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Menu
                </span>
                <SheetClose className="p-2 -mr-1.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition flex items-center justify-center cursor-pointer">
                  <X className="h-5 w-5" />
                  <span className="sr-only">Close</span>
                </SheetClose>
              </div>

              {user ? (
                <div
                  className="p-6 flex items-center justify-between border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition"
                  onClick={() => handleProfileNavigation(withCity("/profile/edit", city))}
                >
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 leading-tight">
                      {`Hi, ${displayName}`}
                    </h2>
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 hover:text-[#6D28D9] transition">
                      Edit Profile <ChevronRight size={14} />
                    </p>
                  </div>
                  <Avatar className="h-12 w-12 border border-gray-200 shadow-sm">
                    <AvatarFallback className="bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-base">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </div>
              ) : (
                <div className="p-6 border-b border-gray-100 bg-[#F9F9FA]">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xl font-bold text-gray-900">Hey!</h2>
                    <div className="h-10 w-10 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-sm">
                      <User className="h-5 w-5 text-gray-500" />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                    Unlock special offers, personalized recommendations & faster bookings
                  </p>
                  <Button
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuthModal("get-started");
                    }}
                    className="w-full bg-[#6D28D9] hover:bg-[#8B5CF6] text-white font-semibold py-2.5 rounded-lg text-sm transition shadow-sm"
                  >
                    Login / Register
                  </Button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto py-2 divide-y divide-gray-50">
                <div className="py-1">
                  <DrawerMenuItem
                    icon={Bell}
                    title="Notifications"
                    badge={unreadNotifCount > 0 ? `${unreadNotifCount}` : undefined}
                    onClick={() => setDrawerTab("notifications")}
                  />

                  <DrawerMenuItem
                    icon={Ticket}
                    title="Your Orders"
                    subtitle="View all your bookings & purchases"
                    onClick={() => handleProfileNavigation(withCity("/profile?tab=orders", city))}
                  />

                  <DrawerMenuItem
                    icon={Sparkles}
                    title="My Fashion Coupons"
                    subtitle="In-store retail & showroom discounts"
                    onClick={() => handleProfileNavigation("/my-coupons")}
                  />

                  <DrawerMenuItem
                    icon={Heart}
                    title="Your Wishlist"
                    onClick={() => handleProfileNavigation(withCity("/profile?tab=saved", city))}
                  />

                  <DrawerMenuItem
                    icon={Tv}
                    title="Stream Library"
                    subtitle="Rented & Purchased Movies"
                    onClick={() => handleProfileNavigation(withCity("/movies", city))}
                  />

                  

                  <DrawerMenuItem
                    icon={MessageSquare}
                    title="Help & Support"
                    subtitle="View commonly asked queries and Chat"
                    onClick={() => handleProfileNavigation("/support")}
                  />

                  <DrawerMenuItem
                    icon={Settings}
                    title="Accounts & Settings"
                    subtitle="Location, Payments, Permissions & More"
                    onClick={() => setDrawerTab("settings")}
                  />

                  <DrawerMenuItem
                    icon={Gift}
                    title="Rewards"
                    subtitle="View your rewards & unlock new ones"
                    onClick={() => setDrawerTab("rewards")}
                  />

                  <DrawerMenuItem
                    icon={HeartHandshake}
                    title="BookAChange"
                    onClick={() => setDrawerTab("bookAChange")}
                  />
                </div>

                <div className="py-1">
                  {user?.role === "THEATRE_PARTNER" && (
                    <DrawerMenuItem
                      icon={Building2}
                      title="Theatre Partner Portal"
                      subtitle="Manage screens, showtimes & bookings"
                      onClick={() => handleProfileNavigation("/theatre/dashboard")}
                    />
                  )}

                  {user?.role === "PARTNER" && (
                    <DrawerMenuItem
                      icon={LayoutDashboard}
                      title="Partner Dashboard"
                      subtitle="Manage your listings and venues"
                      onClick={() => handleProfileNavigation("/partner/dashboard")}
                    />
                  )}

                  {user?.role !== "PARTNER" &&
                    user?.role !== "THEATRE_PARTNER" &&
                    !isAnyAdminRole(user?.role) && (
                      <DrawerMenuItem
                        icon={Sparkles}
                        title="Become a Partner"
                        subtitle="Got an event or venue? Partner with us"
                        onClick={() => handleProfileNavigation("/partner/become")}
                      />
                    )}

                  {isAnyAdminRole(user?.role) && (
                    <>
                      <DrawerMenuItem
                        icon={LayoutDashboard}
                        title="Admin Control Center"
                        subtitle="Full platform control & metrics"
                        onClick={() => handleProfileNavigation("/admin")}
                      />
                      <DrawerMenuItem
                        icon={Film}
                        title="Movies Control"
                        subtitle="Manage catalog and visibility"
                        onClick={() => handleProfileNavigation("/admin?tab=movies")}
                      />
                      <DrawerMenuItem
                        icon={Users}
                        title="User Management"
                        subtitle="Manage, block & inspect users"
                        onClick={() => handleProfileNavigation("/admin?tab=users")}
                      />
                      <DrawerMenuItem
                        icon={ShieldCheck}
                        title="Event Moderation"
                        subtitle="Review and approve events"
                        onClick={() => handleProfileNavigation("/admin/moderation")}
                      />
                      <DrawerMenuItem
                        icon={HeartHandshake}
                        title="Partner Verification"
                        subtitle="Verify partner requests"
                        onClick={() => handleProfileNavigation("/admin/partners")}
                      />
                    </>
                  )}
                </div>
              </div>

              {user && (
                <div className="p-4 border-t border-gray-100 bg-white">
                  <Button
                    onClick={() => {
                      setDrawerOpen(false);
                      signOut();
                    }}
                    variant="outline"
                    className="w-full border border-[#6D28D9] text-[#6D28D9] hover:bg-[#6D28D9]/5 hover:text-[#8B5CF6] rounded-lg h-11 font-semibold bg-white transition shadow-sm"
                  >
                    Sign out
                  </Button>
                </div>
              )}
            </div>
          )}

          {drawerTab === "notifications" && (
            <div className="flex flex-col h-full animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setDrawerTab("main")}
                    className="p-1.5 hover:bg-gray-100 rounded-full text-gray-600 hover:text-gray-900 transition"
                    title="Back"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-gray-900 leading-tight">
                      Notifications
                    </h2>
                    {unreadNotifCount > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-[#6D28D9] text-white rounded-full">
                        {unreadNotifCount}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadNotifCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-[#6D28D9] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                  <SheetClose className="p-1.5 hover:bg-gray-100 rounded-full text-gray-500">
                    <X className="h-5 w-5" />
                  </SheetClose>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
                {notifications.length === 0 ? (
                  <div className="text-center py-20 px-6">
                    <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-3 text-gray-400">
                      <Bell size={24} />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">No Notifications</h3>
                    <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                      You are all caught up! Bookings, vouchers, and personalized alerts will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`p-4 flex items-start gap-3 hover:bg-gray-50 transition cursor-pointer ${
                        !notif.read ? "bg-[#6D28D9]/[0.02]" : ""
                      }`}
                    >
                      <div
                        className={`p-2.5 rounded-full shrink-0 ${
                          notif.type === "booking"
                            ? "bg-green-100 text-green-700"
                            : notif.type === "offer"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-[#6D28D9]/10 text-[#6D28D9]"
                        }`}
                      >
                        {notif.type === "booking" ? (
                          <Ticket size={16} />
                        ) : notif.type === "offer" ? (
                          <Gift size={16} />
                        ) : (
                          <Bell size={16} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4
                            className={`text-xs truncate ${
                              !notif.read ? "font-bold text-gray-900" : "font-medium text-gray-700"
                            }`}
                          >
                            {notif.title}
                          </h4>
                          {!notif.read && (
                            <span className="w-2 h-2 rounded-full bg-[#6D28D9] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                          {notif.description}
                        </p>
                        <span className="text-[10px] text-gray-400 mt-1.5 block">
                          {notif.time}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {notifications.length > 0 && (
                <div className="p-3 border-t border-gray-100 bg-gray-50 text-center">
                  <button
                    onClick={handleClearNotifications}
                    className="text-xs text-gray-500 hover:text-gray-800 font-medium"
                  >
                    Clear all notifications
                  </button>
                </div>
              )}
            </div>
          )}

          

          {drawerTab === "bookAChange" && (
            <div className="flex flex-col h-full animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setDrawerTab("main")}
                    className="p-1.5 hover:bg-gray-100 rounded-full text-gray-600 hover:text-gray-900 transition"
                    title="Back"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h2 className="text-lg font-bold text-gray-900 leading-tight">
                    BookAChange
                  </h2>
                </div>
                <SheetClose className="p-1.5 hover:bg-gray-100 rounded-full text-gray-500">
                  <X className="h-5 w-5" />
                </SheetClose>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                <div className="text-center py-4">
                  <div className="w-16 h-16 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] flex items-center justify-center mx-auto mb-3">
                    <HeartHandshake size={32} />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Round Up for a Cause</h3>
                  <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                    Through BookAChange, every time you book a ticket, just ₹1 contributes to educating underprivileged youth, supporting rural cinema artists, and building community art libraries.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                    <p className="text-xl font-extrabold text-[#6D28D9]">1.2 Cr+</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">Lives Impacted</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                    <p className="text-xl font-extrabold text-[#6D28D9]">₹8.4 Cr</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">Funds Raised</p>
                  </div>
                </div>

                <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                  <p className="text-xs font-bold text-amber-900">Auto-Contribute Enabled</p>
                  <p className="text-[11px] text-amber-700 mt-1">
                    Your next bookings will automatically round up ₹1 for BookAChange. You can opt out at checkout at any time.
                  </p>
                </div>
              </div>
            </div>
          )}

          {drawerTab === "help" && (
            <div className="flex flex-col h-full animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setDrawerTab("main")}
                    className="p-1.5 hover:bg-gray-100 rounded-full text-gray-600 hover:text-gray-900 transition"
                    title="Back"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 leading-tight">
                      Help & Support
                    </h2>
                    <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                      <span className="h-2 w-2 rounded-full bg-green-500 inline-block" />
                      24x7 Customer Care
                    </p>
                  </div>
                </div>
                <SheetClose className="p-1.5 hover:bg-gray-100 rounded-full text-gray-500">
                  <X className="h-5 w-5" />
                </SheetClose>
              </div>

              <div className="p-4 bg-gray-50 border-b border-gray-100">
                <div className="flex items-center bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-inner">
                  <Search className="h-4 w-4 text-gray-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={faqSearch}
                    onChange={(e) => setFaqSearch(e.target.value)}
                    placeholder="Search queries, refunds, bookings..."
                    className="w-full text-xs text-gray-800 bg-transparent focus:outline-none placeholder:text-gray-400"
                  />
                  {faqSearch && (
                    <button onClick={() => setFaqSearch("")}>
                      <X className="h-3.5 w-3.5 text-gray-400" />
                    </button>
                  )}
                </div>

                <div className="flex gap-1.5 overflow-x-auto mt-3 pb-1 no-scrollbar text-xs">
                  {[
                    { id: "all", label: "All Topics" },
                    { id: "booking", label: "Bookings" },
                    { id: "cancellation", label: "Cancellations" },
                    { id: "payment", label: "Payments" },
                    { id: "account", label: "Account" },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setFaqCategory(cat.id as any)}
                      className={`px-3 py-1 rounded-full whitespace-nowrap font-medium transition ${
                        faqCategory === cat.id
                          ? "bg-[#6D28D9] text-white shadow-sm"
                          : "bg-white text-gray-600 border border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-1">
                  Frequently Asked Questions
                </p>

                {filteredFaqs.length === 0 ? (
                  <div className="text-center py-10 text-gray-400 text-xs">
                    No help topics found matching "{faqSearch}"
                  </div>
                ) : (
                  filteredFaqs.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-gray-200 bg-white overflow-hidden transition-all shadow-sm"
                      >
                        <button
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full text-left p-3.5 flex items-start justify-between gap-3 hover:bg-gray-50/70 transition"
                        >
                          <span className="text-xs font-semibold text-gray-900 leading-snug">
                            {faq.q}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 text-gray-400 shrink-0 mt-0.5 transition-transform duration-200 ${
                              isOpen ? "rotate-180 text-[#6D28D9]" : ""
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-3.5 pb-3.5 text-xs text-gray-600 leading-relaxed border-t border-gray-100 pt-2.5 bg-gray-50/40">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                <div className="mt-6 p-4 rounded-xl border border-gray-200 bg-gradient-to-br from-gray-50 to-white shadow-sm space-y-3">
                  <div className="flex items-center gap-2">
                    <Headphones className="h-4 w-4 text-[#6D28D9]" />
                    <span className="text-xs font-bold text-gray-900">
                      Still need help?
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    Our dedicated support specialists are available 24/7 to resolve any booking or ticketing concerns.
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <a
                      href="mailto:support@vybhz.com"
                      className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:border-[#6D28D9] hover:text-[#6D28D9] transition"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#6D28D9]" />
                      <span>Email Us</span>
                    </a>
                    <button
                      onClick={() =>
                        toast.info(
                          "Live Chat: Connecting you with a Vybhz support agent...",
                          { description: "Average wait time is under 1 minute." },
                        )
                      }
                      className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition shadow-sm"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Live Chat</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {drawerTab === "settings" && (
            <div className="flex flex-col h-full animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setDrawerTab("main")}
                    className="p-1.5 hover:bg-gray-100 rounded-full text-gray-600 hover:text-gray-900 transition"
                    title="Back"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 leading-tight">
                      Account & Settings
                    </h2>
                    <p className="text-xs text-gray-500">Preferences & App info</p>
                  </div>
                </div>
                <SheetClose className="p-1.5 hover:bg-gray-100 rounded-full text-gray-500">
                  <X className="h-5 w-5" />
                </SheetClose>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {showLocation && (
                  <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-2 shadow-sm">
                    <label className="text-xs font-semibold text-gray-700 block uppercase tracking-wider">
                      Current City
                    </label>
                    <p className="text-xs text-gray-500">
                      Showtimes and event schedules will be tailored to this city.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setIsCityModalOpen(true);
                      }}
                      className="w-full flex items-center justify-between rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-900 hover:border-[#6D28D9] transition cursor-pointer"
                    >
                      <span>{displayCityName(city)}</span>
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    </button>
                  </div>
                )}

                <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-gray-500" />
                      <span className="text-xs font-semibold text-gray-900">
                        Booking Notifications
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={bookingNotifEnabled}
                      onChange={(e) => handleToggleBookingNotif(e.target.checked)}
                      className="h-4 w-4 accent-[#6D28D9] rounded cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Receive timely updates, reminders, and e-tickets via Email & SMS.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-2 shadow-sm">
                  <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    Legal & Compliance
                  </p>
                  <Link
                    to="/terms"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center justify-between py-2 text-xs font-medium text-gray-700 hover:text-[#6D28D9] transition border-b border-gray-50"
                  >
                    <span>Terms & Conditions</span>
                    <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
                  </Link>
                  <Link
                    to="/privacy"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center justify-between py-2 text-xs font-medium text-gray-700 hover:text-[#6D28D9] transition border-b border-gray-50"
                  >
                    <span>Privacy Policy</span>
                    <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
                  </Link>
                  <Link
                    to="/profile/edit"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center justify-between py-2 text-xs font-medium text-red-600 hover:text-red-700 transition"
                  >
                    <span>Delete account</span>
                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                  </Link>
                </div>

                <div className="text-center text-[11px] text-gray-400 pt-4">
                  <p>Vybhz Entertainment v1.2.0</p>
                  <p className="mt-0.5">Made with Wine branding</p>
                </div>
              </div>
            </div>
          )}

          {drawerTab === "rewards" && (
            <div className="flex flex-col h-full animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setDrawerTab("main")}
                    className="p-1.5 hover:bg-gray-100 rounded-full text-gray-600 hover:text-gray-900 transition"
                    title="Back"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 leading-tight">
                      Rewards & Offers
                    </h2>
                    <p className="text-xs text-gray-500">Exclusive coupons & discounts</p>
                  </div>
                </div>
                <SheetClose className="p-1.5 hover:bg-gray-100 rounded-full text-gray-500">
                  <X className="h-5 w-5" />
                </SheetClose>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="p-4 rounded-xl border border-[#6D28D9]/20 bg-[#6D28D9]/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-[#6D28D9] text-white text-[10px] font-bold rounded uppercase tracking-wider">
                      New User Special
                    </span>
                    <button
                      onClick={() => handleCopyVoucher("VYBHZ20")}
                      className="flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:underline"
                    >
                      {copiedCode === "VYBHZ20" ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Code
                        </>
                      )}
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Flat 20% OFF on first event booking
                  </h3>
                  <p className="text-[11px] text-gray-600">
                    Use coupon code <strong className="text-[#6D28D9]">VYBHZ20</strong> at checkout on any live event or concert.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-2 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-amber-500 text-white text-[10px] font-bold rounded uppercase tracking-wider">
                      Weekend Special
                    </span>
                    <button
                      onClick={() => handleCopyVoucher("WEEKEND100")}
                      className="flex items-center gap-1 text-xs font-semibold text-gray-700 hover:text-[#6D28D9] hover:underline"
                    >
                      {copiedCode === "WEEKEND100" ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Code
                        </>
                      )}
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900">
                    ₹100 Cashback on movie showtimes
                  </h3>
                  <p className="text-[11px] text-gray-600">
                    Book 2 or more tickets with code <strong className="text-gray-900">WEEKEND100</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {showLocation && (
        <CitySelectionModal
          isOpen={isCityModalOpen}
          onClose={() => setIsCityModalOpen(false)}
          currentCity={city}
          onSelectCity={(newCity) => setCity(newCity)}
        />
      )}
      <GlobalSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        city={city}
      />
    </header>
  );
}

// Reusable menu item component for the side drawer
function DrawerMenuItem({
  icon: Icon,
  title,
  subtitle,
  onClick,
  badge,
}: {
  icon: any;
  title: string;
  subtitle?: string;
  onClick: () => void;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between px-6 py-3.5 hover:bg-gray-50 transition border-b border-gray-50 last:border-none group text-left"
    >
      <div className={`flex ${subtitle ? "items-start" : "items-center"} gap-3.5 min-w-0`}>
        <Icon className={`w-5 h-5 text-gray-500 group-hover:text-[#6D28D9] transition shrink-0 ${subtitle ? "mt-0.5" : ""}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[#6D28D9] transition truncate">
              {title}
            </h3>
            {badge && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#6D28D9] text-white shadow-sm">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{subtitle}</p>
          )}
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition shrink-0 ml-2" />
    </button>
  );
}
