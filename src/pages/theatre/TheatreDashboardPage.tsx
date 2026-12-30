import React, { useState, useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  getTheatreDashboardStats,
  getTheatreBookings,
  getTheatreShowtimes,
  TheatreDashboardStats,
  TheatreBookingItem,
  TheatreShowtimeItem,
  TheatrePartnerProfile,
} from "@/api/theatre.api";
import {
  Ticket,
  DollarSign,
  Building2,
  Calendar,
  AlertCircle,
  TrendingUp,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Clock,
  QrCode,
  FileText,
  ShieldAlert,
  Wifi,
  Activity,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function TheatreDashboardPage() {
  const { profile } = useOutletContext<{ profile: TheatrePartnerProfile | null }>();
  const [stats, setStats] = useState<TheatreDashboardStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<TheatreBookingItem[]>([]);
  const [upcomingShows, setUpcomingShows] = useState<TheatreShowtimeItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [s, b, sh] = await Promise.all([
          getTheatreDashboardStats(),
          getTheatreBookings({ limit: 5 }),
          getTheatreShowtimes({ upcoming_only: true, limit: 5 }),
        ]);
        setStats(s);
        setRecentBookings(b || []);
        setUpcomingShows(sh || []);
      } catch (err) {
        console.error("Dashboard error", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-vybhz-purple" />
      </div>
    );
  }

  const grossRupees = ((stats?.gross_revenue_paise || 0) / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });
  const commissionDueRupees = ((stats?.commission_outstanding_paise || 0) / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Welcome, {profile?.chain?.name || profile?.user.name}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time box office performance, customer admissions, and commission ledger for your multiplex locations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-semibold px-3 py-1 bg-slate-50 text-slate-800">
            {profile?.access_level === "CHAIN_ADMIN" ? "Chain Administrator" : "Multiplex Manager"}
          </Badge>
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold px-3 py-1">
            Brand Workspace Active
          </Badge>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Box Office or Gate Status */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              {stats?.can_view_finances !== false ? "Gross Box Office" : "Gate Terminal"}
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {stats?.can_view_finances !== false ? `₹${grossRupees}` : "Online & Active"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats?.can_view_finances !== false
              ? "Direct customer ticket volume"
              : "Box office admission desk"}
          </div>
        </div>

        {/* Tickets Sold */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Admissions Sold</span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Ticket className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {(stats?.total_tickets || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Across {stats?.total_bookings || 0} confirmed orders
          </div>
        </div>

        {/* Screens & Shows */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Screens & Network Reach</span>
            <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{stats?.screens_count || 0} Screens</div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-indigo-700">
              {stats?.states_count || 1} {stats?.states_count === 1 ? "State" : "States"}
            </span>
            <span>&bull;</span>
            <span>{stats?.venues_count || profile?.venues_count || 1} Theatres</span>
            <span>&bull;</span>
            <span>{stats?.upcoming_showtimes_count || 0} shows</span>
          </div>
        </div>

        {/* Commission Due or Gate Queue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              {stats?.can_view_finances !== false ? "Platform Commission Due" : "Access Level"}
            </span>
            <div className="p-2 rounded-lg bg-orange-50 text-orange-600">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {stats?.can_view_finances !== false ? `₹${commissionDueRupees}` : "Box Office"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats?.can_view_finances !== false
              ? "Net post-pay platform fee balance"
              : "Financial ledger restricted"}
          </div>
        </div>
      </div>

      {/* Payment Health Queues (Spec Section 4) */}
      {stats?.can_view_finances !== false && stats?.payment_queues && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                Confirmed Transactions
              </span>
              <div className="text-lg font-black text-emerald-950 mt-0.5">
                {stats.payment_queues.confirmed.count} Bookings
              </div>
            </div>
            <div className="text-right font-black text-sm text-emerald-800">
              ₹{((stats.payment_queues.confirmed.paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                Pending Reconciliation
              </span>
              <div className="text-lg font-black text-amber-950 mt-0.5">
                {stats.payment_queues.pending.count} In-Flight
              </div>
            </div>
            <div className="text-right font-black text-sm text-amber-800">
              ₹{((stats.payment_queues.pending.paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
                Cancelled / Failed
              </span>
              <div className="text-lg font-black text-rose-950 mt-0.5">
                {stats.payment_queues.cancelled.count} Cancelled
              </div>
            </div>
            <div className="text-right font-black text-sm text-rose-800">
              ₹{((stats.payment_queues.cancelled.paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </div>
          </div>
        </div>
      )}

      {/* Exception Banner if any open exceptions exist */}
      {(stats?.open_exceptions_count || 0) > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-900 font-medium">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              You have <strong>{stats?.open_exceptions_count}</strong> unresolved reconciliation{" "}
              {stats?.open_exceptions_count === 1 ? "exception" : "exceptions"} flagged for your locations.
            </span>
          </div>
          <Link
            to="/theatre/exceptions"
            className="font-bold text-amber-900 hover:underline flex items-center gap-1 shrink-0"
          >
            Review Audit Discrepancies <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Real-time Integration & POS Sync Status Widget (Spec Section 4 & 13) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <Wifi className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-xs sm:text-sm">
                {stats?.sync_health?.provider_name || "Cinema Ticketing POS Gateway"}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                {stats?.sync_health?.status || "HEALTHY"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Source of Truth: <strong className="text-slate-700">{stats?.sync_health?.authoritative_source || "CINEMA_POS"}</strong> • Channel: <span className="font-mono">{stats?.sync_health?.channel || "DIRECT_POS_INTEGRATION"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Last Synced</div>
            <div className="font-semibold text-slate-800">
              {stats?.sync_health?.last_sync_at
                ? new Date(stats.sync_health.last_sync_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : "Active"}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Sync Latency</div>
            <div className="font-bold text-emerald-600">
              {stats?.sync_health?.sync_lag_seconds ? `${stats.sync_health.sync_lag_seconds}s` : "< 30s"}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Operations Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/theatre/validate"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-vybhz-purple hover:shadow-md transition flex items-center gap-3.5 group"
        >
          <div className="p-3 rounded-xl bg-orange-50 text-vybhz-purple group-hover:bg-vybhz-purple group-hover:text-white transition">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900 group-hover:text-vybhz-purple">
              Gate QR Validator
            </div>
            <div className="text-xs text-slate-500">Scan customer tickets & verify admission</div>
          </div>
        </Link>

        <Link
          to="/theatre/invoices"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-vybhz-purple hover:shadow-md transition flex items-center gap-3.5 group"
        >
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-700">
              Commission Statements
            </div>
            <div className="text-xs text-slate-500">Download invoices & submit bank remittance</div>
          </div>
        </Link>

        <Link
          to="/theatre/venues"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-vybhz-purple hover:shadow-md transition flex items-center gap-3.5 group"
        >
          <div className="p-3 rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900 group-hover:text-blue-700">
              Multiplex Locations
            </div>
            <div className="text-xs text-slate-500">Manage screens, auditoriums & terms</div>
          </div>
        </Link>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Customer Bookings */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-vybhz-purple" />
              Recent Admissions
            </h2>
            <Link
              to="/theatre/bookings"
              className="text-xs font-semibold text-vybhz-purple hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No bookings recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentBookings.map((b) => (
                <div key={b.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition">
                  <div>
                    <div className="font-bold text-xs text-slate-900">{b.movie_title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {b.venue_name} • {b.screen_name} • {b.quantity} {b.quantity === 1 ? "seat" : "seats"}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">{b.ref_code}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">
                      ₹{((b.total_paise || 0) / 100).toFixed(0)}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
                      <CheckCircle2 className="w-3 h-3" /> CONFIRMED
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Showtimes */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-vybhz-purple" />
              Upcoming Showtimes
            </h2>
            <Link
              to="/theatre/showtimes"
              className="text-xs font-semibold text-vybhz-purple hover:underline flex items-center gap-1"
            >
              View schedule <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingShows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No scheduled shows found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingShows.map((sh) => (
                <div key={sh.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition">
                  <div>
                    <div className="font-bold text-xs text-slate-900">{sh.movie.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {sh.venue.name} • {sh.screen.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {sh.movie.language} • {sh.movie.certificate}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">
                      {new Date(sh.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {new Date(sh.starts_at).toDateString() === new Date().toDateString() ? (
                        <span className="text-vybhz-purple font-bold">Today</span>
                      ) : (
                        new Date(sh.starts_at).toLocaleDateString([], { month: "short", day: "numeric" })
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

