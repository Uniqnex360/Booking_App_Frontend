import { useEffect, useState, useMemo, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import {
  Play,
  Share2,
  Star,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
  ThumbsUp,
  ThumbsDown,
  PartyPopperIcon,
  Heart,
} from "lucide-react";
import { withCity } from "@/lib/cityLink";
import { toast } from "sonner";
import { getMovieById, getMovieReviews } from "@/api/movie.api";
import {
  getWishlistApi,
  addToWishlistApi,
  removeFromWishlistApi,
} from "@/api/wishlist.api";
import { api, unwrap } from "@/api/client";
import RatingModal from "./RatingModal";
import { AgeRestrictionModal } from "@/components/common/AgeRestrictionModal";
import { MovieDetail, CastCrewMember, MovieReview } from "@/types/movie.types";
import {
  formatDuration,
  formatReleaseDate,
  getEmbedTrailerUrl,
} from "@/utils/moviesHelper";
import { useAuth } from "@/hooks/useAuth";
import { LoadingPage } from "./LoadingPage";
import { MovieShowtimesPanel } from "@/components/movie/MovieShowtimesPanel";

function CastCrewCard({ member }: { member: CastCrewMember }) {
  const optimizedPhotoUrl = member.photo_url
    ? member.photo_url.replace(/\/t\/p\/(w500|w300|original)\//, "/t/p/w185/")
    : undefined;

  return (
    <div className="flex flex-col items-center text-center shrink-0 w-[88px] sm:w-[112px]">
      <div className="w-[72px] h-[72px] sm:w-[96px] sm:h-[96px] rounded-full overflow-hidden bg-vybhz-bg border-2 border-vybhz-line mb-2 shrink-0 shadow-2xs">
        {optimizedPhotoUrl ? (
          <img
            src={optimizedPhotoUrl}
            alt={member.name}
            loading="lazy"
            className="w-full h-full object-cover object-center hover:scale-105 transition-transform duration-200"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=f3f4f6&color=6b7280&size=96`;
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-vybhz-mist text-vybhz-purple font-bold text-lg sm:text-xl">
            {member.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <p className="text-xs sm:text-sm font-semibold text-vybhz-ink leading-tight line-clamp-2">
        {member.name}
      </p>
      <p className="text-[11px] sm:text-xs text-vybhz-slate mt-0.5 leading-tight line-clamp-1">
        {member.role}
      </p>
    </div>
  );
}

export default function MovieDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const city = searchParams.get("city") || "Kochi";

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const { user, openAuthModal } = useAuth();
  const [inWishlist, setInWishlist] = useState(false);
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const [pendingWishlist, setPendingWishlist] = useState(false);
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState(false);

  // Modal States
  const [showLangFormatModal, setShowLangFormatModal] = useState(false);
  const [showTrailerModal, setShowTrailerModal] = useState(false);
  const [showAgeWarningModal, setShowAgeWarningModal] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  const [selectedLang, setSelectedLang] = useState<string>("");
  const [selectedFormat, setSelectedFormat] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [reviews, setReviews] = useState<MovieReview[]>([]);
  const [similarMovies, setSimilarMovies] = useState<any[]>([]);
  const similarMoviesRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const showtimesSectionRef = useRef<HTMLDivElement>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [activeTab, setActiveTab] = useState<"showtimes" | "about" | "cast" | "reviews">("showtimes");
  const scrollSimilarMovies = (direction: "left" | "right") => {
    if (similarMoviesRef.current) {
      const scrollAmount = similarMoviesRef.current.clientWidth * 0.75;
      similarMoviesRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  // User review reactions: { [reviewId]: 'like' | 'dislike' | null }
  const [reviewReactions, setReviewReactions] = useState<
    Record<string, "like" | "dislike" | null>
  >(() => {
    try {
      const saved = localStorage.getItem("vybhz_review_reactions");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleReviewReaction = (reviewId: string, type: "like" | "dislike") => {
    setReviewReactions((prev) => {
      const current = prev[reviewId];
      const nextType = current === type ? null : type;
      const updated = { ...prev, [reviewId]: nextType };
      try {
        localStorage.setItem("vybhz_review_reactions", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const location = useLocation();

  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);

  const fetchMovie = async () => {
    if (!id) return;
    try {
      const data = await getMovieById(id);
      setMovie(data);
    } catch (err) {
      console.error("Failed to load movie", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setLoading(true);
    fetchMovie();
    if (id) {
      getMovieReviews(id)
        .then((res) => setReviews(Array.isArray(res) ? res : []))
        .catch(() => setReviews([]));

      unwrap<any[]>(api.get("/movies", { params: { city } }))
        .then((movies) => {
          const list = Array.isArray(movies) ? movies : [];
          setSimilarMovies(list.filter((m: any) => m.id !== id));
        })
        .catch(() => setSimilarMovies([]));
    }
  }, [id, city]);

  const topHashtags = useMemo(() => {
    const counts: Record<string, number> = {};
    reviews.forEach((review) => {
      review.hashtags?.forEach((tag) => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) return sorted;
    return [
      ["SuperDirection", 491],
      ["GreatActing", 487],
      ["Wellmade", 484],
      ["AwesomeStory", 460],
      ["Blockbuster", 450],
    ] as [string, number][];
  }, [reviews]);

  const handleRateNow = () => {
    if (!user) {
      navigate("/login", {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    setIsRatingModalOpen(true);
  };

  const goToReviews = () => {
    navigate(`/movies/${id}/reviews${location.search}`);
  };

  const langFormatMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};

    const addLangFormat = (l: string, f: string) => {
      const cleanLang = l.trim();
      const cleanFmt = f.trim() || "2D";
      if (!cleanLang) return;
      const formattedLang =
        cleanLang.charAt(0).toUpperCase() + cleanLang.slice(1).toLowerCase();
      if (!map[formattedLang]) map[formattedLang] = new Set();
      map[formattedLang].add(cleanFmt.toUpperCase());
    };

    if (movie?.venues && movie.venues.some((v) => v.showtimes && v.showtimes.length > 0)) {
      movie.venues.forEach((v) => {
        v.showtimes?.forEach((s: any) => {
          if (s.language) {
            const langs = s.language
              .split(/[,/&|]+/)
              .map((str: string) => str.trim())
              .filter(Boolean);
            langs.forEach((l: string) => addLangFormat(l, s.format || "2D"));
          }
        });
      });
    } else if (movie?.language) {
      const declaredLangs = movie.language
        .split(/[,/&|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      declaredLangs.forEach((dl) => {
        addLangFormat(dl, "2D");
      });
    }

    if (Object.keys(map).length === 0 && movie) {
      const defaultLang = movie.language || "English";
      const parts = defaultLang
        .split(/[,/&|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        parts.forEach((p) => {
          addLangFormat(p, "2D");
          addLangFormat(p, "IMAX 2D");
        });
      } else {
        addLangFormat("English", "2D");
        addLangFormat("English", "IMAX 2D");
      }
    }

    return Object.fromEntries(
      Object.entries(map).map(([lang, formats]) => [lang, Array.from(formats)]),
    );
  }, [movie]);

  const distinctFormats = useMemo(() => {
    const formats = new Set<string>();
    Object.values(langFormatMap).forEach((fList) => {
      fList.forEach((fmt) => formats.add(fmt));
    });
    return Array.from(formats);
  }, [langFormatMap]);
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-100px 0px 0px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [movie]);

  useEffect(() => {
    let cancelled = false;
    if (!user || !movie?.id) {
      setInWishlist(false);
      return;
    }
    getWishlistApi()
      .then((items) => {
        if (!cancelled) {
          setInWishlist(items.some((i) => i.id === movie.id && i.type === "MOVIE"));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id, movie?.id]);

  useEffect(() => {
    if (user && pendingWishlist && movie?.id) {
      setPendingWishlist(false);
      setWishlistSaving(true);
      addToWishlistApi("MOVIE", movie.id)
        .then(() => {
          setInWishlist(true);
          toast.success(`"${movie.title}" added to your Wishlist`);
        })
        .catch(() => {
          toast.error("Failed to save to wishlist");
        })
        .finally(() => setWishlistSaving(false));
    }
  }, [user, pendingWishlist, movie?.id, movie?.title]);

  if (loading) {
    return <LoadingPage showFooter={false} />;
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header />
        <div className="flex-grow flex justify-center items-center py-20 text-gray-500">
          Movie not found.
        </div>
        <Footer />
      </div>
    );
  }

  const genres = movie.genre.split(",").map((g) => g.trim());
  const embedTrailerUrl = getEmbedTrailerUrl(movie.trailer_url);

  const handleBookTicketsClick = () => {
    if (movie?.certificate?.toUpperCase() === "A" && !ageConfirmed) {
      setShowAgeWarningModal(true);
      return;
    }
    proceedWithBooking();
  };

  const handleToggleWishlist = async () => {
    if (!movie) return;
    if (!user) {
      setPendingWishlist(true);
      openAuthModal("get-started");
      return;
    }
    if (wishlistSaving) return;
    setWishlistSaving(true);
    try {
      if (inWishlist) {
        await removeFromWishlistApi("MOVIE", movie.id);
        setInWishlist(false);
        toast.info(`"${movie.title}" removed from your Wishlist`);
      } else {
        await addToWishlistApi("MOVIE", movie.id);
        setInWishlist(true);
        toast.success(`"${movie.title}" added to your Wishlist`);
      }
    } catch {
      toast.error("Failed to update wishlist");
    } finally {
      setWishlistSaving(false);
    }
  };

  const proceedWithBooking = () => {
    if (!movie) return;
    setActiveTab("showtimes");
    requestAnimationFrame(() => {
      showtimesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleSelectLangFormat = (lang: string, format: string) => {
    setSelectedLang(lang);
    setSelectedFormat(format);
    setShowLangFormatModal(false);
    const filterQuery = `${lang} - ${format}`;
    navigate(
      withCity(
        `/buytickets/${movie.id}?filter=${encodeURIComponent(filterQuery)}`,
        city,
      ),
      { state: { movie } },
    );
  };

  const getShareUrl = () => {
    const path = withCity(`/movies/${id}`, city);
    return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
  };

  const handleShare = async () => {
    const url = getShareUrl();
    const title = movie?.title ?? "Movie";
    const text = `Watch ${title} on Vybhz`;

    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
    } catch {}

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const synopsisText =
    movie.synopsis || "No synopsis available for this movie.";
  const shouldTruncate = synopsisText.length > 250;

  return (
    <div className="min-h-screen bg-white flex flex-col pb-16 lg:pb-0">
      <Header />
      {/* Sticky Book Bar - Docked at bottom always on mobile, docked below 128px header on desktop on scroll */}
      <div
        className={`fixed left-0 right-0 z-40 bg-white transition-all duration-300
          /* Mobile (< lg): Always docked to bottom */
          bottom-0 border-t border-gray-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] pb-[max(0.75rem,env(safe-area-inset-bottom))]
          translate-y-0
          /* Desktop (lg+): Dock right below 128px Header only when scrolled past hero */
          lg:bottom-auto lg:top-[128px] lg:border-t-0 lg:border-b lg:shadow-sm lg:pb-0
          ${showStickyBar ? "lg:translate-y-0" : "lg:-translate-y-full lg:pointer-events-none"}
        `}
      >
        <div className="max-w-[1240px] mx-auto px-4 py-2.5 sm:py-3 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-base lg:text-lg font-bold text-gray-900 truncate">
              {movie.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-gray-500 lg:hidden mt-0.5">
              {movie.certificate && (
                <span className="border border-gray-300 rounded px-1 text-[10px] font-semibold text-gray-600">
                  {movie.certificate}
                </span>
              )}
              {movie.language && <span>{movie.language}</span>}
              {genres.length > 0 && (
                <>
                  <span>•</span>
                  <span className="truncate">{genres[0]}</span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleWishlist}
            disabled={wishlistSaving}
            className={`inline-flex items-center gap-1.5 font-bold text-xs sm:text-sm px-5 sm:px-6 py-2.5 rounded-xl transition shrink-0 cursor-pointer border ${
              inWishlist
                ? "bg-vybhz-mist border-vybhz-purple text-vybhz-purple"
                : "bg-vybhz-purple hover:bg-vybhz-pink border-vybhz-purple text-white shadow-md shadow-vybhz-purple/20"
            } disabled:opacity-60`}
          >
            <Heart className={`h-4 w-4 ${inWishlist ? "fill-vybhz-purple text-vybhz-purple" : ""}`} />
            <span>
              {wishlistSaving
                ? "Saving..."
                : inWishlist
                  ? "Added to Wishlist"
                  : "Add to Wishlist"}
            </span>
          </button>
        </div>
      </div>

      <div
        ref={heroRef}
        className="relative pt-[calc(72px+env(safe-area-inset-top,0px))] sm:pt-[calc(88px+env(safe-area-inset-top,0px))] lg:pt-[calc(128px+env(safe-area-inset-top,0px))] bg-white border-b border-vybhz-line overflow-hidden"
      >
        <div className="relative max-w-[1240px] mx-auto px-4 py-4 sm:py-6">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => navigate(withCity("/movies", city))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium text-vybhz-slate hover:text-vybhz-ink bg-vybhz-bg border border-vybhz-line hover:border-vybhz-purple/40 transition group cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition" />
              <span>Back to Movies</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-vybhz-bg hover:bg-vybhz-mist border border-vybhz-line text-vybhz-ink text-xs sm:text-sm font-medium transition cursor-pointer"
              title="Share movie"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-vybhz-teal" />
              ) : (
                <Share2 className="h-3.5 w-3.5 text-vybhz-slate" />
              )}
              <span>{copied ? "Copied!" : "Share"}</span>
            </button>
          </div>

          <div className="flex flex-row gap-4 sm:gap-6 items-start">
            <div className="w-[104px] sm:w-[144px] shrink-0">
              <div className="w-full aspect-[2/3] rounded-xl overflow-hidden shadow-md relative group bg-vybhz-bg border border-vybhz-line">
                {movie.poster_url ? (
                  <img
                    src={movie.poster_url}
                    alt={movie.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-vybhz-slate text-xs">
                    No Poster
                  </div>
                )}

                {movie.trailer_url?.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowTrailerModal(true)}
                    aria-label="Watch Trailer"
                    className="absolute inset-0 m-auto w-9 h-9 sm:w-10 sm:h-10 bg-black/60 hover:bg-vybhz-purple text-white rounded-full flex items-center justify-center border border-white/30 shadow-md cursor-pointer transition transform group-hover:scale-105"
                  >
                    <Play size={15} className="fill-white ml-0.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 text-vybhz-ink">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight text-vybhz-ink">
                {movie.title}
              </h1>

              {/* Language / Certificate / Duration pills */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="bg-vybhz-mist border border-vybhz-purple/20 text-vybhz-purple text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                  {movie.language}
                </span>
                {movie.certificate && (
                  <span
                    className={
                      movie.certificate?.toUpperCase() === "A"
                        ? "bg-red-50 border border-red-200 text-red-700 font-bold px-2.5 py-0.5 rounded-full text-[11px]"
                        : "bg-vybhz-bg border border-vybhz-line text-vybhz-ink font-semibold px-2.5 py-0.5 rounded-full text-[11px]"
                    }
                  >
                    {movie.certificate?.toUpperCase() === "A" ? "A • 18+" : movie.certificate}
                  </span>
                )}
                <span className="bg-vybhz-bg border border-vybhz-line text-vybhz-slate font-medium px-2.5 py-0.5 rounded-full text-[11px]">
                  {formatDuration(movie.duration_min)}
                </span>
                {distinctFormats.map((fmt) => (
                  <span
                    key={fmt}
                    className="bg-vybhz-bg border border-vybhz-line text-vybhz-slate font-medium px-2.5 py-0.5 rounded-full text-[11px]"
                  >
                    {fmt}
                  </span>
                ))}
              </div>

              {/* Rating + Rate Now */}
              <div className="flex flex-wrap items-center gap-3 mt-2.5">
                {movie.external_rating != null && (
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-vybhz-ink">
                    <Star className="text-vybhz-yellow" fill="currentColor" size={16} />
                    <span>{movie.external_rating}/10</span>
                    <span className="text-[11px] font-normal text-vybhz-slate">TMDB</span>
                  </div>
                )}
                {movie.rating_count != null && movie.rating_count > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("reviews")}
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-vybhz-ink cursor-pointer"
                  >
                    <Star className="text-vybhz-yellow" fill="currentColor" size={16} />
                    <span>{movie.rating}/10</span>
                    <span className="text-[11px] font-normal text-vybhz-slate">
                      ({movie.rating_count} Votes)
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRateNow}
                  className="bg-vybhz-bg border border-vybhz-line text-vybhz-ink px-3 py-1 rounded-lg text-xs font-semibold hover:border-vybhz-purple hover:text-vybhz-purple transition cursor-pointer"
                >
                  Rate Now
                </button>
              </div>

              {/* Short Synopsis */}
              {movie.synopsis && (
                <p className="text-xs sm:text-sm text-vybhz-slate leading-relaxed mt-2.5 line-clamp-2 max-w-2xl">
                  {movie.synopsis}
                </p>
              )}

              {/* Compact Actions */}
              <div className="flex flex-wrap items-center gap-2.5 mt-3.5">
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  disabled={wishlistSaving}
                  className={`inline-flex items-center gap-1.5 font-bold text-xs sm:text-sm px-5 py-2 rounded-xl transition cursor-pointer border ${
                    inWishlist
                      ? "bg-vybhz-mist border-vybhz-purple text-vybhz-purple"
                      : "bg-vybhz-purple hover:bg-vybhz-pink border-vybhz-purple text-white shadow-sm"
                  } disabled:opacity-60`}
                >
                  <Heart className={`h-4 w-4 ${inWishlist ? "fill-vybhz-purple text-vybhz-purple" : ""}`} />
                  <span>
                    {wishlistSaving
                      ? "Saving..."
                      : inWishlist
                        ? "Added to Wishlist"
                        : "Add to Wishlist"}
                  </span>
                </button>
                {movie.trailer_url?.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowTrailerModal(true)}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-vybhz-bg border border-vybhz-line text-vybhz-ink font-semibold text-xs sm:text-sm px-4 py-2 rounded-xl transition cursor-pointer"
                  >
                    <Play size={13} className="fill-vybhz-purple text-vybhz-purple" />
                    <span>Watch Trailer</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Tabs: Showtimes (default), About, Cast & Crew, Reviews ─── */}
      <div ref={showtimesSectionRef} className="bg-vybhz-bg border-b border-vybhz-line">
        <div className="max-w-[1240px] mx-auto px-4 pt-4 pb-8">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5 border-b border-vybhz-line">
            {[
              { id: "showtimes", label: "Showtimes" },
              { id: "about", label: "About" },
              { id: "cast", label: "Cast & Crew" },
              { id: "reviews", label: reviews.length > 0 ? `Reviews (${reviews.length})` : "Reviews" },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                    active
                      ? "bg-vybhz-purple border-vybhz-purple text-white shadow-xs"
                      : "bg-white border-vybhz-line text-vybhz-ink hover:border-vybhz-purple/40"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {activeTab === "showtimes" && (
            <MovieShowtimesPanel
              movieTitle={movie.title}
              movieLanguage={movie.language}
              venues={(movie as any).venues}
              city={city}
            />
          )}

          {activeTab === "about" && (
            <div className="bg-white rounded-2xl border border-vybhz-line p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-vybhz-ink">About the movie</h2>
              <p className="text-vybhz-slate text-sm leading-relaxed max-w-4xl whitespace-pre-line">
                {shouldTruncate && !isSynopsisExpanded
                  ? `${synopsisText.slice(0, 250)}...`
                  : synopsisText}
              </p>
              {shouldTruncate && (
                <button
                  type="button"
                  onClick={() => setIsSynopsisExpanded(!isSynopsisExpanded)}
                  className="text-vybhz-purple text-xs font-bold hover:underline inline-block cursor-pointer"
                >
                  {isSynopsisExpanded ? "Show Less" : "Read More"}
                </button>
              )}
              <div className="pt-3 border-t border-vybhz-line flex flex-wrap gap-4 text-xs text-vybhz-slate">
                <span><strong className="text-vybhz-ink">Genre:</strong> {genres.join(", ")}</span>
                <span><strong className="text-vybhz-ink">Language:</strong> {movie.language}</span>
                <span><strong className="text-vybhz-ink">Duration:</strong> {formatDuration(movie.duration_min)}</span>
                {movie.release_date && formatReleaseDate(movie.release_date) !== "1 Jan 1970" && (
                  <span><strong className="text-vybhz-ink">Release:</strong> {formatReleaseDate(movie.release_date)}</span>
                )}
              </div>
            </div>
          )}

          {activeTab === "cast" && (
            <div className="bg-white rounded-2xl border border-vybhz-line p-5 sm:p-6 space-y-6">
              {(!movie.cast || movie.cast.length === 0) &&
              (!movie.crew || movie.crew.length === 0) ? (
                <p className="text-sm text-vybhz-slate text-center py-6">
                  Cast and crew details are not available for this movie yet.
                </p>
              ) : (
                <>
                  {movie.cast && movie.cast.length > 0 && (
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-vybhz-ink mb-4">
                        Cast
                      </h2>
                      <div className="flex gap-3 sm:gap-6 overflow-x-auto pb-2 no-scrollbar">
                        {movie.cast.map((member, idx) => (
                          <CastCrewCard key={`${member.name}-${idx}`} member={member} />
                        ))}
                      </div>
                    </div>
                  )}

                  {movie.crew && movie.crew.length > 0 && (
                    <div className={movie.cast && movie.cast.length > 0 ? "pt-5 border-t border-vybhz-line" : ""}>
                      <h2 className="text-base sm:text-lg font-bold text-vybhz-ink mb-4">
                        Crew
                      </h2>
                      <div className="flex gap-3 sm:gap-6 overflow-x-auto pb-2 no-scrollbar">
                        {movie.crew.map((member, idx) => (
                          <CastCrewCard key={`${member.name}-${idx}`} member={member} />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="bg-white rounded-2xl border border-vybhz-line p-5 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base sm:text-lg font-bold text-vybhz-ink">
                  Top reviews
                </h2>
                <button
                  type="button"
                  onClick={goToReviews}
                  className="text-vybhz-purple hover:text-vybhz-pink text-xs sm:text-sm font-semibold flex items-center gap-1 transition cursor-pointer"
                >
                  {reviews.length > 0 ? `${reviews.length} reviews` : "All reviews"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {reviews.length > 0 && topHashtags.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar">
                  {topHashtags.map(([tag, count]) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-vybhz-line text-vybhz-purple text-xs font-semibold bg-vybhz-bg whitespace-nowrap"
                    >
                      #{tag}
                      <span className="text-vybhz-slate font-normal">{count}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-4 overflow-x-auto pb-2 pt-1 no-scrollbar">
                {reviews.length > 0 ? (
                  reviews.map((r, idx) => {
                    const rId = r.id || `review-${idx}`;
                    const reaction = reviewReactions[rId];
                    const isLiked = reaction === "like";
                    const currentLikes = (r.likes || 0) + (isLiked ? 1 : 0);

                    const reviewTime = (() => {
                      if (!r.created_at) return "Recently";
                      const d = new Date(r.created_at);
                      const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
                      if (diffSec < 60) return "Just now";
                      if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
                      if (diffSec < 86400) return "Today";
                      if (diffSec < 172800) return "Yesterday";
                      return `${Math.floor(diffSec / 86400)} days ago`;
                    })();

                    return (
                      <div
                        key={r.id || idx}
                        className="w-[300px] sm:w-[340px] shrink-0 border border-vybhz-line rounded-2xl p-4 bg-vybhz-bg/50 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-white border border-vybhz-line flex items-center justify-center text-vybhz-ink font-bold text-xs uppercase">
                                {(r.user_name || "User").slice(0, 2)}
                              </div>
                              <div>
                                <p className="text-xs sm:text-sm font-bold text-vybhz-ink leading-tight">
                                  {r.user_name || "Vybhz User"}
                                </p>
                                <p className="text-[10px] text-vybhz-slate mt-0.5">
                                  Booked on <span className="font-semibold text-vybhz-ink">vybhz</span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded text-amber-700 text-xs font-bold border border-amber-200">
                              <Star className="h-3 w-3 fill-vybhz-yellow text-vybhz-yellow" />
                              <span>{r.rating}/10</span>
                            </div>
                          </div>
                          {r.hashtags && r.hashtags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1 mb-3">
                              {r.hashtags.map((h) => (
                                <span key={h} className="text-xs font-bold text-vybhz-ink">
                                  #{h}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-vybhz-slate pt-3 border-t border-vybhz-line">
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => handleReviewReaction(rId, "like")}
                              className={`flex items-center gap-1.5 transition cursor-pointer ${
                                isLiked ? "text-vybhz-purple font-bold" : "text-vybhz-slate hover:text-vybhz-ink"
                              }`}
                            >
                              <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`} />
                              <span>{currentLikes}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewReaction(rId, "dislike")}
                              className={`flex items-center gap-1 transition cursor-pointer ${
                                reaction === "dislike" ? "text-vybhz-purple font-bold" : "text-vybhz-slate hover:text-vybhz-ink"
                              }`}
                            >
                              <ThumbsDown className={`h-3.5 w-3.5 ${reaction === "dislike" ? "fill-current" : ""}`} />
                            </button>
                          </div>
                          <span>{reviewTime}</span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="w-full border border-dashed border-vybhz-line rounded-2xl py-10 px-6 flex flex-col items-center justify-center text-center bg-vybhz-bg/50">
                    <div className="w-11 h-11 rounded-full bg-white border border-vybhz-line flex items-center justify-center mb-3">
                      <Star className="h-5 w-5 text-vybhz-slate" />
                    </div>
                    <p className="text-sm font-bold text-vybhz-ink mb-1">No reviews yet</p>
                    <p className="text-xs text-vybhz-slate max-w-sm mb-4">
                      Be the first to share what you thought about{" "}
                      <span className="font-semibold text-vybhz-ink">{movie.title}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={handleRateNow}
                      className="bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs font-bold px-5 py-2.5 rounded-xl transition cursor-pointer"
                    >
                      Write a review
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Just for You Section (BookMyShow Exact) ─── */}
      {similarMovies.length > 0 && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-[1240px] mx-auto px-4 py-4 sm:py-8 lg:py-10">
            <div className="flex items-center justify-between mb-3 sm:mb-6">
              <h2 className="text-lg sm:text-2xl font-bold text-gray-900">
                Just for You
              </h2>
              <button
                type="button"
                onClick={() => navigate(withCity("/movies", city))}
                className="text-vybhz-purple hover:text-vybhz-pink text-xs sm:text-sm font-semibold flex items-center gap-1 transition cursor-pointer"
              >
                View All
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="relative group/similar">
              <button
                type="button"
                onClick={() => scrollSimilarMovies("left")}
                aria-label="Previous movies"
                className="flex absolute -left-2 sm:-left-5 top-[38%] -translate-y-1/2 z-10 h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 hover:text-gray-900 hover:scale-105 transition cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div
                ref={similarMoviesRef}
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                className="flex gap-3 sm:gap-6 overflow-x-auto pb-2 sm:pb-4 no-scrollbar scroll-smooth [&::-webkit-scrollbar]:hidden"
              >
                {similarMovies.map((m) => {
                  const ratingVal = m.rating || m.external_rating;
                  const votesCount = m.rating_count
                    ? `${m.rating_count} votes`
                    : null;
                  return (
                    <Link
                      key={m.id}
                      to={withCity(`/movies/${m.id}`, city)}
                      onClick={() =>
                        window.scrollTo({ top: 0, left: 0, behavior: "instant" })
                      }
                      className="w-[150px] sm:w-[180px] shrink-0 cursor-pointer group flex flex-col no-underline text-inherit"
                    >
                      <div className="w-full aspect-[2/3] rounded-2xl overflow-hidden bg-vybhz-bg border border-vybhz-line shadow-2xs mb-2.5 relative">
                        {m.poster_url ? (
                          <img
                            src={m.poster_url}
                            alt={m.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-vybhz-slate">
                            No Poster
                          </div>
                        )}
                      </div>

                      {ratingVal != null && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <Star className="h-3.5 w-3.5 fill-vybhz-yellow text-vybhz-yellow" />
                          <span className="text-xs font-bold text-vybhz-ink">
                            {ratingVal}
                          </span>
                          {votesCount && (
                            <span className="text-[11px] text-vybhz-slate font-normal">
                              {votesCount}
                            </span>
                          )}
                        </div>
                      )}

                      <h3 className="text-sm font-bold text-vybhz-ink line-clamp-1 group-hover:text-vybhz-purple transition">
                        {m.title}
                      </h3>
                      <p className="text-xs text-vybhz-slate truncate mt-0.5">
                        {m.genre || m.language || ""}
                      </p>
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollSimilarMovies("right")}
                aria-label="Next movies"
                className="flex absolute -right-2 sm:-right-5 top-[38%] -translate-y-1/2 z-10 h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 hover:text-gray-900 hover:scale-105 transition cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ─── Breadcrumb, Partner Banner & Footer (Restricted on mobile, Desktop only) ─── */}
      <div className="hidden md:block">
        <div className="w-full max-w-[1240px] mx-auto px-4 py-4">
          <div className="flex flex-wrap items-center justify-start gap-1.5 text-[11px] text-gray-500 font-normal">
            <Link to="/" className="hover:text-gray-900 transition">Home</Link>
            <span className="text-gray-400">→</span>
            <span className="hover:text-gray-900 cursor-pointer">Movies in {city}</span>
            <span className="text-gray-400">→</span>
            <span className="hover:text-gray-900 cursor-pointer">{movie.language} Movies</span>
            <span className="text-gray-400">→</span>
            <span className="text-gray-800 font-medium">{movie.title}</span>
          </div>
        </div>

        {/* ─── Become a Partner Banner ─── */}
        <div className="bg-[#404046] text-white py-4 mt-4">
          <div className="max-w-[1240px] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                <PartyPopperIcon className="h-5 w-5 text-white" />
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
        <Footer />
      </div>

      {showTrailerModal && movie.trailer_url && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] animate-in fade-in duration-200"
          onClick={() => setShowTrailerModal(false)}
        >
          {/* Top Bar with Clear Dismiss Button */}
          <div className="w-full max-w-4xl flex items-center justify-between mb-2 sm:mb-3 px-1 text-white">
            <span className="text-xs sm:text-sm font-semibold truncate max-w-[80%] text-white/90">
              {movie.title} • Official Trailer
            </span>
            <button
              onClick={() => setShowTrailerModal(false)}
              className="p-2 sm:p-2.5 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 active:scale-95 rounded-full transition cursor-pointer backdrop-blur-sm border border-white/10 shadow-lg"
              aria-label="Close Trailer"
            >
              <X size={20} />
            </button>
          </div>

          <div
            className="relative w-full max-w-4xl max-h-[75dvh] sm:max-h-[82dvh] aspect-video bg-black rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {embedTrailerUrl &&
            (embedTrailerUrl.includes("youtube.com") ||
              embedTrailerUrl.includes("youtu.be")) ? (
              <iframe
                src={`${embedTrailerUrl}${embedTrailerUrl.includes("?") ? "&" : "?"}playsinline=1`}
                title={`${movie.title} Trailer`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <video
                src={movie.trailer_url}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            )}
          </div>
        </div>
      )}

      {showLangFormatModal && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200"
          onClick={() => setShowLangFormatModal(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-[420px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-5 pb-4 flex items-start justify-between border-b border-gray-100">
              <div>
                <p className="text-xs text-gray-500 font-medium mb-0.5">
                  {movie.title}
                </p>
                <h3 className="text-lg font-bold text-gray-900">
                  Select language and format
                </h3>
              </div>
              <button
                onClick={() => setShowLangFormatModal(false)}
                className="text-gray-400 hover:text-gray-700 transition p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">
              {Object.entries(langFormatMap).map(([lang, formats]) => (
                <div key={lang} className="py-2">
                  <div className="bg-slate-100/70 px-6 py-2 text-[11px] font-bold text-slate-600 tracking-wider uppercase">
                    {lang}
                  </div>
                  <div className="p-4 px-6 flex flex-wrap gap-2.5">
                    {formats.map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => handleSelectLangFormat(lang, fmt)}
                        className="border border-slate-200 hover:border-vybhz-purple hover:bg-vybhz-purple/5 text-vybhz-purple font-semibold text-xs rounded-full px-5 py-2 transition-all shadow-sm"
                      >
                        {fmt}
                      </button>
                    ))}
                    {formats.length > 1 && (
                      <button
                        onClick={() => handleSelectLangFormat(lang, formats[0])}
                        className="text-xs font-semibold text-vybhz-purple hover:underline px-2 py-2"
                      >
                        Select all
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <RatingModal
        isOpen={isRatingModalOpen}
        onClose={() => setIsRatingModalOpen(false)}
        movieId={movie.id}
        onSubmitSuccess={fetchMovie}
      />

      <AgeRestrictionModal
        isOpen={showAgeWarningModal}
        movieTitle={movie.title}
        onClose={() => setShowAgeWarningModal(false)}
        onConfirm={() => {
          setAgeConfirmed(true);
          setShowAgeWarningModal(false);
          proceedWithBooking();
        }}
      />
    </div>
  );
}
