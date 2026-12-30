import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Loader } from "@/components/common/Loader";
import { api, unwrap } from "@/api/client";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { detectCity, SUPPORTED_CITIES } from "@/utils/geolocation";
import { withCity } from "@/lib/cityLink";

interface MovieItem {
  id: string;
  title: string;
  original_title?: string | null;
  language: string;
  duration_min: number;
  certificate: string;
  poster_url: string | null;
  genre?: string;
  release_date?: string | null;
  rating?: number;
  external_rating?: number;
  votes_count?: number;
  is_trending?: boolean;
  booking_velocity_score?: number;
}

const splitLangs = (s?: string) =>
  (s || "")
    .split(/[,/&]/)
    .map((l) => l.trim())
    .filter(Boolean);

const isReRelease = (movie: MovieItem): boolean => {
  const lowerTitle = movie.title.toLowerCase();
  if (lowerTitle.includes("re-release") || lowerTitle.includes("rerelease")) {
    return true;
  }
  if (movie.release_date) {
    const releaseYear = new Date(movie.release_date).getFullYear();
    const currentYear = new Date().getFullYear();
    if (currentYear - releaseYear >= 1) return true;
  }
  return false;
};

export default function MoviesPage() {
  const navigate = useNavigate();
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [dbFacets, setDbFacets] = useState<{
    languages: { name: string; count: number }[];
    genres: { name: string; count: number }[];
    certificates: { name: string; count: number }[];
    release_types: { all: number; new: number; re_release: number };
  } | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const city = searchParams.get("city") || "Kochi";

  // Filter states
  const [selectedTag, setSelectedTag] = useState<"all" | "new" | "re-release">("all");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedCertificates, setSelectedCertificates] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"popularity" | "rating" | "latest">("popularity");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }, [selectedTag]);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"lang" | "genre" | "cert" | null>(null);

  // Accordion collapse state
  const [openSections, setOpenSections] = useState({
    tags: true,
    languages: true,
    genres: true,
    certificates: true,
  });

  const toggleSection = (section: "tags" | "languages" | "genres" | "certificates") => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const setCity = (next: string) => {
    const p = new URLSearchParams(searchParams);
    p.set("city", next);
    setSearchParams(p);
  };

  useEffect(() => {
    if (searchParams.get("city")) return;
    detectCity().then((c) => {
      if (c) setCity(c);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchMoviesAndFilters = async () => {
      try {
        setLoading(true);
        setFetchError(null);
        // Fetch movies and dynamic database facets in parallel
        const [moviesData, filtersRes] = await Promise.allSettled([
          unwrap<MovieItem[]>(api.get(`/movies`, { params: { city, limit: 100, sort_by: sortBy } })),
          api.get(`/movies/filters`, { params: { city } }),
        ]);

        if (cancelled) return;

        if (moviesData.status === "fulfilled") {
          setMovies(Array.isArray(moviesData.value) ? moviesData.value : []);
          setHasLoaded(true);
        } else {
          console.error("Failed to load movies", moviesData.reason);
          setFetchError("Unable to load movies right now. Please try again.");
        }

        if (filtersRes.status === "fulfilled" && filtersRes.value.data) {
          const payload = filtersRes.value.data?.data || filtersRes.value.data;
          if (payload?.languages || payload?.genres) {
            setDbFacets(payload);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load movies or DB filters", err);
          setFetchError("Unable to load movies right now. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetchMoviesAndFilters();
    return () => {
      cancelled = true;
    };
  }, [city, sortBy, retryTick]);

  // Normalized filter states for robust case-insensitive comparisons
  const normalizedSelectedLangs = useMemo(
    () => selectedLanguages.map((l) => l.trim().toLowerCase()).filter(Boolean),
    [selectedLanguages]
  );
  const normalizedSelectedGenres = useMemo(
    () => selectedGenres.map((g) => g.trim().toLowerCase()).filter(Boolean),
    [selectedGenres]
  );
  const normalizedSelectedCerts = useMemo(
    () => selectedCertificates.map((c) => c.trim().toUpperCase()).filter(Boolean),
    [selectedCertificates]
  );

  // Matcher helpers for each filter dimension
  const matchesTag = useCallback(
    (m: MovieItem) => {
      if (selectedTag === "all") return true;
      if (selectedTag === "new") return !isReRelease(m);
      if (selectedTag === "re-release") return isReRelease(m);
      return true;
    },
    [selectedTag]
  );

  const matchesLanguage = useCallback(
    (m: MovieItem) => {
      if (normalizedSelectedLangs.length === 0) return true;
      const langs = splitLangs(m.language).map((l) => l.toLowerCase());
      return normalizedSelectedLangs.some((sel) => langs.includes(sel));
    },
    [normalizedSelectedLangs]
  );

  const matchesGenre = useCallback(
    (m: MovieItem) => {
      if (normalizedSelectedGenres.length === 0) return true;
      if (!m.genre) return false;
      const movieGenres = m.genre.split(/[,/&]/).map((g) => g.trim().toLowerCase());
      return normalizedSelectedGenres.some((g) => movieGenres.includes(g));
    },
    [normalizedSelectedGenres]
  );

  const matchesCertificate = useCallback(
    (m: MovieItem) => {
      if (normalizedSelectedCerts.length === 0) return true;
      const movieCert = m.certificate?.trim().toUpperCase();
      return Boolean(movieCert && normalizedSelectedCerts.includes(movieCert));
    },
    [normalizedSelectedCerts]
  );

  // Dynamic Languages: candidate movies match Tag, Genre, Certificate
  const dynamicLanguages = useMemo(() => {
    const counts = new Map<string, number>();
    movies.forEach((m) => {
      if (matchesTag(m) && matchesGenre(m) && matchesCertificate(m)) {
        splitLangs(m.language).forEach((l) => {
          const clean = l.trim();
          if (clean) {
            // Find or insert title-cased key
            const formatted = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
            counts.set(formatted, (counts.get(formatted) || 0) + 1);
          }
        });
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([lang, count]) => ({ lang, count }));
  }, [movies, matchesTag, matchesGenre, matchesCertificate]);

  // Dynamic Genres: candidate movies match Tag, Language, Certificate
  // When 'Tamil' is selected, genres narrow strictly to only the Tamil movies!
  const dynamicGenres = useMemo(() => {
    const counts = new Map<string, number>();
    movies.forEach((m) => {
      if (matchesTag(m) && matchesLanguage(m) && matchesCertificate(m)) {
        if (m.genre) {
          m.genre.split(/[,/&]/).forEach((g) => {
            const clean = g.trim();
            if (clean) {
              const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
              let canonicalKey = formatted;
              for (const existing of counts.keys()) {
                if (existing.toLowerCase() === clean.toLowerCase()) {
                  canonicalKey = existing;
                  break;
                }
              }
              counts.set(canonicalKey, (counts.get(canonicalKey) || 0) + 1);
            }
          });
        }
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([genre, count]) => ({ genre, count }));
  }, [movies, matchesTag, matchesLanguage, matchesCertificate]);

  // Dynamic Certificates: candidate movies match Tag, Language, Genre
  const dynamicCertificates = useMemo(() => {
    const counts = new Map<string, number>();
    movies.forEach((m) => {
      if (matchesTag(m) && matchesLanguage(m) && matchesGenre(m)) {
        if (m.certificate) {
          const c = m.certificate.trim().toUpperCase();
          counts.set(c, (counts.get(c) || 0) + 1);
        }
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cert, count]) => ({ cert, count }));
  }, [movies, matchesTag, matchesLanguage, matchesGenre]);

  // Dynamic Release Counts: candidate movies match Language, Genre, Certificate
  const releaseCounts = useMemo(() => {
    let totalCount = 0;
    let newCount = 0;
    let reReleaseCount = 0;
    movies.forEach((m) => {
      if (matchesLanguage(m) && matchesGenre(m) && matchesCertificate(m)) {
        totalCount++;
        if (isReRelease(m)) reReleaseCount++;
        else newCount++;
      }
    });
    return { all: totalCount, new: newCount, reRelease: reReleaseCount };
  }, [movies, matchesLanguage, matchesGenre, matchesCertificate]);

  // Auto-prune active genre filters that are no longer valid for the selected language
  useEffect(() => {
    if (selectedGenres.length > 0 && dynamicGenres.length > 0) {
      const validGenreNames = new Set(dynamicGenres.map((dg) => dg.genre.toLowerCase()));
      const validSelected = selectedGenres.filter((sg) => validGenreNames.has(sg.toLowerCase()));
      if (validSelected.length !== selectedGenres.length) {
        setSelectedGenres(validSelected);
      }
    }
  }, [dynamicGenres, selectedGenres]);

  // Auto-prune active certificate filters that are no longer valid
  useEffect(() => {
    if (selectedCertificates.length > 0 && dynamicCertificates.length > 0) {
      const validCertNames = new Set(dynamicCertificates.map((dc) => dc.cert));
      const validSelected = selectedCertificates.filter((sc) => validCertNames.has(sc));
      if (validSelected.length !== selectedCertificates.length) {
        setSelectedCertificates(validSelected);
      }
    }
  }, [dynamicCertificates, selectedCertificates]);

  // Filter logic (applies all dimensions to the final grid)
  const filteredMovies = useMemo(() => {
    return movies.filter((m) =>
      matchesTag(m) &&
      matchesLanguage(m) &&
      matchesGenre(m) &&
      matchesCertificate(m)
    );
  }, [movies, matchesTag, matchesLanguage, matchesGenre, matchesCertificate]);

  const toggleLanguageFilter = (lang: string) => {
    const clean = lang.trim();
    setSelectedLanguages((prev) =>
      prev.some((l) => l.toLowerCase() === clean.toLowerCase())
        ? prev.filter((l) => l.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean]
    );
  };

  const toggleGenreFilter = (genre: string) => {
    const clean = genre.trim();
    setSelectedGenres((prev) =>
      prev.some((g) => g.toLowerCase() === clean.toLowerCase())
        ? prev.filter((g) => g.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean]
    );
  };

  const toggleCertificateFilter = (cert: string) => {
    setSelectedCertificates((prev) =>
      prev.includes(cert) ? prev.filter((c) => c !== cert) : [...prev, cert],
    );
  };

  const clearAllFilters = () => {
    setSelectedTag("all");
    setSelectedLanguages([]);
    setSelectedGenres([]);
    setSelectedCertificates([]);
    setSortBy("popularity");
  };

  const hasActiveFilters =
    selectedTag !== "all" ||
    selectedLanguages.length > 0 ||
    selectedGenres.length > 0 ||
    selectedCertificates.length > 0 ||
    sortBy !== "popularity";

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
      <Header />

      <main className="flex-grow max-w-[1240px] w-full mx-auto px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16">
        {/* ─── Purple Hero Banner ─── */}
        <div className="rounded-2xl bg-gradient-to-r from-[#2D006B] via-vybhz-purple to-vybhz-pink p-5 sm:p-8 text-white shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Movies in {city}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 mt-1">
                Latest releases, blockbusters and running movies in your cinemas
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Mobile Filter Toggle */}
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-1.5 bg-white text-vybhz-ink px-3 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-vybhz-purple" />
                Filters
                {hasActiveFilters && (
                  <span className="w-2 h-2 rounded-full bg-vybhz-pink" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ─── Horizontal Filter Pills & Dropdowns ─── */}
        <div className="mb-6">
          {/* Release Type Pills Row */}
          <div className="mb-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedTag("all")}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTag === "all"
                    ? "bg-vybhz-purple border-vybhz-purple text-white shadow-xs"
                    : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple"
                }`}
              >
                All Movies <span className="opacity-75 text-[11px]">({releaseCounts.all})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTag(selectedTag === "new" ? "all" : "new")}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTag === "new"
                    ? "bg-vybhz-purple border-vybhz-purple text-white shadow-xs"
                    : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple"
                }`}
              >
                New Releases <span className="opacity-75 text-[11px]">({releaseCounts.new})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTag(selectedTag === "re-release" ? "all" : "re-release")}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTag === "re-release"
                    ? "bg-vybhz-purple border-vybhz-purple text-white shadow-xs"
                    : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple"
                }`}
              >
                Re-Release <span className="opacity-75 text-[11px]">({releaseCounts.reRelease})</span>
              </button>
            </div>
          </div>

          {/* Desktop Horizontal Filter Dropdowns (outside overflow-x-auto so popovers never clip) */}
          <div className="hidden lg:flex flex-wrap items-center gap-2.5 relative z-30">
            {dynamicLanguages.length > 0 && (
              <div className="relative hidden lg:block shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((p) => (p === "lang" ? null : "lang"))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition cursor-pointer ${
                    selectedLanguages.length > 0
                      ? "bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold"
                      : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                  }`}
                >
                  <span>All Languages</span>
                  {selectedLanguages.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-vybhz-purple text-white text-[10px] font-bold">
                      {selectedLanguages.length}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === "lang" && (
                  <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {dynamicLanguages.map(({ lang, count }) => {
                      const isSelected = normalizedSelectedLangs.includes(lang.trim().toLowerCase());
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleLanguageFilter(lang)}
                          className={`text-xs px-2.5 py-1.5 rounded-full border transition flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                          }`}
                        >
                          <span>{lang}</span>
                          <span className="text-[10px] opacity-75">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {dynamicGenres.length > 0 && (
              <div className="relative hidden lg:block shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((p) => (p === "genre" ? null : "genre"))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition cursor-pointer ${
                    selectedGenres.length > 0
                      ? "bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold"
                      : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                  }`}
                >
                  <span>All Genres</span>
                  {selectedGenres.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-vybhz-purple text-white text-[10px] font-bold">
                      {selectedGenres.length}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === "genre" && (
                  <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {dynamicGenres.map(({ genre, count }) => {
                      const isSelected = normalizedSelectedGenres.includes(genre.trim().toLowerCase());
                      return (
                        <button
                          key={genre}
                          type="button"
                          onClick={() => toggleGenreFilter(genre)}
                          className={`text-xs px-2.5 py-1.5 rounded-full border transition flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                          }`}
                        >
                          <span>{genre}</span>
                          <span className="text-[10px] opacity-75">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {dynamicCertificates.length > 0 && (
              <div className="relative hidden lg:block shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((p) => (p === "cert" ? null : "cert"))}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition cursor-pointer ${
                    selectedCertificates.length > 0
                      ? "bg-vybhz-purple/10 border-vybhz-purple text-vybhz-purple font-semibold"
                      : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                  }`}
                >
                  <span>Certification</span>
                  {selectedCertificates.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-vybhz-purple text-white text-[10px] font-bold">
                      {selectedCertificates.length}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === "cert" && (
                  <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-vybhz-surface border border-vybhz-line shadow-xl p-3 z-40 flex flex-wrap gap-2">
                    {dynamicCertificates.map(({ cert, count }) => {
                      const isSelected = selectedCertificates.includes(cert);
                      return (
                        <button
                          key={cert}
                          type="button"
                          onClick={() => toggleCertificateFilter(cert)}
                          className={`text-xs px-2.5 py-1.5 rounded-full border transition flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-vybhz-surface border-vybhz-line text-vybhz-ink hover:border-vybhz-purple"
                          }`}
                        >
                          <span>{cert}</span>
                          <span className="text-[10px] opacity-75">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs text-vybhz-purple font-semibold flex items-center gap-1 hover:underline shrink-0 ml-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* ─── Movie Grid Section ─── */}
        <div>
          <div>
            {/* Movies List */}
            {loading || (!hasLoaded && !fetchError) ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 animate-pulse"
                  >
                    <div className="aspect-[2/3] w-full rounded-xl bg-vybhz-mist" />
                    <div className="pt-2.5 px-1 space-y-2">
                      <div className="h-4 bg-vybhz-mist rounded w-3/4" />
                      <div className="h-3 bg-vybhz-mist rounded w-1/2" />
                      <div className="h-8 bg-vybhz-mist rounded-xl w-full mt-2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : fetchError ? (
              <div className="bg-white rounded-2xl border border-vybhz-line p-12 text-center">
                <MapPin className="h-10 w-10 mx-auto text-vybhz-slate/40 mb-3" />
                <h3 className="text-base font-bold text-vybhz-ink">
                  Unable to load movies
                </h3>
                <p className="text-xs text-vybhz-slate mt-1 max-w-sm mx-auto">
                  {fetchError}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryTick((t) => t + 1)}
                  className="mt-4 bg-vybhz-purple text-white text-xs font-bold px-5 py-2 rounded-xl hover:bg-vybhz-pink transition cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : filteredMovies.length === 0 ? (
              <div className="bg-white rounded-2xl border border-vybhz-line p-12 text-center">
                <MapPin className="h-10 w-10 mx-auto text-vybhz-slate/40 mb-3" />
                <h3 className="text-base font-bold text-vybhz-ink">
                  No Movies Found
                </h3>
                <p className="text-xs text-vybhz-slate mt-1 max-w-sm mx-auto">
                  We couldn't find any movies matching your active search or
                  filter criteria in {city}.
                </p>
                {hasActiveFilters && (
                  <button
                    onClick={clearAllFilters}
                    className="mt-4 bg-vybhz-purple text-white text-xs font-bold px-4 py-2 rounded-xl hover:bg-vybhz-pink transition cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredMovies.map((movie) => {
                  const ratingValue = movie.rating ?? movie.external_rating;
                  return (
                    <div
                      key={movie.id}
                      onClick={() =>
                        navigate(withCity(`/movies/${movie.id}`, city))
                      }
                      className="group cursor-pointer flex flex-col rounded-2xl bg-white border border-vybhz-line p-2.5 sm:p-3 shadow-2xs hover:shadow-md transition"
                    >
                      {/* Poster Card */}
                      <div className="aspect-[2/3] w-full bg-vybhz-bg rounded-xl overflow-hidden relative">
                        {movie.poster_url ? (
                          <img
                            src={movie.poster_url}
                            alt={movie.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300 ease-out"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-vybhz-slate text-xs">
                            No Poster
                          </div>
                        )}
                      </div>

                      {/* Movie Info */}
                      <div className="pt-2.5 px-0.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="font-bold text-sm sm:text-base text-vybhz-ink line-clamp-1 group-hover:text-vybhz-purple transition leading-snug">
                            {movie.title}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-vybhz-slate mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{movie.language}</span>
                            {movie.certificate && (
                              <>
                                <span>•</span>
                                {movie.certificate.toUpperCase() === "A" ? (
                                  <span className="bg-red-50 text-red-600 border border-red-200 text-[10px] font-bold px-1.5 py-0.2 rounded">
                                    A (18+)
                                  </span>
                                ) : (
                                  <span>{movie.certificate}</span>
                                )}
                              </>
                            )}
                          </p>
                          {ratingValue != null && (
                            <div className="flex items-center gap-1 mt-1 text-xs font-bold text-vybhz-ink">
                              <Star className="h-3.5 w-3.5 text-vybhz-yellow fill-vybhz-yellow" />
                              <span>{ratingValue}</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(withCity(`/movies/${movie.id}`, city));
                          }}
                          className="mt-3 w-full rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs sm:text-sm font-semibold py-2 transition cursor-pointer"
                        >
                          Book Tickets
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ─── Mobile Filters Drawer Modal ─── */}
      {isMobileFilterOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center"
          onClick={() => setIsMobileFilterOpen(false)}
        >
          <div
            className="bg-white w-full rounded-t-2xl max-h-[85vh] overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h3 className="font-bold text-base text-gray-900">Filters</h3>
              <button
                onClick={() => setIsMobileFilterOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-5">
              {/* Sort By */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                  Sort By
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSortBy("popularity")}
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      sortBy === "popularity"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>🔥 Popular in {city}</span>
                  </button>
                  <button
                    onClick={() => setSortBy("rating")}
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      sortBy === "rating"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>⭐ Top Rated</span>
                  </button>
                  <button
                    onClick={() => setSortBy("latest")}
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      sortBy === "latest"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>🕒 Release Date</span>
                  </button>
                </div>
              </div>

              {/* Release Type (New Releases, Re-Release) */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                  Release Type
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedTag("all")}
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      selectedTag === "all"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>All Movies</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${selectedTag === "all" ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                      {releaseCounts.all}
                    </span>
                  </button>
                  <button
                    onClick={() => setSelectedTag(selectedTag === "new" ? "all" : "new")}
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      selectedTag === "new"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>✨ New Releases</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${selectedTag === "new" ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                      {releaseCounts.new}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      setSelectedTag(selectedTag === "re-release" ? "all" : "re-release")
                    }
                    className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                      selectedTag === "re-release"
                        ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  >
                    <span>🔁 Re-Release</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${selectedTag === "re-release" ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                      {releaseCounts.reRelease}
                    </span>
                  </button>
                </div>
              </div>

              {/* Dynamic Languages */}
              {dynamicLanguages.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                    Languages
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {dynamicLanguages.map(({ lang, count }) => {
                      const isSelected = normalizedSelectedLangs.includes(lang.trim().toLowerCase());
                      return (
                        <button
                          key={lang}
                          onClick={() => toggleLanguageFilter(lang)}
                          className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-white border-gray-200 text-gray-700"
                          }`}
                        >
                          <span>{lang}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dynamic Genres */}
              {dynamicGenres.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                    Genres
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {dynamicGenres.map(({ genre, count }) => {
                      const isSelected = normalizedSelectedGenres.includes(genre.trim().toLowerCase());
                      return (
                        <button
                          key={genre}
                          onClick={() => toggleGenreFilter(genre)}
                          className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-white border-gray-200 text-gray-700"
                          }`}
                        >
                          <span>{genre}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dynamic Certification */}
              {dynamicCertificates.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                    Certification
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {dynamicCertificates.map(({ cert, count }) => {
                      const isSelected = selectedCertificates.includes(cert);
                      return (
                        <button
                          key={cert}
                          onClick={() => toggleCertificateFilter(cert)}
                          className={`text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-vybhz-purple border-vybhz-purple text-white font-medium"
                              : "bg-white border-gray-200 text-gray-700"
                          }`}
                        >
                          <span>{cert}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-gray-100 flex gap-3">
              <button
                onClick={clearAllFilters}
                className="flex-1 py-3 text-xs font-bold text-gray-700 border border-gray-300 rounded-lg"
              >
                Clear Filters
              </button>
              <button
                onClick={() => setIsMobileFilterOpen(false)}
                className="flex-1 py-3 text-xs font-bold text-white bg-vybhz-purple rounded-lg shadow-sm"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && <Footer />}
    </div>
  );
}
