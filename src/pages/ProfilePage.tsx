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
  ListOrdered,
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
} from "lucide-react";
import {  isUpcoming } from "@/utils/dateFormatter";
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

  const hasChanges =
    currentFullName !== newFullName ||
    phone.trim() !== (user?.phone || profile?.phone || "") ||
    email.trim() !== (user?.email || profile?.email || "") ||
    (dateOfBirth || "") !== (profile?.date_of_birth?.slice(0, 10) || "") ||
    (gender || "") !== (profile?.gender || "") ||
    (preferredLanguage || "") !== (profile?.preferred_language || "en") ||
    (bio || "") !== (profile?.bio || "");

  return (
    <div className="min-h-screen bg-vybhz-mist font-sans">
      <Header />

      <main className="mx-auto max-w-[1200px] w-full px-4 pt-[calc(80px+env(safe-area-inset-top,0px))] lg:pt-[calc(136px+env(safe-area-inset-top,0px))] pb-16 flex flex-col lg:flex-row gap-6">
        <aside className="w-full lg:w-72 shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden h-fit">
          <div className="p-5 flex items-center justify-between border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">My Account</h2>
            <button
              className="text-gray-400 hover:text-gray-700 transition lg:hidden"
              onClick={() => navigate("/")}
            >
              <X size={20} />
            </button>
          </div>
          <nav className="flex flex-col py-2">
            <SidebarItem
              icon={User}
              label="Profile"
              active={activeTab === "profile"}
              onClick={() => handleTabChange("profile")}
            />
            <SidebarItem
              icon={ListOrdered}
              label="Your Orders"
              active={activeTab === "orders"}
              onClick={() => handleTabChange("orders")}
            />
            <SidebarItem
              icon={Heart}
              label="Your Wishlist"
              active={activeTab === "saved"}
              onClick={() => handleTabChange("saved")}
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
            <div className="my-2 border-t border-gray-100 mx-4" />
            <Link
              to="/profile/edit"
              className="flex items-center gap-4 px-6 py-3 text-red-600 hover:bg-red-50 transition text-sm font-medium w-full text-left"
            >
              <Trash2 size={18} />
              Delete Account
            </Link>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-4 px-6 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition text-sm font-medium w-full text-left"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </nav>
        </aside>

        <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-sm p-6 sm:p-10 min-h-[600px]">
          {activeTab === "profile" && (
            <div className="animate-in fade-in duration-300">
              {profileLoading ? (
                <div className="flex justify-center py-20">
                  <Loader className="h-6 w-6" />
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row items-center gap-6 mb-12">
                    <div className="h-28 w-28 rounded-full bg-gray-200 flex items-end justify-center overflow-hidden shrink-0 border border-gray-100 shadow-sm">
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={user.full_name || "Avatar"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-20 w-20 text-gray-400 translate-y-2" />
                      )}
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 text-center sm:text-left">
                      {newFullName || (user.full_name && user.full_name !== "Phone User" ? user.full_name : "User")}
                    </h1>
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
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h2 className="text-2xl font-extrabold text-vybhz-ink">
                  My Bookings
                </h2>
                {bookings.length > 0 && (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-vybhz-mist text-vybhz-purple border border-vybhz-purple/20">
                    {bookings.length} {bookings.length === 1 ? "Booking" : "Bookings"}
                  </span>
                )}
              </div>
              {bookingsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader className="h-6 w-6" />
                </div>
              ) : bookings.length === 0 ? (
                <div className="rounded-2xl border border-vybhz-line bg-vybhz-bg py-16 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white border border-vybhz-line shadow-2xs">
                    <Ticket className="h-8 w-8 text-vybhz-purple" />
                  </div>
                  <h3 className="text-xl font-bold text-vybhz-ink">
                    No bookings found
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-vybhz-slate">
                    Looks like you haven&apos;t booked anything yet.
                  </p>
                  <Button
                    asChild
                    className="mt-6 bg-vybhz-purple hover:bg-vybhz-pink rounded-xl"
                  >
                    <Link to="/">Explore Now</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-8">
                  {upcoming.length > 0 && (
                    <div>
                      <h3 className="mb-4 text-xs font-bold text-vybhz-purple uppercase tracking-wider">
                        Upcoming ({upcoming.length})
                      </h3>
                      <div className="grid gap-4">
                        {upcoming.map((b) => (
                          <BookingCard
                            key={b.id}
                            booking={b}
                            onCancelled={fetchBookings}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {past.length > 0 && (
                    <div>
                      <h3 className="mb-4 text-xs font-bold text-vybhz-slate uppercase tracking-wider">
                        Past ({past.length})
                      </h3>
                      <div className="grid gap-4">
                        {past.map((b) => (
                          <BookingCard
                            key={b.id}
                            booking={b}
                            past
                            onCancelled={fetchBookings}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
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


