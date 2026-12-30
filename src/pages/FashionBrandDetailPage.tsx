import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  MapPin,
  Clock,
  Phone,
  ShieldCheck,
  Tag,
  ArrowLeft,
  Navigation,
  Globe,
  Instagram,
  Store,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { retailApi, RetailBrand } from '@/api/retail.api';

export default function FashionBrandDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [brand, setBrand] = useState<RetailBrand | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      loadBrand(id);
    }
  }, [id]);

  const loadBrand = async (brandId: string) => {
    try {
      setLoading(true);
      const data = await retailApi.getBrandDetail(brandId);
      setBrand(data);
    } catch (err: any) {
      console.error('Failed to load brand', err);
      setErrorMsg(err.response?.data?.detail || 'Failed to load brand profile');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
        <Header />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="w-8 h-8 border-4 border-vybhz-purple border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!brand) {
    return (
      <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans">
        <Header />
        <div className="flex-1 max-w-xl mx-auto px-4 pt-36 pb-20 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-vybhz-ink">Brand Not Found</h2>
          <p className="text-sm text-vybhz-slate">
            {errorMsg || 'This brand is not listed or currently inactive.'}
          </p>
          <Link
            to="/fashion"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white font-semibold text-sm transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Fashion</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink flex flex-col font-sans pb-20 md:pb-0">
      <Header />

      {/* Main Content Area with top offset for fixed header */}
      <div className="flex-1 pt-[calc(76px+env(safe-area-inset-top,0px))] lg:pt-[calc(132px+env(safe-area-inset-top,0px))]">
        {/* Top Cover Banner */}
        <div className="relative h-48 sm:h-64 lg:h-72 w-full overflow-hidden bg-vybhz-mist">
        <img
          src={brand.cover_image_url || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200'}
          alt={brand.brand_name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        <button
          onClick={() => navigate('/fashion')}
          className="absolute top-4 left-4 px-3 py-2 rounded-full bg-white/90 hover:bg-white text-vybhz-ink shadow-sm transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      {/* Brand Header Profile Info */}
      <div className="max-w-[1240px] mx-auto px-4 w-full -mt-14 sm:-mt-16 relative z-10 space-y-8 pb-12">
        <div className="bg-white rounded-2xl border border-vybhz-line p-5 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-6">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-vybhz-bg p-1 border border-vybhz-line overflow-hidden shrink-0 shadow-sm">
              <img
                src={brand.logo_url || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=400'}
                alt={brand.brand_name}
                className="w-full h-full object-cover rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-vybhz-ink">
                  {brand.brand_name}
                </h1>
                <span title="Verified Vybhz Partner">
                  <ShieldCheck className="w-5 h-5 text-vybhz-teal" />
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20 uppercase tracking-wide">
                  {brand.business_type.replace('_', ' ')}
                </span>
              </div>

              {brand.tagline && (
                <p className="text-xs sm:text-sm text-vybhz-slate font-medium">
                  {brand.tagline}
                </p>
              )}

              <p className="text-xs text-vybhz-slate pt-1">
                {brand.stores?.length || 0} Showroom Branches • {brand.offers?.length || 0} Active Offers
              </p>
            </div>
          </div>

          {/* Social Links */}
          <div className="flex items-center gap-2 shrink-0">
            {brand.website_url && (
              <a
                href={brand.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-vybhz-bg hover:bg-vybhz-mist border border-vybhz-line text-vybhz-ink transition flex items-center gap-1.5 text-xs font-semibold"
              >
                <Globe className="w-4 h-4 text-vybhz-purple" />
                <span className="hidden sm:inline">Website</span>
              </a>
            )}
            {brand.instagram_handle && (
              <a
                href={`https://instagram.com/${brand.instagram_handle.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-vybhz-bg hover:bg-vybhz-mist border border-vybhz-line text-vybhz-ink transition flex items-center gap-1.5 text-xs font-semibold"
              >
                <Instagram className="w-4 h-4 text-vybhz-purple" />
                <span className="hidden sm:inline">Instagram</span>
              </a>
            )}
          </div>
        </div>

        {brand.description && (
          <div className="bg-white rounded-2xl border border-vybhz-line p-6 text-xs sm:text-sm text-vybhz-slate leading-relaxed shadow-2xs">
            {brand.description}
          </div>
        )}

        {/* Active Offers Section */}
        {brand.offers && brand.offers.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-vybhz-ink flex items-center gap-2">
              <Tag className="w-5 h-5 text-vybhz-purple" />
              <span>Active Offers from {brand.brand_name}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {brand.offers.map((offer) => {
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
                    className="bg-white rounded-2xl border border-vybhz-line hover:border-vybhz-purple/40 overflow-hidden shadow-2xs hover:shadow-md transition cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="relative h-36 w-full overflow-hidden bg-vybhz-bg">
                      <img
                        src={offer.banner_url || 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800'}
                        alt={offer.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-vybhz-yellow text-vybhz-ink font-extrabold text-xs shadow">
                        {discountText}
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <h3 className="text-sm font-bold text-vybhz-ink group-hover:text-vybhz-purple transition line-clamp-2">
                        {offer.title}
                      </h3>
                      {offer.short_description && (
                        <p className="text-xs text-vybhz-slate line-clamp-2">{offer.short_description}</p>
                      )}
                      <div className="pt-2 border-t border-vybhz-line flex items-center justify-between text-xs text-vybhz-purple font-bold">
                        <span>Get Coupon</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Showroom Directory */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-vybhz-ink flex items-center gap-2">
            <Store className="w-5 h-5 text-vybhz-purple" />
            <span>Showroom Branches ({brand.stores?.length || 0})</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {brand.stores?.map((store) => {
              const mapsUrl =
                store.map_url ||
                (store.latitude && store.longitude
                  ? `https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${store.name} ${store.address} ${store.city}`
                    )}`);

              return (
                <div
                  key={store.id}
                  className="bg-white rounded-2xl border border-vybhz-line p-5 space-y-3 shadow-2xs flex flex-col justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-vybhz-purple">{store.city}</span>
                      <span className="text-[10px] font-mono text-vybhz-slate">{store.store_code}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-vybhz-ink">{store.name}</h3>
                    <p className="text-xs text-vybhz-slate">{store.address}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-vybhz-slate pt-2 border-t border-vybhz-line">
                    {store.phone && (
                      <a href={`tel:${store.phone}`} className="flex items-center gap-1 text-vybhz-ink hover:text-vybhz-purple">
                        <Phone className="w-3.5 h-3.5 text-vybhz-purple" />
                        <span>{store.phone}</span>
                      </a>
                    )}
                    {store.opening_time && (
                      <div className="flex items-center gap-1 text-vybhz-slate">
                        <Clock className="w-3.5 h-3.5 text-vybhz-purple" />
                        <span>{store.opening_time} - {store.closing_time}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-vybhz-mist hover:bg-vybhz-purple hover:text-white text-xs font-semibold text-vybhz-purple transition"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Directions</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      </div>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
