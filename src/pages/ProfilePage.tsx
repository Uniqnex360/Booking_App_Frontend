import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getWishlist,
  removeFromWishlist,
  type WishlistItem,
} from "@/utils/wishlist";
import { getWishlistApi, removeFromWishlistApi } from "@/api/wishlist.api";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/common/Loader";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { getBookings, linkGuestBookings } from "@/api/booking.api";
import { getExtendedProfile, updateProfile } from "@/api/profile.api";
import type { Booking } from "@/types/booking.types";
import type {
  ExtendedProfile,
  Gender,
  ProfileUpdatePayload,
} from "@/types/profile.types";
import {
  ChevronRight,
  User,
  Heart,
  LogOut,
  X,
  Pencil,
  Check,
  Ticket,
  Loader2,
  Trash2,
  Film,
  Building2,
  LayoutDashboard,
  Calendar as CalendarIcon,
  HelpCircle,
  QrCode,
  MapPin,
  Mail,
  Phone,
  ArrowRight,
} from "lucide-react";
import { isUpcoming, formatISTDateTime } from "@/utils/dateFormatter";
import { toast } from "sonner";
import { LoadingPage } from "./LoadingPage";
import { BookingCard } from "./BookingCard";

type Tab = "profile" | "orders" | "saved";

const GENDER_OPTIONS: { label: string; value: Gender }[] = [
  { label: "Woman", value: "Female" },
  { label: "Man", value: "Male" },
  { label: "Other", value: "Other" },
  { label: "Prefer not to say", value: "Prefer not to say" },
];

export default function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading, signOut, refreshUser } = useAuth() as any;

  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "orders") return "orders";
    if (tabParam === "saved" || tabParam === "wishlist") return "saved";
    return "profile";
  });

  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "orders") {
      setActiveTab("orders");
    } else if (tabParam === "saved" || tabParam === "wishlist") {
      setActiveTab("saved");
    } else if (tabParam === "profile") {
      setActiveTab("profile");
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    const loadWishlist = async () => {
      if (user) {
        try {
          const items = await getWishlistApi();
          if (!cancelled) setWishlist(items);
          return;
        } catch {
          // fall back to localStorage if API unavailable
        }
      }
      if (!cancelled) setWishlist(getWishlist());
    };
    loadWishlist();
    const handleWishlistChange = () => {
      loadWishlist();
    };
    window.addEventListener("wishlist-updated", handleWishlistChange);
    return () => {
      cancelled = true;
      window.removeEventListener("wishlist-updated", handleWishlistChange);
    };
  }, [user?.id]);

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);

  const handleRemoveWishlist = async (
    id: string,
    title: string,
    itemType: "MOVIE" | "EVENT" = "MOVIE",
  ) => {
    if (user) {
      try {
        await removeFromWishlistApi(itemType, id);
        setWishlist((prev) => prev.filter((i) => i.id !== id));
        toast.success('Removed "' + title + '" from Wishlist');
        return;
      } catch {
        toast.error("Failed to remove from wishlist");
        return;
      }
    }
    removeFromWishlist(id);
    toast.success('Removed "' + title + '" from Wishlist');
  };
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [ticketFilter, setTicketFilter] = useState<"upcoming" | "past">("upcoming");
  const [qrBooking, setQrBooking] = useState<Booking | null>(null);

  const [profile, setProfile] = useState<ExtendedProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [bio, setBio] = useState("");

  const maxDobDateStr = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 13);
    return d.toISOString().split("T")[0];
  }, []);

  const minDobDateStr = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 120);
    return d.toISOString().split("T")[0];
  }, []);

  useEffect(() => {
    if (!user) return;
    const isDefaultPhoneUser = user.full_name === "Phone User";
    const rawName = isDefaultPhoneUser ? "" : (user.full_name || "");
    const parts = rawName.trim().split(/\s+/).filter(Boolean);
    setFirstName(parts[0] || "");
    setLastName(parts.slice(1).join(" ") || "");
    setPhone(user.phone || "");
    setEmail(user.email || "");
  }, [user]);

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        const data = await getExtendedProfile();
        if (isMounted) {
          setProfile(data);
          setDateOfBirth(
            data.date_of_birth ? data.date_of_birth.slice(0, 10) : "",
          );
          setGender(data.gender || "");
          setPreferredLanguage(data.preferred_language || "en");
          setBio(data.bio || "");
          if (data.full_name) {
            const rawName = data.full_name === "Phone User" ? "" : data.full_name;
            const parts = rawName.trim().split(/\s+/).filter(Boolean);
            setFirstName(parts[0] || "");
            setLastName(parts.slice(1).join(" ") || "");
          }
          if (data.phone) {
            setPhone(data.phone);
          }
          if (data.email) {
            setEmail(data.email);
          }
        }
      } catch {
        if (isMounted) setProfile(null);
      } finally {
        if (isMounted) setProfileLoading(false);
      }
    };

    if (user) load();

    return () => {
      isMounted = false; 
    };
  }, [user]);

  const fetchBookings = useCallback(async () => {
    try {
      await linkGuestBookings().catch(() => {});
      const data = await getBookings();
      setBookings(data);
    } catch {
      setBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchBookings();
    }
  }, [user, fetchBookings]);

  if (loading || !user) {
    return <LoadingPage showFooter={false} />;
  }

  const upcoming = bookings.filter(
    (b) =>
      (b.status === "CONFIRMED" || b.status === "HELD") &&
      (b.ends_at ? isUpcoming(b.ends_at) : isUpcoming(b.starts_at ?? b.booking_date)),
  );
  const past = bookings.filter((b) => !upcoming.some((u) => u.id === b.id));

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const validateForm = (): boolean => {
    const cleanFirstName = firstName.trim();
    if (!cleanFirstName) {
      toast.error("First name is required.");
      return false;
    }
    if (cleanFirstName.length < 2) {
      toast.error("First name must be at least 2 characters.");
      return false;
    }
    if (!/^[a-zA-Z\s'-]+$/.test(cleanFirstName)) {
      toast.error("First name should only contain letters.");
      return false;
    }

    const cleanLastName = lastName.trim();
    if (cleanLastName && !/^[a-zA-Z\s'-]+$/.test(cleanLastName)) {
      toast.error("Last name should only contain letters.");
      return false;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Email address is required.");
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      toast.error("Please enter a valid email address.");
      return false;
    }

    const cleanPhone = phone.trim();
    if (cleanPhone) {
      const phoneDigits = cleanPhone.replace(/[\s-]/g, "");
      const phoneRegex = /^(\+?\d{1,3})?[6-9]\d{9}$/;
      if (!phoneRegex.test(phoneDigits)) {
        toast.error("Please enter a valid 10-digit mobile number.");
        return false;
      }
    }

    if (dateOfBirth) {
      const selectedDate = new Date(dateOfBirth);
      const today = new Date();
      const minAgeDate = new Date();
      minAgeDate.setFullYear(today.getFullYear() - 13);
      const maxAgeDate = new Date();
      maxAgeDate.setFullYear(today.getFullYear() - 120);

      if (selectedDate > today) {
        toast.error("Date of birth cannot be a future date.");
        return false;
      }
      if (selectedDate > minAgeDate) {
        toast.error("You must be at least 13 years old.");
        return false;
      }
      if (selectedDate < maxAgeDate) {
        toast.error("Please enter a valid date of birth.");
        return false;
      }
    }

    if (bio.trim().length > 250) {
      toast.error("Bio cannot exceed 250 characters.");
      return false;
    }

    return true;
  };

  const handleSaveProfile = async () => {
    if (!validateForm()) return;

    const full_name = `${firstName.trim()} ${lastName.trim()}`.trim();

    const payload: ProfileUpdatePayload & {
      full_name?: string;
      email?: string;
      phone?: string;
    } = {
      full_name,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      date_of_birth: dateOfBirth || undefined,
      gender: gender || undefined,
      preferred_language: preferredLanguage || undefined,
      bio: bio.trim() || undefined,
    };

    setSaving(true);
    try {
      const updated = await updateProfile(payload as any);

      setProfile(updated);
      if (updated.date_of_birth) {
        setDateOfBirth(updated.date_of_birth.slice(0, 10));
      }
      setGender(updated.gender || "");
      setPreferredLanguage(updated.preferred_language || "en");
      setBio(updated.bio || "");

      if (updated.full_name) {
        const rawName = updated.full_name === "Phone User" ? "" : updated.full_name;
        const parts = rawName.trim().split(/\s+/).filter(Boolean);
        setFirstName(parts[0] || "");
        setLastName(parts.slice(1).join(" ") || "");
      }
      if (updated.phone) {
        setPhone(updated.phone);
      }
      if (updated.email) {
        setEmail(updated.email);
      }

      setEditingPhone(false);
      setEditingEmail(false);

      if (typeof refreshUser === "function") {
        await refreshUser();
      }

      toast.success("Profile updated successfully!");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update profile";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const currentFullName = (user?.full_name || profile?.full_name || "").trim();
  const newFullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const displayName =
    newFullName ||
    (user.full_name && user.full_name !== "Phone User" ? user.full_name : "Vybhz User");
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() || "")
    .join("") || "V";

  const hasChanges =
    currentFullName !== newFullName ||
    phone.trim() !== (user?.phone || profile?.phone || "") ||
    email.trim() !== (user?.email || profile?.email || "") ||
    (dateOfBirth || "") !== (profile?.date_of_birth?.slice(0, 10) || "") ||
    (gender || "") !== (profile?.gender || "") ||
    (preferredLanguage || "") !== (profile?.preferred_language || "en") ||
    (bio || "") !== (profile?.bio || "");

  const displayedTickets = ticketFilter === "upcoming" ? upcoming : past;

  return (
    <div className="min-h-screen bg-vybhz-bg text-vybhz-ink font-sans pb-20 md:pb-0">
      <Header />

      <main className="mx-auto max-w-[1200px] w-full px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16 flex flex-col lg:flex-row gap-6">
        <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-vybhz-line shadow-sm overflow-hidden h-fit">
          <div className="p-5 flex items-center justify-between border-b border-vybhz-line">
            <h2 className="text-lg font-extrabold text-vybhz-ink">My Account</h2>
            <button
              className="text-vybhz-slate hover:text-vybhz-ink transition lg:hidden cursor-pointer"
              onClick={() => navigate("/")}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
          <nav className="flex flex-col py-2">
            <SidebarItem
              icon={Ticket}
              label="My Tickets"
              active={activeTab === "orders"}
              onClick={() => handleTabChange("orders")}
            />
            <SidebarItem
              icon={Heart}
              label="Saved Events"
              active={activeTab === "saved"}
              onClick={() => handleTabChange("saved")}
            />
            <SidebarItem
              icon={User}
              label="Profile"
              active={activeTab === "profile"}
              onClick={() => handleTabChange("profile")}
            />
            <SidebarItem
              icon={HelpCircle}
              label="Support"
              onClick={() => navigate("/support")}
            />
            {user?.role === "THEATRE_PARTNER" && (
              <SidebarItem
                icon={Building2}
                label="Theatre Partner Portal"
                onClick={() => navigate("/theatre/dashboard")}
              />
            )}
            {user?.role === "PARTNER" && (
              <SidebarItem
                icon={LayoutDashboard}
                label="Partner Dashboard"
                onClick={() => navigate("/partner/dashboard")}
              />
            )}
            {(user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") && (
              <SidebarItem
                icon={LayoutDashboard}
                label="Admin Portal"
                onClick={() => navigate("/admin")}
              />
            )}
            <div className="my-2 border-t border-vybhz-line mx-4" />
            <Link
              to="/delete-account"
              className="flex items-center gap-4 px-6 py-3 text-rose-600 hover:bg-rose-50 transition text-sm font-medium w-full text-left"
            >
              <Trash2 size={18} />
              Delete Account
            </Link>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-4 px-6 py-3 text-vybhz-slate hover:bg-vybhz-bg hover:text-vybhz-ink transition text-sm font-medium w-full text-left cursor-pointer"
            >
              <LogOut size={18} />
              Log Out
            </button>
          </nav>
        </aside>

        <div className="flex-1 bg-white rounded-2xl border border-vybhz-line shadow-sm p-5 sm:p-8 min-h-[560px]">
          {activeTab === "profile" && (
            <div className="animate-in fade-in duration-300">
              {profileLoading ? (
                <div className="flex justify-center py-20">
                  <Loader className="h-6 w-6" />
                </div>
              ) : (
                <>
                  {/* Profile Summary Header (matches 8. User account / profile) */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-8 mb-8 border-b border-vybhz-line">
                    <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-vybhz-purple text-white flex items-center justify-center overflow-hidden shrink-0 shadow-sm text-2xl sm:text-3xl font-extrabold">
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-vybhz-ink truncate">
                        {displayName}
                      </h1>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-vybhz-slate">
                        {email && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-vybhz-purple shrink-0" />
                            <span>{email}</span>
                          </span>
                        )}
                        {phone && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-vybhz-purple shrink-0" />
                            <span>{phone}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Saved Events Preview (from wishlist) */}
                  <div className="mb-10">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-extrabold text-vybhz-ink">
                        Saved Events ({wishlist.length})
                      </h2>
                      {wishlist.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleTabChange("saved")}
                          className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-vybhz-purple hover:text-vybhz-pink transition cursor-pointer"
                        >
                          <span>See all</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {wishlist.length === 0 ? (
                      <div className="rounded-xl border border-vybhz-line bg-vybhz-bg p-4 text-xs sm:text-sm text-vybhz-slate flex items-center justify-between gap-3">
                        <span>No saved movies or events yet.</span>
                        <Link
                          to="/events"
                          className="text-vybhz-purple font-semibold hover:underline shrink-0"
                        >
                          Explore Events
                        </Link>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {wishlist.slice(0, 3).map((item) => (
                          <Link
                            key={item.id}
                            to={item.link}
                            className="group rounded-xl border border-vybhz-line bg-white overflow-hidden hover:shadow-md transition"
                          >
                            <div className="aspect-[16/9] bg-vybhz-bg overflow-hidden">
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.title}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-vybhz-slate/40">
                                  <Film className="h-8 w-8" />
                                </div>
                              )}
                            </div>
                            <div className="p-3">
                              <p className="text-sm font-bold text-vybhz-ink line-clamp-1 group-hover:text-vybhz-purple transition">
                                {item.title}
                              </p>
                              <p className="text-xs text-vybhz-slate mt-0.5 line-clamp-1">
                                {item.subtitle || item.type}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mb-10">
                    <h2 className="text-xl font-bold text-gray-900 mb-6">
                      Account Details
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-sm font-medium text-gray-600">
                            Mobile Number
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditingPhone((v) => !v)}
                            className="text-xs font-semibold text-vybhz-purple flex items-center gap-1 hover:underline"
                          >
                            <Pencil size={12} />
                            {editingPhone ? "Cancel" : "Edit"}
                          </button>
                        </div>
                        <div className="border border-gray-200 rounded-lg p-3.5 bg-gray-50 flex justify-between items-center gap-2">
                          {editingPhone ? (
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              className="w-full bg-transparent outline-none text-sm font-medium text-gray-800"
                              placeholder="+91 9876543210"
                            />
                          ) : (
                            <span className="text-gray-800 text-sm font-medium">
                              {phone || "Not provided"}
                            </span>
                          )}
                          {!editingPhone && !!phone && (
                            <Check
                              size={18}
                              className="text-green-500 shrink-0"
                            />
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-sm font-medium text-gray-600">
                            Email Address
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditingEmail((v) => !v)}
                            className="text-xs font-semibold text-vybhz-purple flex items-center gap-1 hover:underline"
                          >
                            <Pencil size={12} />
                            {editingEmail ? "Cancel" : "Edit"}
                          </button>
                        </div>
                        <div className="border border-gray-200 rounded-lg p-3.5 bg-gray-50 flex justify-between items-center gap-2">
                          {editingEmail ? (
                            <input
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="w-full bg-transparent outline-none text-sm font-medium text-gray-800"
                            />
                          ) : (
                            <span className="text-gray-800 text-sm font-medium">
                              {email}
                            </span>
                          )}
                          {!editingEmail && !!email && (
                            <Check
                              size={18}
                              className="text-green-500 shrink-0"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mb-8">
                    <h2 className="text-xl font-bold text-gray-900 mb-6">
                      Personal Details
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">
                          First Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="First Name"
                          className="w-full border border-gray-200 rounded-lg p-3.5 text-gray-800 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-vybhz-purple/30 focus:border-vybhz-purple"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">
                          Last Name
                        </label>
                        <input
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Last Name"
                          className="w-full border border-gray-200 rounded-lg p-3.5 text-gray-800 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-vybhz-purple/30 focus:border-vybhz-purple"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-medium text-gray-600">
                            Birthday (Optional)
                          </label>
                          <span className="text-xs text-gray-400">Min. 13 years old</span>
                        </div>
                        <div className="relative">
                          <input
                            type="date"
                            min={minDobDateStr}
                            max={maxDobDateStr}
                            value={dateOfBirth}
                            onChange={(e) => setDateOfBirth(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg p-3.5 text-gray-800 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-vybhz-purple/30 focus:border-vybhz-purple"
                          />
                          <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">
                          Identity (Optional)
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {GENDER_OPTIONS.map((opt) => {
                            const active = gender === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  setGender(active ? "" : opt.value)
                                }
                                className={`px-4 py-2 rounded-lg text-sm font-semibold border transition ${
                                  active
                                    ? "border-vybhz-purple text-vybhz-purple bg-vybhz-purple/5"
                                    : "border-gray-200 text-gray-600 hover:border-gray-300 bg-white"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-2">
                          Preferred Language
                        </label>
                        <select
                          value={preferredLanguage}
                          onChange={(e) => setPreferredLanguage(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg p-3.5 text-gray-800 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-vybhz-purple/30 focus:border-vybhz-purple"
                        >
                          <option value="en">English</option>
                          <option value="ml">Malayalam</option>
                          <option value="ta">Tamil</option>
                          <option value="hi">Hindi</option>
                          <option value="te">Telugu</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="block text-sm font-medium text-gray-600">
                          Bio (Optional)
                        </label>
                        <span
                          className={`text-xs ${
                            bio.length > 250
                              ? "text-red-500 font-bold"
                              : "text-gray-400"
                          }`}
                        >
                          {bio.length}/250
                        </span>
                      </div>
                      <textarea
                        value={bio}
                        maxLength={250}
                        onChange={(e) => setBio(e.target.value)}
                        rows={3}
                        placeholder="A short bio about you"
                        className="w-full border border-gray-200 rounded-lg p-3.5 text-gray-800 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-vybhz-purple/30 focus:border-vybhz-purple resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      disabled={saving || !hasChanges}
                      onClick={handleSaveProfile}
                      className="bg-vybhz-purple hover:bg-vybhz-pink text-white font-semibold px-8 rounded-lg disabled:opacity-50 transition"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Saving…
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </Button>
                  </div>

                  <div className="mt-10 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-gray-500 text-center sm:text-left">
                      Looking to manage saved addresses or delete your account?
                    </p>
                    <Link
                      to="/profile/edit"
                      className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline flex items-center gap-1.5"
                    >
                      <Trash2 size={14} />
                      Manage Account & Deletion
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "orders" && (
            <div className="animate-in fade-in duration-300">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h2 className="text-2xl font-extrabold text-vybhz-ink">
                  My Tickets
                </h2>
                <div className="inline-flex rounded-full bg-vybhz-bg border border-vybhz-line p-1">
                  <button
                    type="button"
                    onClick={() => setTicketFilter("upcoming")}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      ticketFilter === "upcoming"
                        ? "bg-vybhz-purple text-white shadow-2xs"
                        : "text-vybhz-slate hover:text-vybhz-ink"
                    }`}
                  >
                    Upcoming ({upcoming.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketFilter("past")}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      ticketFilter === "past"
                        ? "bg-vybhz-purple text-white shadow-2xs"
                        : "text-vybhz-slate hover:text-vybhz-ink"
                    }`}
                  >
                    Past ({past.length})
                  </button>
                </div>
              </div>

              {bookingsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader className="h-6 w-6" />
                </div>
              ) : displayedTickets.length === 0 ? (
                <div className="rounded-2xl border border-vybhz-line bg-vybhz-bg py-16 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white border border-vybhz-line shadow-2xs">
                    <Ticket className="h-8 w-8 text-vybhz-purple" />
                  </div>
                  <h3 className="text-xl font-bold text-vybhz-ink">
                    No {ticketFilter} tickets
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-vybhz-slate">
                    {ticketFilter === "upcoming"
                      ? "You have no upcoming bookings right now."
                      : "You have no past bookings yet."}
                  </p>
                  <Button
                    asChild
                    className="mt-6 bg-vybhz-purple hover:bg-vybhz-pink rounded-xl"
                  >
                    <Link to="/">Explore Now</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedTickets.map((b: any) => {
                    const title = b.movie_title || b.title || "Booking";
                    const poster = b.poster_url || b.image_url;
                    const dateSource = b.starts_at || b.booking_date;
                    const venue = b.cinema_name || b.venue_name || b.venue || "";
                    const qty =
                      typeof b.quantity === "number" && b.quantity > 0
                        ? b.quantity
                        : b.seat_codes?.length || b.guests || 1;
                    return (
                      <div
                        key={b.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-vybhz-line bg-white hover:border-vybhz-purple/40 transition shadow-2xs"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="h-16 w-14 sm:h-20 sm:w-16 rounded-xl overflow-hidden bg-vybhz-bg border border-vybhz-line shrink-0 flex items-center justify-center">
                            {poster ? (
                              <img
                                src={poster}
                                alt={title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Ticket className="h-6 w-6 text-vybhz-purple/50" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm sm:text-base font-bold text-vybhz-ink truncate">
                              {title}
                            </h3>
                            {dateSource && (
                              <p className="text-xs font-medium text-vybhz-purple">
                                {formatISTDateTime(dateSource)}
                              </p>
                            )}
                            {venue && (
                              <p className="text-xs text-vybhz-slate truncate flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{venue}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-vybhz-line">
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20">
                            {qty} {qty === 1 ? "Ticket" : "Tickets"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQrBooking(b)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs font-bold transition cursor-pointer shadow-2xs"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>View QR</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Full Ticket Modal (with QR, Share, and Cancel) */}
              <Dialog
                open={Boolean(qrBooking)}
                onOpenChange={(open) => {
                  if (!open) setQrBooking(null);
                }}
              >
                <DialogContent className="max-w-[460px] p-0 bg-transparent border-0 shadow-none">
                  <DialogTitle className="sr-only">Ticket Details</DialogTitle>
                  <DialogDescription className="sr-only">
                    Full ticket with QR code, share, and cancellation options.
                  </DialogDescription>
                  {qrBooking && (
                    <BookingCard
                      booking={qrBooking}
                      past={ticketFilter === "past"}
                      onCancelled={() => {
                        setQrBooking(null);
                        fetchBookings();
                      }}
                    />
                  )}
                </DialogContent>
              </Dialog>
            </div>
          )}

          {activeTab === "saved" && (
            <div className="animate-in fade-in duration-300">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">
                    Your Wishlist
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Movies and events saved to your personal collection
                  </p>
                </div>
                {wishlist.length > 0 && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-vybhz-purple/10 text-vybhz-purple">
                    {wishlist.length} item{wishlist.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>

              {wishlist.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 py-16 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
                    <Heart className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">
                    Your Wishlist is Empty
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
                    Save movies and live events you are interested in to find
                    and book them quickly anytime.
                  </p>
                  <div className="flex items-center justify-center gap-3 mt-6">
                    <Button
                      asChild
                      className="bg-vybhz-purple hover:bg-vybhz-pink text-white"
                    >
                      <Link to="/movies">Explore Movies</Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="border-gray-300 text-gray-700 hover:bg-gray-100"
                    >
                      <Link to="/events">Explore Events</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="group flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-all"
                    >
                      <div className="relative aspect-[16/10] bg-gray-100 overflow-hidden">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-400">
                            <Film className="h-10 w-10" />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/75 text-white backdrop-blur-sm">
                            {item.type}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            handleRemoveWishlist(item.id, item.title, item.type)
                          }
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-500 hover:text-red-600 flex items-center justify-center shadow transition"
                          title="Remove from wishlist"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="p-4 flex flex-col flex-1 justify-between">
                        <div>
                          <h4 className="font-bold text-gray-900 line-clamp-1 group-hover:text-vybhz-purple transition">
                            {item.title}
                          </h4>
                          {item.subtitle && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-1">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                        <div className="mt-4 pt-3 border-t border-gray-100">
                          <Button
                            asChild
                            size="sm"
                            className="w-full bg-vybhz-purple hover:bg-vybhz-pink text-white text-xs font-semibold"
                          >
                            <Link to={item.link}>Book Now</Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ icon: Icon, label, active, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-between px-6 py-3.5 transition w-full text-left group ${
        active
          ? "bg-gray-50 border-r-4 border-vybhz-purple"
          : "hover:bg-gray-50 border-r-4 border-transparent"
      }`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`p-1.5 rounded-full ${
            active
              ? "text-vybhz-purple"
              : "text-gray-400 group-hover:text-gray-600"
          }`}
        >
          <Icon size={18} strokeWidth={active ? 2.5 : 2} />
        </div>
        <span
          className={`text-sm ${
            active
              ? "font-bold text-vybhz-purple"
              : "font-medium text-gray-600 group-hover:text-gray-900"
          }`}
        >
          {label}
        </span>
      </div>
      {active && <ChevronRight size={16} className="text-vybhz-purple" />}
    </button>
  );
}


