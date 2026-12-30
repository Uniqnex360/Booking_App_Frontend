import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO, isValid } from 'date-fns';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  SlidersHorizontal,
  RotateCcw,
  MapPin,
  X,
} from 'lucide-react';

import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getStoredCity } from '@/utils/geolocation';
import { formatISTDate } from '@/utils/dateFormatter';
import { getEvents } from '@/api/event.api';
import type { EventItem } from '@/types/event.types';
import { WINE_COLOR, WINE_HOVER } from '@/constants/theme';

interface CategoryPill {
  value: string;
  label: string;
}

const CATEGORY_PILLS: CategoryPill[] = [
  { value: 'FINE_DINING', label: 'Fine Dining' },
  { value: 'STREET_FOOD', label: 'Street Food' },
  { value: 'SUNDAY_BRUNCH', label: 'Sunday Brunch' },
  { value: 'BUFFET', label: 'Buffet Spread' },
];

const DATE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'this-weekend', label: 'This Weekend' },
];

const MORE_FILTER_OPTIONS = [
  { value: 'POOLSIDE', label: 'Poolside' },
  { value: 'ROOFTOP', label: 'Rooftop' },
  { value: 'OUTDOOR_SEATING', label: 'Outdoor Seating' },
  { value: 'LIVE_MUSIC', label: 'Live Music' },
  { value: 'KIDS_ALLOWED', label: 'Kids Allowed' },
];

const PRICE_OPTIONS = [
  { value: 'free', label: 'Free' },
  { value: '0-500', label: '0 - 500' },
  { value: '500-2000', label: '501 - 2000' },
  { value: '2000+', label: 'Above 2000' },
];

function FilterAccordion({
  title,
  isOpen,
  onToggle,
  onClear,
  showClear,
  activeCount,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  onClear?: () => void;
  showClear?: boolean;
  activeCount?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50 transition select-none cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <ChevronDown
            className={`h-4 w-4 text-vybhz-purple transition-transform duration-200 ${
              isOpen ? 'rotate-0' : '-rotate-90'
            }`}
          />
          {title}
        </span>
        <div className="flex items-center gap-2">
          {activeCount !== undefined && activeCount > 0 && (
            <span className="text-[11px] font-bold text-vybhz-purple bg-vybhz-purple/10 px-2 py-0.5 rounded-full">
              {activeCount}
            </span>
          )}
          {showClear && onClear && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="text-xs text-gray-400 hover:text-vybhz-purple transition-colors font-normal cursor-pointer"
            >
              Clear
            </span>
          )}
        </div>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 flex flex-wrap gap-2 border-t border-gray-50">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterButton({
  label,
  isActive,
  onClick,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-xs px-3 py-1.5 rounded-md border transition cursor-pointer ${
        isActive
          ? 'bg-vybhz-purple border-vybhz-purple text-white font-medium'
          : 'bg-white border-gray-200 text-gray-700 hover:border-vybhz-purple hover:text-vybhz-purple'
      }`}
    >
      {label}
    </button>
  );
}

export default function DiningListingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [openDiningDropdown, setOpenDiningDropdown] = useState<'date' | 'more' | 'price' | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const scrollCategories = (dir: -1 | 1) => {
    categoryScrollRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  // Accordion toggle states
  const [openSections, setOpenSections] = useState({
    categories: true,
    date: false,
    moreFilters: false,
    price: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // URL Query state parsing
  const cityParam =
    searchParams.get('city') ||
    getStoredCity() ||
    'Kochi';

  const tagsParam = searchParams.get('tags');
  const selectedTags = useMemo(() => {
    if (!tagsParam) return [];
    return tagsParam.split(',').filter(Boolean);
  }, [tagsParam]);

  const dateFilter = searchParams.get('date');
  const priceFilter = searchParams.get('price');

  // Update query params helper
  const updateQuery = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const toggleTag = (val: string) => {
    let nextTags: string[];
    if (selectedTags.includes(val)) {
      nextTags = selectedTags.filter((t) => t !== val);
    } else {
      nextTags = [...selectedTags, val];
    }
    updateQuery('tags', nextTags.length > 0 ? nextTags.join(',') : null);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  };

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    if (cityParam) next.set('city', cityParam);
    setSearchParams(next, { replace: true });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    count += selectedTags.length;
    if (dateFilter) count++;
    if (priceFilter) count++;
    return count;
  }, [selectedTags, dateFilter, priceFilter]);

  // Fetch events
  useEffect(() => {
    let cancelled = false;
    const fetchDiningEvents = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const params: Record<string, string> = {
          category: 'dining',
          limit: '100',
        };
        if (cityParam) params.city = cityParam;
        if (selectedTags.length > 0) params.tags = selectedTags.join(',');
        if (dateFilter) params.date = dateFilter;
        if (priceFilter) params.price = priceFilter;

        const data = await getEvents(params);
        if (!cancelled) {
          setEvents(Array.isArray(data) ? data : []);
          setHasLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setFetchError('Unable to load dining experiences right now. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchDiningEvents();
    return () => {
      cancelled = true;
    };
  }, [cityParam, tagsParam, dateFilter, priceFilter, retryTick]);

  const filteredEvents = events;

  const formatDateBadge = (startsAt: string) => {
    const formatted = formatISTDate(startsAt, { weekday: 'short', day: 'numeric', month: 'short' });
    return formatted ? `${formatted} onwards` : 'Upcoming';
  };

  const primaryCategoryLabel = useMemo(() => {
    if (selectedTags.includes('FINE_DINING')) return 'Fine Dining';
    if (selectedTags.includes('STREET_FOOD')) return 'Street Food';
    if (selectedTags.includes('SUNDAY_BRUNCH')) return 'Sunday Brunch';
    if (selectedTags.includes('BUFFET')) return 'Buffet Spread';
    return 'Dining';
  }, [selectedTags]);

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
      <Header />

      {/* Main Container */}
      <main className="max-w-[1240px] w-full mx-auto px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16 flex-1">
        {/* ─── Purple Hero Banner ─── */}
        <div className="rounded-2xl bg-gradient-to-r from-[#2D006B] via-vybhz-purple to-vybhz-pink p-5 sm:p-8 text-white shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Dining in {cityParam}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 mt-1">
                Explore curated fine dining restaurants, buffets, Sunday brunches & chef tastings in your city
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Mobile Filter Toggle */}
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-1.5 bg-vybhz-surface text-vybhz-ink px-3 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-vybhz-purple" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-vybhz-pink" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ─── Horizontal Category Pills & Dropdowns ─── */}
        <div>
          <section className="min-w-0">
            {/* Category Pills Row above Cards */}
            <div className="mb-3 relative flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Scroll dining categories left"
                onClick={() => scrollCategories(-1)}
                className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-vybhz-surface text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div
                ref={categoryScrollRef}
                className="flex-1 flex items-center gap-2 overflow-x-auto py-1 no-scrollbar"
              >
                <button
                  type="button"
                  onClick={() => {
                    updateQuery('tags', null);
                    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
                    if (document.documentElement) document.documentElement.scrollTop = 0;
                    if (document.body) document.body.scrollTop = 0;
                  }}
                  className={`px-3.5 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                    !tagsParam
                      ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-sm font-semibold'
                      : 'bg-vybhz-surface text-vybhz-ink border-vybhz-line hover:border-vybhz-purple/50'
                  }`}
                >
                  All Dining
                </button>
                {CATEGORY_PILLS.map((pill) => {
                  const isSelected = selectedTags.includes(pill.value);
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      onClick={() => toggleTag(pill.value)}
                      className={`px-3.5 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                        isSelected
                          ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-sm font-semibold'
                          : 'bg-vybhz-surface text-vybhz-ink border-vybhz-line hover:border-vybhz-purple/50 hover:text-vybhz-purple'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label="Scroll dining categories right"
                onClick={() => scrollCategories(1)}
                className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-vybhz-surface text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Desktop Horizontal Filter Dropdowns (outside overflow-x-auto so popovers never clip) */}
            <div className="hidden lg:flex flex-wrap items-center gap-2.5 mb-6 relative z-30">
              {/* Date Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDiningDropdown((p) => (p === 'date' ? null : 'date'))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    dateFilter
                      ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                      : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                  }`}
                >
                  <span>Date{dateFilter ? `: ${DATE_OPTIONS.find((d) => d.value === dateFilter)?.label || dateFilter}` : ''}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDiningDropdown === 'date' && (
                  <div className="absolute left-0 mt-2 w-60 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {DATE_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={dateFilter === opt.value}
                        onClick={() => updateQuery('date', dateFilter === opt.value ? null : opt.value)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Price Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDiningDropdown((p) => (p === 'price' ? null : 'price'))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    priceFilter
                      ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                      : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                  }`}
                >
                  <span>Price{priceFilter ? `: ${PRICE_OPTIONS.find((p) => p.value === priceFilter)?.label || priceFilter}` : ''}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDiningDropdown === 'price' && (
                  <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {PRICE_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={priceFilter === opt.value}
                        onClick={() => updateQuery('price', priceFilter === opt.value ? null : opt.value)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* More Filters Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDiningDropdown((p) => (p === 'more' ? null : 'more'))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    MORE_FILTER_OPTIONS.some((m) => selectedTags.includes(m.value))
                      ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                      : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                  }`}
                >
                  <span>
                    More Filters
                    {MORE_FILTER_OPTIONS.filter((m) => selectedTags.includes(m.value)).length > 0
                      ? ` (${MORE_FILTER_OPTIONS.filter((m) => selectedTags.includes(m.value)).length})`
                      : ''}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDiningDropdown === 'more' && (
                  <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {MORE_FILTER_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={selectedTags.includes(opt.value)}
                        onClick={() => toggleTag(opt.value)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs text-vybhz-purple font-semibold flex items-center gap-1 hover:underline cursor-pointer ml-1"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear All
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate(`/venues?city=${cityParam}`)}
                className="ml-auto px-3.5 py-1.5 rounded-full text-xs font-semibold border border-vybhz-purple text-vybhz-purple hover:bg-vybhz-purple/5 transition cursor-pointer"
              >
                Browse by Venues
              </button>
            </div>

            {/* Cards Grid: 4 columns matching Movies and Events */}
            {loading || (!hasLoaded && !fetchError) ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div
                    key={i}
                    className="rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 animate-pulse space-y-2.5"
                  >
                    <div className="aspect-[4/3] bg-vybhz-mist rounded-xl w-full" />
                    <div className="h-4 bg-vybhz-mist rounded-sm w-4/5" />
                    <div className="h-3 bg-vybhz-mist rounded-sm w-3/5" />
                    <div className="h-8 bg-vybhz-mist rounded-xl w-full" />
                  </div>
                ))}
              </div>
            ) : fetchError ? (
              <div className="bg-white rounded-2xl border border-vybhz-line p-12 text-center">
                <MapPin className="h-10 w-10 mx-auto text-vybhz-slate/40 mb-3" />
                <p className="text-base font-bold text-vybhz-ink">
                  Unable to load dining experiences
                </p>
                <p className="text-xs text-vybhz-slate mt-1">{fetchError}</p>
                <button
                  type="button"
                  onClick={() => setRetryTick((t) => t + 1)}
                  className="mt-4 px-5 py-2 bg-vybhz-purple text-white text-xs font-bold rounded-xl hover:bg-vybhz-pink transition-colors cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="bg-white rounded-2xl border border-vybhz-line p-12 text-center">
                <MapPin className="h-10 w-10 mx-auto text-vybhz-slate/40 mb-3" />
                <p className="text-base font-bold text-vybhz-ink">
                  No {primaryCategoryLabel.toLowerCase()} experiences found in {cityParam}
                </p>
                <p className="text-xs text-vybhz-slate mt-1">
                  Try clearing your filters or exploring another category.
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-4 px-4 py-2 bg-vybhz-purple text-white text-xs font-semibold rounded-xl hover:bg-vybhz-pink transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredEvents.map((ev) => {
                  const minTicketPrice =
                    ev.min_price_paise !== undefined && ev.min_price_paise !== null
                      ? ev.min_price_paise / 100
                      : ev.ticket_categories && ev.ticket_categories.length > 0
                      ? Math.min(...ev.ticket_categories.map((t) => t.price_paise)) / 100
                      : 0;

                  return (
                    <div
                      key={ev.id}
                      onClick={() => navigate(`/events/${ev.id}`)}
                      className="group cursor-pointer flex flex-col rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 shadow-2xs hover:shadow-md transition"
                    >
                      {/* Landscape Card Image */}
                      <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-vybhz-bg">
                        {ev.poster_image_url ? (
                          <img
                            src={ev.poster_image_url}
                            alt={ev.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300 ease-out"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-vybhz-slate/50">
                            <ImageOff className="h-8 w-8" />
                            <span className="text-xs mt-1">No Image</span>
                          </div>
                        )}
                      </div>

                      {/* Card Details directly under the image */}
                      <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                        <h3 className="font-bold text-sm sm:text-base text-vybhz-ink line-clamp-1 group-hover:text-vybhz-purple transition-colors">
                          {ev.title}
                        </h3>

                        <p className="text-[11px] sm:text-xs font-medium text-vybhz-purple mt-0.5">
                          {formatDateBadge(ev.starts_at)}
                        </p>

                        <p className="text-[11px] sm:text-xs text-vybhz-slate line-clamp-1 mt-0.5">
                          {ev.venue_name} • {ev.city}
                        </p>

                        {ev.tags && ev.tags.length > 0 && (
                          <p className="text-[11px] text-vybhz-slate/80 mt-0.5 capitalize line-clamp-1">
                            {ev.tags.slice(0, 2).map((t) => t.replace(/_/g, ' ').toLowerCase()).join(' • ')}
                          </p>
                        )}

                        <p className="text-xs sm:text-sm font-bold text-vybhz-ink mt-1.5">
                          {minTicketPrice > 0 ? `From ₹${minTicketPrice}` : 'Free'}
                        </p>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/events/${ev.id}`);
                          }}
                          className="mt-3 w-full rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs sm:text-sm font-semibold py-2 transition cursor-pointer"
                        >
                          Reserve a Table
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ==================== BOTTOM SEO / INFORMATIONAL TEXT ==================== */}
            <div className="mt-16 pt-8 border-t border-gray-200 text-gray-500 text-xs leading-relaxed space-y-4">
              {/* Breadcrumb */}
              <div className="flex items-center gap-1.5 text-gray-400 text-[11px]">
                <Link to="/" className="hover:underline">Home</Link>
                <span>→</span>
                <span>Activities</span>
                <span>→</span>
                <span>Food and Drinks</span>
                <span>→</span>
                <span className="text-gray-600 font-medium">Fine Dining</span>
              </div>

              <div>
                <h4 className="font-bold text-gray-700 text-sm mb-1.5">
                  Find Places for Fine Dining Near you!
                </h4>
                <p>
                  Once in a while, we all like to splurge and pamper ourselves by treating ourselves or loved ones to places for fine dining near you, whether it is specific places for gourmet dining near you or the trusted Michelin Star restaurants or even romantic restaurants in your city. On this page, you can find various such options for restaurants that cater to your fine dining near you needs.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-gray-700 text-sm mb-1.5">
                  Why Should You Try Fine Dining Near you?
                </h4>
                <p>
                  Whether it's a special occasion like a birthday, anniversary or promotion, or simply because you want to make your loved ones feel special, the option to go gourmet dining near you, whether it is as a Michelin Star restaurant or a romantic restaurant, is always a good idea. When looking for fine dining establishments near you, you will also get the chance to experience unique cuisines and ambiences, especially since a number establishments for fine dining near you are known for their authenticity and overall experience.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-gray-700 text-sm mb-1.5">
                  Where to Find the Best Fine Dining Near you?
                </h4>
                <p>
                  Your city or residence offers a host of opportunities to experience gourmet dining near you, ranging from 3-4 star restaurants to Michelin Star restaurants and even romantic restaurants. Such places can easily be found online by searching for establishments providing fine dining near you, or by looking up fine dining near you. On this page, you can search for dining experiences near you and filter based on your preferences.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-gray-700 text-sm mb-1.5">
                  How to Book Tickets for Fine Dining Near you?
                </h4>
                <p>
                  Finding the best restaurants for fine dining near you is now as easy as 1-2-3. Simply choose from a range of curated dining experiences, book your tickets, proceed to pay, and access your m-ticket via your confirmation page.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Filters Slide-over Sheet */}
      <AnimatePresence>
        {isMobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileFilterOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            {/* Slide-over panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative ml-auto w-full max-w-sm h-full bg-white shadow-2xl flex flex-col z-10"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <span className="text-base font-bold text-gray-900">Filters</span>
                <div className="flex items-center gap-3">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-xs font-semibold text-vybhz-purple hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsMobileFilterOpen(false)}
                    className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Filter Options */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                {/* Categories */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Categories
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_PILLS.map((pill) => (
                      <FilterButton
                        key={pill.value}
                        label={pill.label}
                        isActive={selectedTags.includes(pill.value)}
                        onClick={() => toggleTag(pill.value)}
                      />
                    ))}
                  </div>
                </div>

                {/* Date */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Date
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DATE_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={dateFilter === opt.value}
                        onClick={() => updateQuery('date', dateFilter === opt.value ? null : opt.value)}
                      />
                    ))}
                  </div>
                </div>

                {/* More Filters */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Amenities
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MORE_FILTER_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={selectedTags.includes(opt.value)}
                        onClick={() => toggleTag(opt.value)}
                      />
                    ))}
                  </div>
                </div>

                {/* Price */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Price
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRICE_OPTIONS.map((opt) => (
                      <FilterButton
                        key={opt.value}
                        label={opt.label}
                        isActive={priceFilter === opt.value}
                        onClick={() => updateQuery('price', priceFilter === opt.value ? null : opt.value)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Action */}
              <div className="p-4 border-t border-gray-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="w-full py-3 bg-vybhz-purple hover:bg-vybhz-pink text-white font-bold text-sm rounded-xl transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Show {filteredEvents.length} Experiences</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {!loading && <Footer />}
    </div>
  );
}
