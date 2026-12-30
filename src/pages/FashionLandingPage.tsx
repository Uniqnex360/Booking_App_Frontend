import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Sparkles,
  Tag,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Store,
  ShieldCheck,
  Ticket,
  Calendar,
  Clock,
  Compass,
  Filter,
  CheckCircle2,
} from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { retailApi, RetailOffer, RetailCategory, RetailBrand } from '@/api/retail.api';

export default function FashionLandingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCity = searchParams.get('city') || 'Kochi';
  const urlCategory = searchParams.get('category') || 'all';

  const [categories, setCategories] = useState<RetailCategory[]>([]);
  const [offers, setOffers] = useState<RetailOffer[]>([]);
  const [brands, setBrands] = useState<RetailBrand[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(urlCategory);
  const [selectedCity, setSelectedCity] = useState<string>(urlCity);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [claimedOfferIds, setClaimedOfferIds] = useState<Set<string>>(new Set());
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const scrollCategories = (dir: -1 | 1) => {
    categoryScrollRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  // Keep state in sync with URL search params
  useEffect(() => {
    const qCity = searchParams.get('city');
    if (qCity && qCity !== selectedCity) {
      setSelectedCity(qCity);
    }
    const qCat = searchParams.get('category');
    if (qCat && qCat !== selectedCategory) {
      setSelectedCategory(qCat);
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        setLoading(true);
        setFetchError(null);
        const [catsRes, offersRes, brandsRes, myCouponsRes] = await Promise.allSettled([
          retailApi.getCategories(),
          retailApi.getOffers({
            city: selectedCity,
            category: selectedCategory !== 'all' ? selectedCategory : undefined,
          }),
          retailApi.getBrands({ city: selectedCity }),
          retailApi.getMyCoupons(),
        ]);
        if (cancelled) return;
        if (catsRes.status === 'fulfilled') setCategories(catsRes.value);
        if (offersRes.status === 'fulfilled') {
          setOffers(Array.isArray(offersRes.value) ? offersRes.value : []);
          setHasLoaded(true);
        } else {
          setFetchError('Unable to load fashion offers right now. Please try again.');
        }
        if (brandsRes.status === 'fulfilled') setBrands(brandsRes.value);
        if (myCouponsRes.status === 'fulfilled' && Array.isArray(myCouponsRes.value)) {
          const claimedSet = new Set<string>(
            myCouponsRes.value
              .filter((c: any) => ['ACTIVE', 'AVAILABLE', 'CLAIMED'].includes(String(c.status).toUpperCase()))
              .map((c: any) => String(c.offer_id || c.offer?.id))
          );
          setClaimedOfferIds(claimedSet);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load fashion data', err);
          setFetchError('Unable to load fashion offers right now. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [selectedCity, selectedCategory]);

  const loadData = async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const [catsRes, offersRes, brandsRes, myCouponsRes] = await Promise.allSettled([
        retailApi.getCategories(),
        retailApi.getOffers({
          city: selectedCity,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
        }),
        retailApi.getBrands({ city: selectedCity }),
        retailApi.getMyCoupons(),
      ]);
      if (catsRes.status === 'fulfilled') setCategories(catsRes.value);
      if (offersRes.status === 'fulfilled') {
        setOffers(Array.isArray(offersRes.value) ? offersRes.value : []);
        setHasLoaded(true);
      } else {
        setFetchError('Unable to load fashion offers right now. Please try again.');
      }
      if (brandsRes.status === 'fulfilled') setBrands(brandsRes.value);
      if (myCouponsRes.status === 'fulfilled' && Array.isArray(myCouponsRes.value)) {
        const claimedSet = new Set<string>(
          myCouponsRes.value
            .filter((c: any) => ['ACTIVE', 'AVAILABLE', 'CLAIMED'].includes(String(c.status).toUpperCase()))
            .map((c: any) => String(c.offer_id || c.offer?.id))
        );
        setClaimedOfferIds(claimedSet);
      }
    } catch (err) {
      console.error('Failed to load fashion data', err);
      setFetchError('Unable to load fashion offers right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (newCat: string) => {
    setSelectedCategory(newCat);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (newCat === 'all') {
        next.delete('category');
      } else {
        next.set('category', newCat);
      }
      return next;
    });
  };

  const filteredOffers = offers;

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans pb-20 md:pb-0">
      <Header />

      {/* Main Content Area with top offset for fixed header */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16 space-y-10">
        {/* Hero Banner Section */}
        <section className="rounded-2xl bg-gradient-to-r from-[#2D006B] via-vybhz-purple to-vybhz-pink p-5 sm:p-8 text-white shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-white text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-vybhz-yellow" />
                <span>Exclusive Fashion & Showrooms</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
                Discover Fashion in {selectedCity}
              </h1>
              <p className="text-white/85 text-xs sm:text-sm leading-relaxed">
                Explore curated fashion showrooms, boutiques, and retail brands. Claim verified Vybhz coupons and redeem in-store.
              </p>
            </div>

            <div className="flex items-center shrink-0">
              <button
                onClick={() => navigate('/my-coupons')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-white text-vybhz-purple hover:bg-vybhz-mist font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Ticket className="w-4 h-4" />
                <span>My Saved Coupons</span>
              </button>
            </div>
          </div>
        </section>

        {/* Categories Horizontal Scroll */}
        <div className="flex items-center gap-1.5 -mt-4">
          <button
            type="button"
            aria-label="Scroll fashion categories left"
            onClick={() => scrollCategories(-1)}
            className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-white text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div ref={categoryScrollRef} className="flex-1 flex items-center gap-2 overflow-x-auto py-1 no-scrollbar">
            <button
              onClick={() => handleCategoryChange('all')}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer border shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-vybhz-purple border-vybhz-purple text-white shadow-xs'
                  : 'bg-white border-vybhz-line text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.slug)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer border flex items-center gap-1.5 shrink-0 ${
                  selectedCategory === cat.slug
                    ? 'bg-vybhz-purple border-vybhz-purple text-white shadow-xs'
                    : 'bg-white border-vybhz-line text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple'
                }`}
              >
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Scroll fashion categories right"
            onClick={() => scrollCategories(1)}
            className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-vybhz-line bg-white text-vybhz-ink hover:border-vybhz-purple hover:text-vybhz-purple shadow-2xs transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Vybhz Exclusive Offers Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-vybhz-ink flex items-center gap-2">
                <span>Exclusive In-Store Offers</span>
                {hasLoaded && (
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20">
                    {filteredOffers.length} Live
                  </span>
                )}
              </h2>
              <p className="text-xs sm:text-sm text-vybhz-slate">
                Claim free coupons on Vybhz and show the QR code at the counter to redeem.
              </p>
            </div>
          </div>

          {loading || (!hasLoaded && !fetchError) ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl bg-white border border-vybhz-line p-3 animate-pulse space-y-3">
                  <div className="h-44 rounded-xl bg-vybhz-mist" />
                  <div className="h-4 bg-vybhz-mist rounded w-2/3" />
                  <div className="h-3 bg-vybhz-mist rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : fetchError ? (
            <div className="p-12 text-center rounded-2xl bg-white border border-vybhz-line space-y-3">
              <Tag className="w-10 h-10 text-vybhz-slate/40 mx-auto" />
              <p className="text-vybhz-ink font-bold text-base">Unable to load fashion offers</p>
              <p className="text-xs text-vybhz-slate">{fetchError}</p>
              <button
                type="button"
                onClick={loadData}
                className="px-5 py-2 rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs font-bold transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white border border-vybhz-line space-y-2">
              <Tag className="w-10 h-10 text-vybhz-slate/40 mx-auto" />
              <p className="text-vybhz-ink font-bold text-base">No live offers found for this selection.</p>
              <p className="text-xs text-vybhz-slate">Try switching your category or exploring other cities.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredOffers.map((offer) => {
                const discountText =
                  offer.offer_type === 'PERCENTAGE'
                    ? `${offer.offer_value}% OFF`
                    : offer.offer_type === 'FLAT_AMOUNT'
                    ? `₹${offer.offer_value} OFF`
                    : offer.offer_type === 'BUY_X_GET_Y'
                    ? 'Buy 2 Get 1'
                    : 'Special Gift';

                return (
                  <div
                    key={offer.id}
                    onClick={() => navigate(`/fashion/offers/${offer.id}`)}
                    className="group relative bg-white rounded-2xl border border-vybhz-line hover:border-vybhz-purple/40 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300 cursor-pointer flex flex-col"
                  >
                    {/* Offer Banner Image */}
                    <div className="relative h-44 w-full overflow-hidden bg-vybhz-bg">
                      <img
                        src={offer.banner_url || 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800'}
                        alt={offer.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />

                      {/* Exclusive Badge */}
                      {offer.is_vybhz_exclusive && (
                        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-vybhz-purple text-white text-[10px] font-bold uppercase tracking-wider shadow flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>Vybhz Exclusive</span>
                        </div>
                      )}

                      {/* Discount Pill */}
                      <div className="absolute bottom-3 right-3 px-3 py-1 rounded-xl bg-vybhz-yellow text-vybhz-ink font-extrabold text-xs shadow">
                        {discountText}
                      </div>

                      {/* Brand Logo Avatar */}
                      {offer.brand_logo_url && (
                        <div className="absolute bottom-3 left-3 w-10 h-10 rounded-xl bg-white p-0.5 border border-vybhz-line shadow overflow-hidden">
                          <img
                            src={offer.brand_logo_url}
                            alt={offer.brand_name}
                            className="w-full h-full object-cover rounded-lg"
                          />
                        </div>
                      )}
                    </div>

                    {/* Card Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-vybhz-purple truncate max-w-[200px]">
                            {offer.brand_name}
                          </span>
                          {offer.min_purchase_amount && (
                            <span className="text-[11px] text-vybhz-slate">
                              Min ₹{offer.min_purchase_amount}
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-vybhz-ink mt-1 group-hover:text-vybhz-purple transition line-clamp-2">
                          {offer.title}
                        </h3>

                        {offer.short_description && (
                          <p className="text-xs text-vybhz-slate mt-1 line-clamp-2">
                            {offer.short_description}
                          </p>
                        )}
                      </div>

                      {/* Stores & Action Footer */}
                      <div className="pt-2.5 border-t border-vybhz-line flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-vybhz-slate">
                          <Store className="w-3.5 h-3.5 text-vybhz-slate" />
                          <span>
                            {(offer.stores?.length || 0)} {(offer.stores?.length || 0) === 1 ? 'Showroom' : 'Showrooms'}
                          </span>
                        </div>

                        {claimedOfferIds.has(offer.id) ? (
                          <div className="flex items-center gap-1 text-emerald-600 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Claimed</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-vybhz-purple font-bold group-hover:translate-x-0.5 transition">
                            <span>Get Coupon</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Featured Brands & Showroom Directory */}
        {brands.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-vybhz-ink">Popular Fashion Brands & Showrooms</h2>
                <p className="text-xs sm:text-sm text-vybhz-slate">
                  Explore verified showroom locations with phone numbers, directions, and current collections.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {brands.map((brand) => (
                <div
                  key={brand.id}
                  onClick={() => navigate(`/fashion/brands/${brand.id}`)}
                  className="bg-white rounded-2xl border border-vybhz-line hover:border-vybhz-purple/40 p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-4 shadow-2xs hover:shadow-md group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-vybhz-bg p-0.5 border border-vybhz-line overflow-hidden shrink-0">
                      <img
                        src={brand.logo_url || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=400'}
                        alt={brand.brand_name}
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm sm:text-base font-bold text-vybhz-ink group-hover:text-vybhz-purple transition truncate">
                          {brand.brand_name}
                        </h3>
                        <span title="Verified Retail Partner">
                          <ShieldCheck className="w-4 h-4 text-vybhz-teal shrink-0" />
                        </span>
                      </div>
                      {brand.tagline && (
                        <p className="text-xs text-vybhz-slate line-clamp-1 mt-0.5">{brand.tagline}</p>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-vybhz-bg text-vybhz-slate border border-vybhz-line">
                          {brand.stores_count || 0} {(brand.stores_count || 0) === 1 ? 'Branch' : 'Branches'}
                        </span>
                        {(brand.active_offers_count || 0) > 0 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20">
                            {brand.active_offers_count} {brand.active_offers_count === 1 ? 'Offer' : 'Offers'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-vybhz-line flex items-center justify-between text-xs text-vybhz-slate">
                    <span className="text-[11px] truncate">{(brand.business_type || 'Retail').replace('_', ' ').toUpperCase()}</span>
                    <span className="font-bold text-vybhz-purple group-hover:underline flex items-center gap-0.5">
                      View Stores & Offers <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Fashion Runway & Events Spotlight Banner */}
        <section className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-[#2D006B] via-vybhz-purple to-vybhz-pink p-6 sm:p-10 text-white shadow-sm">
          <div className="max-w-xl space-y-3 relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold">
              <Calendar className="w-3.5 h-3.5 text-vybhz-yellow" />
              <span>Fashion Weeks & Trunk Shows</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              Attend Designer Pop-ups & Runway Nights in Your City
            </h3>
            <p className="text-xs sm:text-sm text-white/85">
              Book front-row tickets and RSVP passes for upcoming bridal expos, couture showcases, and designer meet-and-greets.
            </p>
            <div className="pt-2">
              <Link
                to="/events?category=fashion"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-vybhz-purple font-bold text-xs sm:text-sm hover:bg-vybhz-mist transition shadow-sm"
              >
                <span>Explore Fashion Events</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
