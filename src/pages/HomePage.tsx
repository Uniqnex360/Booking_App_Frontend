import { useEffect, useState, useRef, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Capacitor } from '@capacitor/core';
import { Loader } from '@/components/common/Loader';
import { api, unwrap } from '@/api/client';
import { formatRupees } from '@/utils/currencyFormatter';
import { withCity } from '@/lib/cityLink';
import {
  Film,
  Music,
  Utensils,
  Sparkles,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Star,
  ChevronRight as ChevronRightIcon,
} from 'lucide-react';

interface MovieCard {
  id: string;
  title: string;
  language: string;
  duration_min: number;
  certificate: string;
  poster_url: string | null;
  genre?: string;
  is_trending?: boolean;
  rating?: number | null;
  external_rating?: number | null;
}

interface EventCard {
  id: string;
  title: string;
  category: string;
  venue_name: string;
  city: string;
  cover_image_url?: string | null;
  poster_image_url?: string | null;
  start_date: string;
  min_price_paise?: number;
}

// Location-specific banners (fallback is generic)
const BANNERS_BY_CITY: Record<
  string,
  { title: string; subtitle: string; image: string; link: string }[]
> = {
  Kochi: [
    {
      title: 'PVR Cinemas — Now Booking',
      subtitle: 'IMAX & Dolby Atmos at PVR Lulu Mall, Kochi',
      image:
        'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=1240&auto=format&fit=crop&q=80',
      link: '/movies',
    },
    {
      title: 'Live Events & Concerts',
      subtitle: 'The best shows and experiences in Kochi',
      image:
        'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1240&auto=format&fit=crop&q=80',
      link: '/events',
    },
  ],
  Chennai: [
    {
      title: 'Movies in Chennai',
      subtitle: 'Book tickets at top cinemas across Chennai',
      image:
        'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1240&auto=format&fit=crop&q=80',
      link: '/movies',
    },
    {
      title: 'Live Events in Chennai',
      subtitle: 'Concerts, plays & experiences near you',
      image:
        'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1240&auto=format&fit=crop&q=80',
      link: '/events',
    },
  ],
};

const DEFAULT_BANNERS = [
  {
    title: 'Movies Near You',
    subtitle: 'Book tickets at the best cinemas in your city',
    image:
      'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=1240&auto=format&fit=crop&q=80',
    link: '/movies',
  },
  {
    title: 'Live Events & Concerts',
    subtitle: 'The best shows and experiences near you',
    image:
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1240&auto=format&fit=crop&q=80',
    link: '/events',
  },
];

const CATEGORIES = [
  { icon: Film, title: 'Movies', link: '/movies', bg: 'bg-vybhz-purple text-white', ring: 'border-vybhz-purple' },
  { icon: Music, title: 'Events', link: '/events', bg: 'bg-vybhz-purple/15 text-vybhz-purple', ring: 'border-vybhz-purple/25' },
  { icon: Utensils, title: 'Dining', link: '/restaurants', bg: 'bg-vybhz-orange/15 text-vybhz-orange', ring: 'border-vybhz-orange/30' },
  { icon: Sparkles, title: 'Fashion', link: '/fashion', bg: 'bg-vybhz-pink/10 text-vybhz-pink', ring: 'border-vybhz-pink/30' },
  { icon: MapPin, title: 'Venues', link: '/venues', bg: 'bg-vybhz-blue/15 text-vybhz-blue', ring: 'border-vybhz-blue/30' },
];

const CITY_STORAGE_KEY = 'vybhz_selected_city';

function getStoredCity(): string | null {
  try {
    return (
      localStorage.getItem(CITY_STORAGE_KEY) ||
      localStorage.getItem('vyhbz_selected_city')
    );
  } catch {
    return null;
  }
}

function HorizontalScroller({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const scroll = (dir: -1 | 1) => {
    if (ref.current) {
      const clientWidth = ref.current.clientWidth;
      ref.current.scrollBy({ left: dir * (clientWidth * 0.75), behavior: 'smooth' });
    }
  };

  return (
    <div className={`relative group/row ${className}`}>
      <button
        type="button"
        aria-label="Scroll left"
        onClick={() => scroll(-1)}
        className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.2)] text-gray-700 opacity-0 group-hover/row:opacity-100 transition hover:scale-105"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>

      <div
        ref={ref}
        className="flex gap-6 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-4 pt-2 px-1"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {children}
      </div>

      <button
        type="button"
        aria-label="Scroll right"
        onClick={() => scroll(1)}
        className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.2)] text-gray-700 opacity-0 group-hover/row:opacity-100 transition hover:scale-105"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const [movies, setMovies] = useState<MovieCard[]>([]);
  const [events, setEvents] = useState<EventCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentBanner, setCurrentBanner] = useState(0);
  const [searchParams] = useSearchParams();

  // Same priority as Header: URL → localStorage → default
  const city =
    searchParams.get('city') || getStoredCity() || 'Kochi';

  const heroBanners = useMemo(
    () => BANNERS_BY_CITY[city] || DEFAULT_BANNERS,
    [city]
  );

  useEffect(() => {
    setCurrentBanner(0);
  }, [city]);

  useEffect(() => {
    const t = setInterval(
      () => setCurrentBanner((p) => (p + 1) % heroBanners.length),
      5000
    );
    return () => clearInterval(t);
  }, [heroBanners.length]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setMovies([]); // clear immediately so old city movies don't flash
      try {
        const [moviesData, eventsData] = await Promise.all([
          unwrap<MovieCard[]>(
            api.get(`/movies`, { params: { city, limit: 20 } })
          ).catch(() => []),
          unwrap<any>(api.get(`/events`, { params: { limit: 20 } })).catch(() => ({ items: [] })),
        ]);
        if (cancelled) return;
        setMovies(moviesData.slice(0, 20));
        const items = Array.isArray(eventsData)
          ? eventsData
          : eventsData.items || [];
        const now = new Date();
        const cityLower = (city || '').toLowerCase().trim();
        const upcomingOrLive = items.filter((e: any) => {
          if (e.ends_at && new Date(e.ends_at) < now) return false;
          if (cityLower) {
            const eCity = (e.city || '').toLowerCase().trim();
            if (eCity === cityLower) return true;
            if ((eCity === 'bangalore' || eCity === 'bengaluru') && (cityLower === 'bangalore' || cityLower === 'bengaluru')) return true;
            if ((eCity === 'kochi' || eCity === 'cochin' || eCity === 'ernakulam') && (cityLower === 'kochi' || cityLower === 'cochin' || cityLower === 'ernakulam')) return true;
            if ((eCity === 'chennai' || eCity === 'madras') && (cityLower === 'chennai' || cityLower === 'madras')) return true;
            return false;
          }
          return true;
        });
        setEvents(upcomingOrLive.slice(0, 8));
      } catch (err) {
        console.error('Failed to load homepage data', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [city]);

  return (
    <div className="min-h-screen bg-vybhz-mist text-vybhz-ink pb-20 md:pb-0 font-sans">
      <Header />

      <div className="pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[104px]">
        <section className="bg-vybhz-surface pb-6 pt-3 border-b border-vybhz-line/60">
          <div className="px-4 max-w-[1240px] mx-auto">
            <div className="relative h-[190px] sm:h-[260px] md:h-[320px] overflow-hidden rounded-2xl shadow-sm cursor-pointer group">
              {heroBanners.map((banner, idx) => (
                <div
                  key={`${city}-${idx}`}
                  onClick={() => navigate(withCity(banner.link, city))}
                  className={`absolute inset-0 bg-vybhz-purple transition-opacity duration-300 ${
                    idx === currentBanner
                      ? 'opacity-100 z-1'
                      : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  <img
                    src={banner.image}
                    alt={banner.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-vybhz-purple/90 via-vybhz-purple/60 to-vybhz-pink/25" />
                  <div className="absolute inset-0 flex items-center px-6 sm:px-8 md:px-12">
                    <div className="max-w-lg">
                      <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-2 leading-tight">
                        {banner.title}
                      </h2>
                      <p className="text-sm md:text-base text-white/85 mb-4">
                        {banner.subtitle}
                      </p>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-vybhz-pink px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition group-hover:opacity-95">
                        Explore Now <ChevronRightIcon className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                {heroBanners.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentBanner(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === currentBanner ? 'bg-white w-5' : 'bg-white/50 w-1.5'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                aria-label="Previous banner"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentBanner(
                    (p) => (p - 1 + heroBanners.length) % heroBanners.length
                  );
                }}
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/35 text-white items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/55"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next banner"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentBanner((p) => (p + 1) % heroBanners.length);
                }}
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/35 text-white items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/55"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Category Quick Tiles */}
            <div className="mt-5 grid grid-cols-5 gap-2 sm:gap-4">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.title}
                    to={withCity(cat.link, city)}
                    className={`flex flex-col items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border ${cat.ring} bg-vybhz-mist/60 hover:bg-vybhz-surface p-2.5 sm:p-4 text-center shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md`}
                  >
                    <div className={`flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl ${cat.bg}`}>
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <span className="text-[11px] sm:text-sm font-semibold text-vybhz-ink line-clamp-1">
                      {cat.title}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Recommended Movies */}
        <section className="max-w-[1240px] mx-auto px-4 py-8 sm:py-10">
          <div className="flex items-center justify-between mb-5 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-vybhz-ink">
              Recommended Movies
            </h2>
            <Link
              to={withCity('/movies', city)}
              className="text-sm font-semibold text-vybhz-purple hover:text-vybhz-pink flex items-center transition-colors"
            >
              See All <ChevronRightIcon className="h-4 w-4 ml-0.5" />
            </Link>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader />
            </div>
          ) : movies.length === 0 ? (
            <div className="bg-vybhz-surface border border-vybhz-line rounded-xl p-10 text-center text-vybhz-slate">
              No movies currently playing in {city}. Check back soon!
            </div>
          ) : (
            <HorizontalScroller>
              {movies.map((m) => (
                <Link
                  key={m.id}
                  to={withCity(`/movies/${m.id}`, city)}
                  className="snap-start shrink-0 w-[160px] sm:w-[190px] md:w-[225px] rounded-2xl border border-vybhz-line bg-vybhz-surface p-2.5 shadow-xs hover:shadow-md transition flex flex-col group"
                >
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-vybhz-mist">
                    {m.poster_url ? (
                      <img
                        src={m.poster_url}
                        alt={m.title}
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-vybhz-slate">
                        <Film className="h-10 w-10" />
                      </div>
                    )}
                    {(m.rating != null || m.external_rating != null) && (
                      <div className="absolute bottom-0 inset-x-0 bg-vybhz-ink/85 backdrop-blur-sm py-1.5 px-3 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-white text-xs font-semibold">
                          <Star className="h-3.5 w-3.5 fill-vybhz-yellow text-vybhz-yellow" />
                          <span>{m.rating != null ? `${m.rating}/10` : `${m.external_rating}/10`}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="pt-2.5 px-1 flex-1 flex flex-col">
                    <h3 className="font-bold text-sm sm:text-base text-vybhz-ink line-clamp-1 group-hover:text-vybhz-purple transition-colors">
                      {m.title}
                    </h3>
                    <p className="text-xs text-vybhz-slate mt-0.5 line-clamp-1">
                      {m.genre || `${m.certificate} • ${m.language}`}
                    </p>
                    <span className="mt-3 inline-flex items-center justify-center gap-1 w-full rounded-xl border border-vybhz-purple/30 bg-vybhz-mist text-vybhz-purple group-hover:bg-vybhz-purple group-hover:text-white text-xs font-semibold py-2 transition">
                      Book Tickets <ChevronRightIcon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </HorizontalScroller>
          )}
        </section>

        <section className="max-w-[1240px] mx-auto px-4 py-3">
          <div
            onClick={() => navigate(withCity('/movies', city))}
            className="rounded-2xl bg-gradient-to-r from-vybhz-purple to-vybhz-pink px-6 py-6 md:px-10 md:py-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-md cursor-pointer hover:shadow-lg transition"
          >
            <div className="flex items-center gap-4">
              <div className="bg-white/20 w-12 h-12 rounded-full flex items-center justify-center shrink-0">
                <Film className="h-6 w-6 text-white ml-0.5" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-white">
                  Endless Entertainment Anytime.
                </h3>
                <p className="text-white/85 text-sm mt-1">
                  Watch new movies & live events in {city}.
                </p>
              </div>
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white text-vybhz-purple px-5 py-2.5 text-sm font-bold shadow-sm shrink-0">
              Explore Movies <ChevronRightIcon className="h-4 w-4" />
            </span>
          </div>
        </section>

        <section className="max-w-[1240px] mx-auto px-4 py-8 sm:py-10">
          <div className="flex items-center justify-between mb-5 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-vybhz-ink">The Best Events</h2>
            <Link
              to={withCity('/events', city)}
              className="text-sm font-semibold text-vybhz-purple hover:text-vybhz-pink flex items-center transition-colors"
            >
              See All <ChevronRightIcon className="h-4 w-4 ml-0.5" />
            </Link>
          </div>

          {events.length === 0 ? (
            <div className="bg-vybhz-surface border border-vybhz-line rounded-xl p-10 text-center text-vybhz-slate">
              No upcoming events. Check back soon!
            </div>
          ) : (
            <HorizontalScroller>
              {events.map((e) => (
                <Link
                  key={e.id}
                  to={withCity(`/booking/event/${e.id}`, city)}
                  className="snap-start shrink-0 w-[230px] sm:w-[270px] rounded-2xl border border-vybhz-line bg-vybhz-surface p-2.5 shadow-xs hover:shadow-md transition flex flex-col group cursor-pointer"
                >
                  <div className="aspect-[4/3] rounded-xl bg-vybhz-mist overflow-hidden relative">
                    {e.poster_image_url || e.cover_image_url ? (
                      <img
                        src={e.poster_image_url || e.cover_image_url!}
                        alt={e.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-vybhz-mist">
                        <Music className="h-10 w-10 text-vybhz-slate" />
                      </div>
                    )}
                    <div className="absolute top-2 right-2 bg-vybhz-surface/95 backdrop-blur px-2.5 py-0.5 rounded-full text-[10px] font-bold text-vybhz-purple uppercase border border-vybhz-line">
                      {e.category}
                    </div>
                  </div>

                  <div className="mt-3 px-1 flex-1 flex flex-col">
                    <h3 className="font-bold text-vybhz-ink text-sm sm:text-base line-clamp-2 leading-snug group-hover:text-vybhz-purple transition-colors">
                      {e.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-vybhz-slate mt-1 line-clamp-1">
                      {e.venue_name}, {e.city}
                    </p>
                    {e.start_date && (
                      <p className="text-xs text-vybhz-slate mt-0.5">
                        {new Date(e.start_date).toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    )}
                    {e.min_price_paise != null && (
                      <p className="text-sm font-semibold text-vybhz-purple mt-1.5">
                        {formatRupees(e.min_price_paise)} onwards
                      </p>
                    )}
                    <span className="mt-3 inline-flex items-center justify-center gap-1 w-full rounded-xl border border-vybhz-purple/30 bg-vybhz-mist text-vybhz-purple group-hover:bg-vybhz-purple group-hover:text-white text-xs font-semibold py-2 transition">
                      Book Tickets <ChevronRightIcon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </HorizontalScroller>
          )}
        </section>
      </div>

      {!loading && !Capacitor.isNativePlatform() && (
        <div className="hidden md:block">
          <Footer />
        </div>
      )}
    </div>
  );
}