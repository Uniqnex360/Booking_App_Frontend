import { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { format, parseISO, isToday, isTomorrow } from 'date-fns';
import { ChevronDown, ChevronLeft, ChevronRight, ImageOff, X, SlidersHorizontal, RotateCcw, MapPin } from 'lucide-react';

import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getEvents, getActiveEventCategories } from '@/api/event.api';
import { formatISTDate } from '@/utils/dateFormatter';
import type { EventItem, EventCategoryRecord } from '@/types/event.types';
import { WINE_COLOR, WINE_HOVER } from '@/constants/theme';

const DISPLAY_LABELS: Record<string, string> = {
  workshop: 'Workshops',
  concert: 'Music Shows',
  comedy: 'Comedy Shows',
  theatre: 'Performances',
  kids: 'Kids',
  spirituality: 'Spirituality',
  meetups: 'Meetups',
  exhibition: 'Exhibitions',
  other: 'Role Play',
};

const LANGUAGE_OPTIONS = [
  { value: 'english', label: 'English' },
  { value: 'malayalam', label: 'Malayalam' },
  { value: 'hindi', label: 'Hindi' },
  { value: 'tamil', label: 'Tamil' },
  { value: 'telugu', label: 'Telugu' },
  { value: 'kannada', label: 'Kannada' },
  { value: 'multi', label: 'Multi Language' },
];

const MORE_FILTER_OPTIONS: Array<{
  value: string;
  label: string;
  tag?: string;
  flag?: string;
}> = [
  { value: 'is_online', label: 'Online', flag: 'is_online' },
  { value: 'outdoor', label: 'Outdoor', tag: 'outdoor', flag: 'is_outdoor' },
  { value: 'fast_filling', label: 'Fast Filling', tag: 'fast_filling', flag: 'is_fast_filling' },
  { value: 'must_attend', label: 'Must Attend', tag: 'must_attend', flag: 'is_must_attend' },
  { value: 'unmissable', label: 'Unmissable', tag: 'unmissable', flag: 'is_unmissable' },
  { value: 'kids_allowed', label: 'Kids Allowed', tag: 'kids_allowed', flag: 'is_kids_allowed' },
  { value: 'masterclass', label: 'Masterclass', tag: 'masterclass', flag: 'is_masterclass' },
  { value: 'new_year_party', label: 'New Year Party', tag: 'new_year_party', flag: 'is_new_year_party' },
];

const DATE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'weekend', label: 'This Weekend' },
];

const PRICE_OPTIONS = [
  { value: 'free', label: 'Free' },
  { value: '0-500', label: '₹0 - ₹500' },
  { value: '501-2000', label: '₹501 - ₹2000' },
  { value: 'above-2000', label: 'Above ₹2000' },
];

const EVENT_CATEGORY_OPTIONS = [
  { key: 'workshop', label: 'Workshops' },
  { key: 'comedy', label: 'Comedy Shows' },
  { key: 'concert', label: 'Music Shows' },
  { key: 'theatre', label: 'Performances' },
  { key: 'meetups', label: 'Meetups' },
  { key: 'exhibition', label: 'Exhibitions' },
  { key: 'kids', label: 'Kids' },
  { key: 'spirituality', label: 'Spirituality' },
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
  children?: React.ReactNode;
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
              isOpen ? "rotate-0" : "-rotate-90"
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
            <div className="px-4 pb-4 pt-1 flex flex-wrap gap-2 border-t border-gray-50">{children}</div>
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
      className={`px-3 py-1.5 rounded-sm text-xs font-normal transition-colors border cursor-pointer ${
        isActive
          ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-2xs'
          : 'bg-white text-vybhz-purple border-gray-200 hover:border-vybhz-purple/50 hover:bg-vybhz-purple/5'
      }`}
    >
      {label}
    </button>
  );
}

export default function EventsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const activeCategory = searchParams.get('cat') || 'all';
  const activeCity = searchParams.get('city') || 'Kochi';
  const activeDate = searchParams.get('date') || '';
  const activePrice = searchParams.get('price') || '';
  const activeLangs = useMemo(() => searchParams.getAll('lang'), [searchParams]);
  const activeTags = useMemo(() => searchParams.getAll('tag'), [searchParams]);
  const activeFlags = useMemo(() => searchParams.getAll('flag'), [searchParams]);

  const activeMoreFilters = useMemo(() => {
    const selected = new Set<string>();
    activeTags.forEach((t) => selected.add(t));
    activeFlags.forEach((f) => {
      const match = MORE_FILTER_OPTIONS.find((opt) => opt.flag === f);
      selected.add(match ? match.value : f);
    });
    return Array.from(selected);
  }, [activeTags, activeFlags]);

  const toggleMoreFilter = (val: string) => {
    const next = new URLSearchParams(searchParams);
    const opt = MORE_FILTER_OPTIONS.find((o) => o.value === val);
    const currentSet = new Set(activeMoreFilters);
    if (currentSet.has(val)) {
      currentSet.delete(val);
    } else {
      currentSet.add(val);
    }
    next.delete('tag');
    next.delete('flag');
    currentSet.forEach((item) => {
      const itemOpt = MORE_FILTER_OPTIONS.find((o) => o.value === item);
      if (itemOpt?.value === 'is_online' || (!itemOpt?.tag && itemOpt?.flag)) {
        next.append('flag', itemOpt.flag!);
      } else {
        next.append('tag', item);
      }
    });
    if (opt && !currentSet.has(val) && opt.flag) {
      // ensure legacy flag param isn't left behind (already deleted above)
    }
    setSearchParams(next);
  };

  const [openFilters, setOpenFilters] = useState<Record<string, boolean>>({
    categories: true,
    date: false,
    languages: false,
    more: false,
    price: false,
  });
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    if (activeCity) next.set('city', activeCity);
    setSearchParams(next);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (activeCategory && activeCategory !== 'all') count++;
    if (activeDate) count++;
    if (activePrice) count++;
    count += activeLangs.length;
    count += activeMoreFilters.length;
    return count;
  }, [activeCategory, activeDate, activePrice, activeLangs, activeMoreFilters]);

  const [dbCategories, setDbCategories] = useState<EventCategoryRecord[]>([]);
  const [openEventDropdown, setOpenEventDropdown] = useState<'date' | 'lang' | 'price' | 'more' | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const scrollCategories = (dir: -1 | 1) => {
    categoryScrollRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  useEffect(() => {
    getActiveEventCategories()
      .then((cats) => {
        const nonDining = (cats || []).filter(
          (c) => c.slug.toLowerCase() !== "dining" && c.is_active
        );
        if (nonDining.length > 0) {
          setDbCategories(nonDining);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setFetchError(null);
        const res = await getEvents({ limit: 100 });
        if (!cancelled) {
          setEvents(Array.isArray(res) ? res : []);
          setHasLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setFetchError('Unable to load events right now. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryTick]);

  const setFilter = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || next.get(key) === val) {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next);
  };

  const toggleMulti = (key: string, val: string, current: string[]) => {
    const next = new URLSearchParams(searchParams);
    next.delete(key);
    const set = new Set(current);
    if (set.has(val)) {
      set.delete(val);
    } else {
      set.add(val);
    }
    set.forEach((item) => next.append(key, item));
    setSearchParams(next);
  };

  const clearFilterGroup = (keys: string[]) => {
    const next = new URLSearchParams(searchParams);
    keys.forEach((k) => next.delete(k));
    setSearchParams(next);
  };

  const updateCategory = (cat: string) => {
    const next = new URLSearchParams(searchParams);
    if (cat === 'all') {
      next.delete('cat');
    } else {
      next.set('cat', cat);
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  };

  // Only upcoming or live events (excluding dining, which is a separate vertical)
  const upcomingOrLiveEvents = useMemo(() => {
    const now = new Date();
    return events.filter(
      (e) =>
        e.category?.toLowerCase() !== "dining" &&
        (!e.ends_at || new Date(e.ends_at) >= now)
    );
  }, [events]);

  // Full list of categories: all standard event categories plus any custom categories from events
  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    if (dbCategories.length > 0) {
      dbCategories.forEach((c) => map.set(c.slug, c.name));
    } else {
      EVENT_CATEGORY_OPTIONS.forEach((c) => map.set(c.key, c.label));
    }

    // Also include any dynamic categories from events (excluding dining)
    events.forEach((e) => {
      if (
        e.category &&
        e.category.toLowerCase() !== "dining" &&
        !map.has(e.category)
      ) {
        map.set(
          e.category,
          DISPLAY_LABELS[e.category] ||
            e.category.charAt(0).toUpperCase() + e.category.slice(1)
        );
      }
    });

    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [events, dbCategories]);

  // Client-side filtering logic
  const filteredEvents = useMemo(() => {
    return upcomingOrLiveEvents.filter((e) => {
      // Category filter
      const matchesCategory = activeCategory === 'all' || e.category === activeCategory;
      // City filter
      const matchesCity = (() => {
        const c1 = (e.city || '').toLowerCase().trim();
        const c2 = (activeCity || '').toLowerCase().trim();
        if (c1 === c2) return true;
        if ((c1 === 'bangalore' || c1 === 'bengaluru') && (c2 === 'bangalore' || c2 === 'bengaluru')) return true;
        if ((c1 === 'kochi' || c1 === 'cochin' || c1 === 'ernakulam') && (c2 === 'kochi' || c2 === 'cochin' || c2 === 'ernakulam')) return true;
        if ((c1 === 'chennai' || c1 === 'madras') && (c2 === 'chennai' || c2 === 'madras')) return true;
        return false;
      })();

      // Language filter
      const matchesLang =
        activeLangs.length === 0 || (e.language && activeLangs.includes(e.language));

      // Merged Tags & Event Attributes filter: shared option matches tag OR is_ flag
      const matchesMoreFilters =
        activeMoreFilters.length === 0 ||
        activeMoreFilters.every((val) => {
          const opt = MORE_FILTER_OPTIONS.find((o) => o.value === val);
          const hasTag = opt?.tag
            ? Boolean(e.tags && e.tags.includes(opt.tag))
            : Boolean(e.tags && e.tags.includes(val));
          const hasFlag = opt?.flag
            ? (e as unknown as Record<string, unknown>)[opt.flag] === true
            : (e as unknown as Record<string, unknown>)[val] === true;
          return hasTag || hasFlag;
        });

      // Date filter
      let matchesDate = true;
      if (activeDate === 'today') {
        matchesDate = isToday(parseISO(e.starts_at));
      } else if (activeDate === 'tomorrow') {
        matchesDate = isTomorrow(parseISO(e.starts_at));
      }

      // Price filter
      let matchesPrice = true;
      if (activePrice && e.ticket_categories && e.ticket_categories.length > 0) {
        const minPrice = Math.min(...e.ticket_categories.map((t) => t.price_paise / 100));
        if (activePrice === 'free') {
          matchesPrice = minPrice === 0;
        } else if (activePrice === '0-500') {
          matchesPrice = minPrice <= 500;
        } else if (activePrice === '501-2000') {
          matchesPrice = minPrice > 500 && minPrice <= 2000;
        } else if (activePrice === 'above-2000') {
          matchesPrice = minPrice > 2000;
        }
      }

      return (
        matchesCategory &&
        matchesCity &&
        matchesLang &&
        matchesMoreFilters &&
        matchesDate &&
        matchesPrice
      );
    });
  }, [upcomingOrLiveEvents, activeCategory, activeCity, activeLangs, activeMoreFilters, activeDate, activePrice]);

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
      <Header />

      <main className="flex-grow max-w-[1240px] w-full mx-auto px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16">
        {/* ─── Purple Hero Banner ─── */}
        <div className="rounded-2xl bg-gradient-to-r from-[#2D006B] via-vybhz-purple to-vybhz-pink p-5 sm:p-8 text-white shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Discover Events in {activeCity}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 mt-1">
                Concerts, comedy, festivals, workshops and more in your city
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

        {/* ─── Horizontal Category & Filter Bar ─── */}
        <div>
          <section className="min-w-0">
            {/* Horizontal Category & Quick Filter Pills */}
            <div className="mb-3 relative flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() => scrollCategories(-1)}
                className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-vybhz-surface text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div
                ref={categoryScrollRef}
                className="flex-1 flex items-center gap-2 overflow-x-auto py-1 no-scrollbar"
              >
                {/* Category Pills */}
                <button
                  type="button"
                  onClick={() => updateCategory('all')}
                  className={`px-3.5 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                    activeCategory === 'all'
                      ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-sm font-semibold'
                      : 'bg-vybhz-surface text-vybhz-ink border-vybhz-line hover:border-vybhz-purple/50'
                  }`}
                >
                  All Events
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => updateCategory(cat.key)}
                    className={`px-3.5 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                      activeCategory === cat.key
                        ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-sm font-semibold'
                        : 'bg-vybhz-surface text-vybhz-ink border-vybhz-line hover:border-vybhz-purple/50 hover:text-vybhz-purple'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}

                  {/* Quick Date Pills (Mobile) */}
                  <div className="h-4 w-px bg-gray-200 shrink-0 mx-1 md:hidden" />
                  {DATE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFilter('date', opt.value)}
                      className={`md:hidden px-3 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                        activeDate === opt.value
                          ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-2xs font-semibold'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                  {/* Quick Free Pill (Mobile) */}
                  <button
                    type="button"
                    onClick={() => setFilter('price', activePrice === 'free' ? '' : 'free')}
                    className={`md:hidden px-3 py-1.5 text-xs rounded-full whitespace-nowrap font-medium transition cursor-pointer border shrink-0 ${
                      activePrice === 'free'
                        ? 'bg-vybhz-purple text-white border-vybhz-purple shadow-2xs font-semibold'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    Free
                  </button>
                </div>
              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() => scrollCategories(1)}
                className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-vybhz-surface text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              </div>

              {/* Desktop Horizontal Filter Dropdowns */}
              <div className="hidden lg:flex flex-wrap items-center gap-2.5 mb-5 relative z-30">
                {/* Date Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenEventDropdown((p) => (p === 'date' ? null : 'date'))}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                      activeDate
                        ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                        : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                    }`}
                  >
                    <span>Date{activeDate ? `: ${DATE_OPTIONS.find((d) => d.value === activeDate)?.label || activeDate}` : ''}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {openEventDropdown === 'date' && (
                    <div className="absolute left-0 mt-2 w-60 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                      {DATE_OPTIONS.map((opt) => (
                        <FilterButton
                          key={opt.value}
                          label={opt.label}
                          isActive={activeDate === opt.value}
                          onClick={() => setFilter('date', opt.value)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Price Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenEventDropdown((p) => (p === 'price' ? null : 'price'))}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                      activePrice
                        ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                        : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                    }`}
                  >
                    <span>Price{activePrice ? `: ${PRICE_OPTIONS.find((p) => p.value === activePrice)?.label || activePrice}` : ''}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {openEventDropdown === 'price' && (
                    <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                      {PRICE_OPTIONS.map((opt) => (
                        <FilterButton
                          key={opt.value}
                          label={opt.label}
                          isActive={activePrice === opt.value}
                          onClick={() => setFilter('price', opt.value)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Languages Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenEventDropdown((p) => (p === 'lang' ? null : 'lang'))}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                      activeLangs.length > 0
                        ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                        : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                    }`}
                  >
                    <span>Languages{activeLangs.length > 0 ? ` (${activeLangs.length})` : ''}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {openEventDropdown === 'lang' && (
                    <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <FilterButton
                          key={opt.value}
                          label={opt.label}
                          isActive={activeLangs.includes(opt.value)}
                          onClick={() => toggleMulti('lang', opt.value, activeLangs)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* More Filters Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenEventDropdown((p) => (p === 'more' ? null : 'more'))}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                      activeMoreFilters.length > 0
                        ? 'bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold'
                        : 'bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple'
                    }`}
                  >
                    <span>More Filters{activeMoreFilters.length > 0 ? ` (${activeMoreFilters.length})` : ''}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {openEventDropdown === 'more' && (
                    <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3.5 z-40">
                      <div className="flex flex-wrap gap-2">
                        {MORE_FILTER_OPTIONS.map((opt) => (
                          <FilterButton
                            key={opt.value}
                            label={opt.label}
                            isActive={activeMoreFilters.includes(opt.value)}
                            onClick={() => toggleMoreFilter(opt.value)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/venues?city=${activeCity}`)}
                  className="ml-auto px-3.5 py-1.5 rounded-full text-xs font-semibold border border-vybhz-purple text-vybhz-purple hover:bg-vybhz-purple/5 transition cursor-pointer"
                >
                  Browse by Venues
                </button>
              </div>

              {/* Active Filter Chips */}
              {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="text-xs text-gray-500 font-medium">Active:</span>
                  {activeCategory !== 'all' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 font-medium">
                      {DISPLAY_LABELS[activeCategory] || activeCategory}
                      <X className="h-3 w-3 cursor-pointer hover:text-black" onClick={() => updateCategory('all')} />
                    </span>
                  )}
                  {activeDate && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 font-medium">
                      Date: {activeDate === 'today' ? 'Today' : activeDate === 'tomorrow' ? 'Tomorrow' : 'This Weekend'}
                      <X className="h-3 w-3 cursor-pointer hover:text-black" onClick={() => setFilter('date', '')} />
                    </span>
                  )}
                  {activePrice && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 font-medium">
                      Price: {PRICE_OPTIONS.find((p) => p.value === activePrice)?.label || activePrice}
                      <X className="h-3 w-3 cursor-pointer hover:text-black" onClick={() => setFilter('price', '')} />
                    </span>
                  )}
                  {activeLangs.map((lang) => (
                    <span
                      key={lang}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 font-medium capitalize"
                    >
                      {lang}
                      <X
                        className="h-3 w-3 cursor-pointer hover:text-black"
                        onClick={() => toggleMulti('lang', lang, activeLangs)}
                      />
                    </span>
                  ))}
                  {activeMoreFilters.map((val) => {
                    const opt = MORE_FILTER_OPTIONS.find((o) => o.value === val);
                    return (
                      <span
                        key={val}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 font-medium"
                      >
                        {opt?.label || val.replace('is_', '')}
                        <X
                          className="h-3 w-3 cursor-pointer hover:text-black"
                          onClick={() => toggleMoreFilter(val)}
                        />
                      </span>
                    );
                  })}
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs text-vybhz-purple font-bold hover:underline ml-1 cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear All
                  </button>
                </div>
              )}

              {loading || (!hasLoaded && !fetchError) ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 animate-pulse"
                    >
                      <div className="aspect-[4/3] w-full rounded-xl bg-vybhz-mist mb-3" />
                      <div className="space-y-2 px-0.5">
                        <div className="h-4 bg-vybhz-mist rounded w-4/5" />
                        <div className="h-3 bg-vybhz-mist rounded w-2/3" />
                        <div className="h-3 bg-vybhz-mist rounded w-1/2" />
                        <div className="h-8 bg-vybhz-mist rounded-xl w-full mt-2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : fetchError ? (
                <div className="bg-white rounded-2xl border border-vybhz-line p-12 text-center">
                  <MapPin className="h-10 w-10 mx-auto text-vybhz-slate/40 mb-3" />
                  <p className="text-base font-bold text-vybhz-ink mb-1">Unable to load events</p>
                  <p className="text-xs text-vybhz-slate mb-4">{fetchError}</p>
                  <button
                    type="button"
                    onClick={() => setRetryTick((t) => t + 1)}
                    className="bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs font-bold px-5 py-2 rounded-xl transition cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {filteredEvents.map((event) => {
                    const lowestPrice =
                      event.ticket_categories && event.ticket_categories.length > 0
                        ? Math.min(...event.ticket_categories.map((t) => t.price_paise / 100))
                        : null;

                    const now = new Date();
                    const isLive = Boolean(
                      event.starts_at &&
                      event.ends_at &&
                      new Date(event.starts_at) <= now &&
                      new Date(event.ends_at) >= now
                    );

                    return (
                      <div
                        key={event.id}
                        onClick={() => navigate(`/booking/event/${event.id}`)}
                        className="cursor-pointer group flex flex-col rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 shadow-2xs hover:shadow-md transition"
                      >
                        {/* Event Poster Card */}
                        <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-vybhz-bg mb-2.5">
                          {event.poster_image_url ? (
                            <img
                              src={event.poster_image_url}
                              alt={event.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-vybhz-slate p-4 text-center">
                              <ImageOff className="h-8 w-8 mb-2 stroke-[1.5]" />
                              <span className="text-[11px] font-medium tracking-tight leading-tight">
                                No Poster Available
                              </span>
                            </div>
                          )}

                          {isLive && (
                            <div className="absolute top-2 right-2 bg-vybhz-purple text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              LIVE
                            </div>
                          )}
                        </div>

                        {/* Event Details */}
                        <div className="flex flex-col flex-grow px-0.5">
                          <h3 className="text-sm sm:text-base font-bold text-vybhz-ink leading-snug mb-1 line-clamp-1 group-hover:text-vybhz-purple transition-colors">
                            {event.title}
                          </h3>

                          {event.starts_at && (
                            <p className="text-[11px] sm:text-xs font-medium text-vybhz-purple mb-0.5">
                              {formatISTDate(event.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} onwards
                            </p>
                          )}

                          <p className="text-[11px] sm:text-xs text-vybhz-slate leading-snug mb-0.5 line-clamp-1">
                            {event.venue_name}
                          </p>

                          <p className="text-[11px] text-vybhz-slate/80 leading-snug mb-2 capitalize line-clamp-1">
                            {DISPLAY_LABELS[event.category] || event.category}
                            {event.language ? ` • ${event.language}` : ''}
                          </p>

                          {lowestPrice !== null && (
                            <div className="mt-auto text-xs sm:text-sm font-bold text-vybhz-ink">
                              {lowestPrice === 0 ? 'Free' : `From ₹${lowestPrice}`}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/booking/event/${event.id}`);
                            }}
                            className="mt-2.5 w-full rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs sm:text-sm font-semibold py-2 transition cursor-pointer"
                          >
                            Book Tickets
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredEvents.length === 0 && (
                    <div className="col-span-full bg-white rounded-2xl border border-vybhz-line py-16 text-center text-vybhz-slate">
                      <p className="text-base font-bold text-vybhz-ink mb-1">No events found</p>
                      <p className="text-xs">Try selecting different filters or choosing another city.</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
      </main>

      {/* Mobile Filter Bottom Sheet / Modal */}
      <AnimatePresence>
        {isMobileFilterOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center md:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileFilterOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            {/* Bottom Sheet Modal */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative w-full max-h-[85vh] bg-white rounded-t-2xl shadow-2xl flex flex-col z-10 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 shrink-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-vybhz-purple" />
                  <h3 className="font-bold text-base text-gray-900">Filters</h3>
                  {activeFilterCount > 0 && (
                    <span className="bg-vybhz-purple text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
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
                    {activeCategory !== 'all' && (
                      <button
                        type="button"
                        onClick={() => updateCategory('all')}
                        className="text-[11px] text-vybhz-purple font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => updateCategory('all')}
                      className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                        activeCategory === 'all'
                          ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      All Events
                    </button>
                    {availableCategories.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => updateCategory(cat.key)}
                        className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                          activeCategory === cat.key
                            ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Date
                    </span>
                    {activeDate && (
                      <button
                        type="button"
                        onClick={() => setFilter('date', '')}
                        className="text-[11px] text-vybhz-purple font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DATE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFilter('date', opt.value)}
                        className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                          activeDate === opt.value
                            ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Price */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Price
                    </span>
                    {activePrice && (
                      <button
                        type="button"
                        onClick={() => setFilter('price', '')}
                        className="text-[11px] text-vybhz-purple font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRICE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFilter('price', opt.value)}
                        className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                          activePrice === opt.value
                            ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Languages */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Languages
                    </span>
                    {activeLangs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => clearFilterGroup(['lang'])}
                        className="text-[11px] text-vybhz-purple font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleMulti('lang', opt.value, activeLangs)}
                        className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                          activeLangs.includes(opt.value)
                            ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* More Filters */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      More Filters
                    </span>
                    {activeMoreFilters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => clearFilterGroup(['tag', 'flag'])}
                        className="text-[11px] text-vybhz-purple font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MORE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleMoreFilter(opt.value)}
                        className={`px-3 py-1.5 text-xs rounded-full font-medium transition cursor-pointer ${
                          activeMoreFilters.includes(opt.value)
                            ? 'bg-vybhz-purple text-white shadow-xs font-semibold'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Venues quick link */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileFilterOpen(false);
                      navigate(`/venues?city=${activeCity}`);
                    }}
                    className="w-full py-2.5 border border-vybhz-purple text-vybhz-purple rounded-xl text-xs font-bold hover:bg-vybhz-purple/5 transition cursor-pointer"
                  >
                    Browse by Venues in {activeCity}
                  </button>
                </div>
              </div>

              {/* Bottom Sticky Action Bar */}
              <div className="p-4 border-t border-gray-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="w-full py-3 bg-vybhz-purple hover:bg-vybhz-pink text-white font-bold text-sm rounded-xl transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Show {filteredEvents.length} Events</span>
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