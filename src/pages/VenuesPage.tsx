import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin } from 'lucide-react';
import { toast } from 'sonner';

import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getEventVenues, VenueItem } from '@/api/event.api';

export default function VenuesPage() {
  const [searchParams] = useSearchParams();
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const activeCity = searchParams.get('city') || 'Kochi';

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await getEventVenues(activeCity);
        setVenues(data);
      } catch (error) {
        toast.error('Failed to load venues');
      } finally {
        setLoading(false);
      }
    })();
  }, [activeCity]);

  const filteredVenues = venues.filter((v) =>
    v.venue_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (v.venue_address?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-vybhz-mist text-vybhz-ink pb-20 md:pb-0 font-sans">
      <Header />

      <main className="pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[104px] pb-20">
        <div className="mx-auto max-w-[1240px] px-4 mt-6 sm:mt-8">
          {/* Top Bar with Title and Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 sm:mb-8 gap-4">
            <h1 className="text-xl sm:text-2xl font-bold text-vybhz-ink tracking-tight">
              Venues For Events In {activeCity}
            </h1>

            <div className="flex items-center gap-3 w-full md:w-auto">
              {/* Search Bar */}
              <div className="relative w-full md:w-[320px]">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-vybhz-slate" />
                <input
                  type="text"
                  placeholder="Search by venues or area"
                  className="w-full bg-vybhz-surface border border-vybhz-line rounded-xl pl-10 pr-4 py-2.5 text-sm text-vybhz-ink focus:outline-none focus:border-vybhz-purple placeholder:text-vybhz-slate/70 shadow-xs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Venue Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-32 bg-vybhz-surface rounded-2xl border border-vybhz-line animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {filteredVenues.map((venue, idx) => (
                <div
                  key={idx}
                  className="bg-vybhz-surface p-5 rounded-2xl border border-vybhz-line shadow-xs flex gap-4 transition hover:border-vybhz-purple/40 hover:shadow-md"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-vybhz-mist text-vybhz-purple">
                    <MapPin className="h-5 w-5" />
                  </div>

                  <div className="flex flex-col min-w-0">
                    <h3 className="text-base font-bold text-vybhz-ink mb-1 leading-tight tracking-tight">
                      {venue.venue_name}: {venue.city}
                    </h3>
                    <p className="text-sm text-vybhz-slate leading-relaxed line-clamp-2">
                      {venue.venue_address || 'Address details not available'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && filteredVenues.length === 0 && (
            <div className="text-center py-20 bg-vybhz-surface rounded-2xl border border-vybhz-line">
              <p className="text-vybhz-slate">No venues found matching your search.</p>
            </div>
          )}
        </div>
      </main>

      {!loading && <Footer />}
    </div>
  );
}