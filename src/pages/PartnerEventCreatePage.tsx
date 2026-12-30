  import { useEffect, useState } from "react";
  import { useNavigate, Link } from "react-router-dom";
  import { useForm, useFieldArray, Controller } from "react-hook-form";
  import { zodResolver } from "@hookform/resolvers/zod";
  import { z } from "zod";
  import { motion, AnimatePresence } from "framer-motion";
  import { toast } from "sonner";

  import { Header } from "@/components/Header";
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { Label } from "@/components/ui/label";
  import { Textarea } from "@/components/ui/textarea";
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from "@/components/ui/select";
  import { createEvent, getActiveEventCategories } from "@/api/event.api";
  import { getMyPartnerProfile } from "@/api/partner.api";
  import type { EventCategory, EventCategoryRecord } from "@/types/event.types";
  import { ICON_MAP } from "@/pages/admin/EventCategoriesTab";
  import { LocationPicker } from "./LocationPicker";

  import {
    ArrowLeft,
    ArrowRight,
    Check,
    Plus,
    Trash2,
    Loader2,
    CalendarDays,
    Ticket,
    Image as ImageIcon,
    Store,
    Film,
    CalendarDays as CalendarIcon,
    Music,
    Mic,
    Trophy,
    Wrench,
    Drama,
    Palette,
    Sparkles,
    MapPin,
    Users,
    Utensils,
    ListOrdered,
    ArrowUp,
    ArrowDown,
    Copy,
    RotateCcw,
  } from "lucide-react";
  import { STANDARD_EVENT_TERMS, normalizeTermsToBullets } from "@/lib/eventTerms";
  import { fileToDataUrl } from "@/utils/fileToDataUrl";

  const categoryMeta: Record<
    string,
    { label: string; icon: any }
  > = {
    concert: { label: "Concert", icon: CalendarIcon },
    comedy: { label: "Comedy", icon: Mic },
    sports: { label: "Sports", icon: Trophy },
    workshop: { label: "Workshop", icon: Wrench },
    theatre: { label: "Theatre", icon: Drama },
    exhibition: { label: "Exhibition", icon: Palette },
    other: { label: "Other", icon: Sparkles },
  };

  const ticketSchema = z
    .object({
      name: z.string().min(2, "Tier name is required"),
      price_paise: z.coerce
        .number({ invalid_type_error: "Price must be a number" })
        .positive("Price must be positive")
        .min(1, "Price must be at least ₹1"),
      capacity: z
        .number()
        .int("Capacity must be a whole number")
        .min(1, "Capacity is required"),
      max_per_booking: z
        .number()
        .int("Must be a whole number")
        .min(1, "Required"),
    })
    .refine((data) => data.max_per_booking <= data.capacity, {
      message: "Max per booking cannot exceed total capacity",
      path: ["max_per_booking"],
    })
    .refine((data) => data.max_per_booking < data.capacity, {
      message:
        "Max per booking must be less than capacity so other guests can book",
      path: ["max_per_booking"],
    });

  const eventSchema = z
    .object({
      title: z.string().min(2, "Title must be at least 2 characters"),
      category: z.enum([
        "concert",
        "comedy",
        "sports",
        "workshop",
        "theatre",
        "exhibition",
        "other",
      ]),
      venue_name: z.string().min(2, "Venue name is required"),
      city: z.string().min(2, "City is required"),
      venue_address: z.string().min(5, "Full address is required"),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
      starts_at: z.string().min(1, "Start date is required"),
      ends_at: z.string().min(1, "End date is required"),
      poster_image_url: z.string().url("Must be a valid URL"),
      description: z.string().optional(),
      language: z.string().optional(),
      tags: z.array(z.string()).default([]),
      is_online: z.boolean().default(false),
      is_outdoor: z.boolean().default(false),
      is_fast_filling: z.boolean().default(false),
      is_must_attend: z.boolean().default(false),
      is_unmissable: z.boolean().default(false),
      is_kids_allowed: z.boolean().default(false),
      is_masterclass: z.boolean().default(false),
      is_new_year_party: z.boolean().default(false),
      layout_image_url: z.string().optional(),
      gallery_images: z.array(z.string()).default([]),
          artists: z
        .array(
          z.object({
            name: z.string().optional(),
            role: z.string().optional(),
            image_url: z.string().optional(),
          }),
        )
        .default([]),
      faqs: z
        .array(
          z.object({
            question: z.string().optional(),
            answer: z.string().optional(),
          }),
        )
        .default([]),
      terms_text: z.string().optional(),
      offline_promoter: z
        .object({
          name: z.string().optional(),
          contact: z.string().optional(),
          details: z.string().optional(),
        })
        .optional(),
      ticket_categories: z
        .array(ticketSchema)
        .min(1, "Add at least one ticket tier"),
    })
    .refine((data) => new Date(data.starts_at) > new Date(), {
      message: "Start date must be in the future",
      path: ["starts_at"],
    })
    .refine((data) => new Date(data.ends_at) > new Date(data.starts_at), {
      message: "End date must be after start date",
      path: ["ends_at"],
    });

  type EventFormData = z.infer<typeof eventSchema>;

  const steps = [
    { id: 1, label: "Event Details", icon: CalendarDays },
    { id: 2, label: "Poster & Description", icon: ImageIcon },
    { id: 3, label: "Ticket Tiers", icon: Ticket },
    { id: 4, label: "Artists & Info", icon: Users },
  ];

  export default function PartnerEventCreatePage() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    const [currentMin, setCurrentMin] = useState("");

    useEffect(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }, [step]);

    useEffect(() => {
      const updateMin = () => {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        setCurrentMin(now.toISOString().slice(0, 16));
      };

      updateMin();
      const interval = setInterval(updateMin, 60000);
      return () => clearInterval(interval);
    }, []);
    const {
      register,
      handleSubmit,
      control,
      trigger,
      watch,
      setValue,
      getValues,
      formState: { errors, touchedFields },
    } = useForm<EventFormData>({
      resolver: zodResolver(eventSchema),
      mode: "onChange",
      defaultValues: {
        tags: [],
        is_online: false,
        is_outdoor: false,
        is_fast_filling: false,
        is_must_attend: false,
        is_unmissable: false,
        is_kids_allowed: false,
        is_masterclass: false,
        is_new_year_party: false,
        artists: [],
        faqs: [],
        gallery_images: [],
        ticket_categories: [
          { name: "", price_paise: 0, capacity: 0, max_per_booking: 1 },
        ],
      },
    });

    const [dynamicCategories, setDynamicCategories] = useState<EventCategoryRecord[]>([]);
    const [bulletTerms, setBulletTerms] = useState<string[]>([]);
    const [newBulletText, setNewBulletText] = useState("");
    const [termsInputMode, setTermsInputMode] = useState<"bullets" | "raw">("bullets");

    const updateBullets = (newBullets: string[]) => {
      setBulletTerms(newBullets);
      setValue("terms_text", newBullets.join("\n"));
    };

    useEffect(() => {
      getMyPartnerProfile()
        .then((p) => {
          if (p) {
            const pType = String(p.partner_type || "").toLowerCase();
            if (["retail_chain", "boutique", "independent_showroom"].includes(pType)) {
              toast.error("Access Restricted", {
                description: "Fashion Showroom partner accounts cannot host live events.",
              });
              navigate("/partner/retail/dashboard", { replace: true });
            }
          }
        })
        .catch(() => {});

      getActiveEventCategories()
        .then((cats) => {
          const nonDining = (cats || []).filter(
            (c) => c.slug.toLowerCase() !== "dining" && c.is_active
          );
          if (nonDining.length > 0) {
            setDynamicCategories(nonDining);
          }
        })
        .catch((err) => console.error("Failed to load active event categories:", err));
    }, []);

    const {
      fields: ticketFields,
      append: appendTicket,
      remove: removeTicket,
    } = useFieldArray({
      control,
      name: "ticket_categories",
    });
    const {
      fields: artistFields,
      append: appendArtist,
      remove: removeArtist,
    } = useFieldArray({ control, name: "artists" });
    const {
      fields: faqFields,
      append: appendFaq,
      remove: removeFaq,
    } = useFieldArray({ control, name: "faqs" });
    const nextStep = async () => {
      const fieldsByStep: Record<number, (keyof EventFormData)[]> = {
        1: [
          "title",
          "category",
          "venue_name",
          "city",
          "venue_address",
          "starts_at",
          "ends_at",
        ],
        2: ["poster_image_url"],
        3: ["ticket_categories"],
        4: [],
      };

      const valid = await trigger(fieldsByStep[step], { shouldFocus: true });

      if (!valid && step === 3) {
        const tickets = getValues("ticket_categories");
        tickets.forEach((_, i) => {
          setValue(`ticket_categories.${i}.name`, tickets[i].name, {
            shouldTouch: true,
          });
          setValue(`ticket_categories.${i}.price_paise`, tickets[i].price_paise, {
            shouldTouch: true,
          });
          setValue(`ticket_categories.${i}.capacity`, tickets[i].capacity, {
            shouldTouch: true,
          });
          setValue(
            `ticket_categories.${i}.max_per_booking`,
            tickets[i].max_per_booking,
            { shouldTouch: true },
          );
        });
      }

      if (valid) setStep((s) => Math.min(s + 1, 4));
    };

    const prevStep = () => setStep((s) => Math.max(s - 1, 1));

    const onSubmit = async (data: EventFormData) => {
      setSubmitting(true);
      try {
        await createEvent({
          title: data.title,
          category: data.category,
          venue_name: data.venue_name,
          city: data.city,
          starts_at: new Date(data.starts_at).toISOString(),
          ends_at: new Date(data.ends_at).toISOString(),
          poster_image_url: data.poster_image_url,
          description: data.description || undefined,
          language: data.language || undefined,
          tags: data.tags || [],
          is_online: Boolean(data.is_online),
          is_outdoor: Boolean(data.is_outdoor),
          is_fast_filling: Boolean(data.is_fast_filling),
          is_must_attend: Boolean(data.is_must_attend),
          is_unmissable: Boolean(data.is_unmissable),
          venue_address: data.venue_address,
          latitude: data.latitude,
          longitude: data.longitude,
          is_kids_allowed: Boolean(data.is_kids_allowed),
          is_masterclass: Boolean(data.is_masterclass),
          layout_image_url: data.layout_image_url || undefined,
          gallery_images: data.gallery_images || [],
          artists: (data.artists || []).filter((a) => a.name?.trim()),
  faqs: (data.faqs || []).filter((f) => f.question?.trim() && f.answer?.trim()),
          terms_and_conditions: (data.terms_text || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          offline_promoter:
            data.offline_promoter &&
            (data.offline_promoter.name ||
              data.offline_promoter.contact ||
              data.offline_promoter.details)
              ? data.offline_promoter
              : undefined,
          is_new_year_party: Boolean(data.is_new_year_party),
          ticket_categories: data.ticket_categories.map((t) => ({
            ...t,
            price_paise: Math.round(t.price_paise * 100),
          })),
        });
        toast.success("Event created successfully!", {
          description: "It is now pending admin approval.",
        });
        navigate("/partner/dashboard");
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 403) {
          toast.error("Account not approved", {
            description:
              "Your partner account must be approved before hosting events.",
          });
          navigate("/partner/dashboard");
        } else {
          toast.error("Failed to create event", {
            description: "Please check your details and try again.",
          });
        }
      } finally {
        setSubmitting(false);
      }
    };
    const startsAt = watch("starts_at");
    const endsAt = watch("ends_at");

    useEffect(() => {
      if (startsAt || endsAt) {
        trigger(["starts_at", "ends_at"]);
      }
    }, [startsAt, endsAt, trigger]);
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />

        <div className="bg-gradient-to-b from-vybhz-mist to-background pt-28 sm:pt-36 lg:pt-40 pb-8">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <Link
              to="/partner/dashboard"
              className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-vybhz-pink"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
            </Link>
            <h1 className="font-serif text-4xl font-semibold text-slate-900">
              Create Event
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              List a new event for guests to discover and book.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Step indicator */}
          <div className="mb-8 flex items-center justify-between">
            {steps.map((s, i) => {
              const Icon = s.icon;
              const isActive = step === s.id;
              const isDone = step > s.id;
              return (
                <div key={s.id} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 transition-all ${
                        isActive
                          ? "border-vybhz-purple bg-vybhz-purple text-white"
                          : isDone
                            ? "border-vybhz-purple bg-vybhz-purple/5 text-vybhz-purple"
                            : "border-slate-200 bg-white text-slate-500"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        isActive ? "text-vybhz-purple" : "text-slate-500"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div
                      className={`mx-2 h-0.5 flex-1 rounded-full transition-all ${
                        step > s.id ? "bg-vybhz-purple" : "bg-border"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={(e) => e.preventDefault()}>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <AnimatePresence mode="wait">
                {/* Step 1: Event Details */}
                {step === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-5"
                  >
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Event Details
                    </h2>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Event Title *</Label>
                      <Input
                        placeholder="e.g. Sunset Jazz Festival"
                        className="h-11 rounded-xl"
                        {...register("title")}
                      />
                      {errors.title && (
                        <p className="text-xs text-rose-600">
                          {errors.title.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Category *</Label>
                      <Controller
                        control={control}
                        name="category"
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger className="h-11 rounded-xl">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                              {dynamicCategories.length > 0
                                ? dynamicCategories.map((cat) => {
                                    const IconComp = (cat.icon && ICON_MAP[cat.icon]) || Sparkles;
                                    return (
                                      <SelectItem key={cat.slug} value={cat.slug}>
                                        <span className="flex items-center gap-2">
                                          <IconComp className="h-4 w-4 text-vybhz-purple" />
                                          {cat.name}
                                        </span>
                                      </SelectItem>
                                    );
                                  })
                                : Object.entries(categoryMeta).map(([value, meta]) => {
                                    const Icon = meta.icon;
                                    return (
                                      <SelectItem key={value} value={value}>
                                        <span className="flex items-center gap-2">
                                          <Icon className="h-4 w-4 text-vybhz-purple" />
                                          {meta.label}
                                        </span>
                                      </SelectItem>
                                    );
                                  })}
                            </SelectContent>
                          </Select>
                        )}
                      />
                      {errors.category && (
                        <p className="text-xs text-rose-600">
                          {errors.category.message}
                        </p>
                      )}
                    </div>

                    <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Utensils className="h-4 w-4 text-amber-700" />
                        Hosting a restaurant or dining experience?
                      </span>
                      <Link
                        to="/partner/dining/new"
                        className="font-bold text-amber-800 hover:text-amber-950 underline flex items-center gap-1"
                      >
                        Host Dining &rarr;
                      </Link>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          Venue Name *
                        </Label>
                        <Input
                          placeholder="e.g. The Grand Hall"
                          className="h-11 rounded-xl"
                          {...register("venue_name")}
                        />
                        {errors.venue_name && (
                          <p className="text-xs text-rose-600">
                            {errors.venue_name.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-medium">City *</Label>
                        <Input
                          placeholder="e.g. Mumbai"
                          className="h-11 rounded-xl"
                          {...register("city")}
                        />
                        {errors.city && (
                          <p className="text-xs text-rose-600">
                            {errors.city.message}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Venue Address *
                      </Label>
                      <Input
                        placeholder="e.g. 123 Church Street, Next to Metro Station"
                        className="h-11 rounded-xl"
                        {...register("venue_address")}
                      />
                      {errors.venue_address && (
                        <p className="text-xs text-rose-600">
                          {errors.venue_address.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 pt-2">
                      <Label className="text-sm font-medium flex items-center gap-2">
                        <MapPin className="h-4 w-4" /> Exact Map Location
                      </Label>
                      <Controller
                        control={control}
                        name="latitude" // We use a controller to set lat/lng manually from the map
                        render={({ field: latField }) => (
                          <Controller
                            control={control}
                            name="longitude"
                            render={({ field: lngField }) => (
                              <LocationPicker
                                onLocationSelect={(lat, lng) => {
                                  latField.onChange(lat);
                                  lngField.onChange(lng);
                                }}
                              />
                            )}
                          />
                        )}
                      />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          Start Date & Time *
                        </Label>
                        <Input
                          type="datetime-local"
                          className={`h-11 rounded-xl ${
                            errors.starts_at
                              ? "border-destructive focus-visible:ring-destructive"
                              : ""
                          }`}
                          min={currentMin}
                          {...register("starts_at")}
                        />
                        {errors.starts_at && (
                          <p className="text-xs text-rose-600">
                            {errors.starts_at.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          End Date & Time *
                        </Label>
                        <Input
                          type="datetime-local"
                          className={`h-11 rounded-xl ${
                            errors.ends_at
                              ? "border-destructive focus-visible:ring-destructive"
                              : ""
                          }`}
                          min={startsAt || currentMin}
                          {...register("ends_at")}
                        />
                        {errors.ends_at && (
                          <p className="text-xs text-rose-600">
                            {errors.ends_at.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-5"
                  >
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Poster & Description
                    </h2>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Poster Image URL *
                      </Label>
                      <Input
                        placeholder="https://example.com/poster.jpg"
                        className="h-11 rounded-xl"
                        {...register("poster_image_url")}
                      />
                      {errors.poster_image_url && (
                        <p className="text-xs text-rose-600">
                          {errors.poster_image_url.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Description{" "}
                        <span className="text-slate-500">(optional)</span>
                      </Label>
                      <Textarea
                        placeholder="Tell guests what makes this event special..."
                        className="min-h-[120px] rounded-xl"
                        {...register("description")}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Language</Label>
                      <Controller
                        control={control}
                        name="language"
                        render={({ field }) => (
                          <Select
                            value={field.value || ""}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger className="h-11 rounded-xl">
                              <SelectValue placeholder="Select language (optional)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="english">English</SelectItem>
                              <SelectItem value="malayalam">Malayalam</SelectItem>
                              <SelectItem value="hindi">Hindi</SelectItem>
                              <SelectItem value="tamil">Tamil</SelectItem>
                              <SelectItem value="telugu">Telugu</SelectItem>
                              <SelectItem value="kannada">Kannada</SelectItem>
                              <SelectItem value="multi">Multilingual</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Tags</Label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: "outdoor", label: "Outdoor" },
                          { key: "fast_filling", label: "Fast Filling" },
                          { key: "must_attend", label: "Must Attend" },
                          { key: "unmissable", label: "Unmissable" },
                          { key: "kids_allowed", label: "Kids Allowed" },
                          { key: "masterclass", label: "Masterclass" },
                          { key: "new_year_party", label: "New Year Party" },
                        ].map((t) => {
                          const currentTags = watch("tags") || [];
                          const isSelected = currentTags.includes(t.key);
                          return (
                            <button
                              key={t.key}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setValue(
                                    "tags",
                                    currentTags.filter(
                                      (x: string) => x !== t.key,
                                    ),
                                  );
                                } else {
                                  setValue("tags", [...currentTags, t.key]);
                                }
                              }}
                              className={`px-3 py-1.5 text-xs rounded-full border transition-all ${
                                isSelected
                                  ? "bg-vybhz-purple text-white border-vybhz-purple shadow-sm font-semibold"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-vybhz-purple"
                              }`}
                            >
                              {isSelected ? "✓ " : "+ "}
                              {t.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Event Attributes & Flags
                      </Label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                        {[
                          { id: "is_online", label: "Online Event" },
                          { id: "is_outdoor", label: "Outdoor Event" },
                          { id: "is_fast_filling", label: "Fast Filling" },
                          { id: "is_must_attend", label: "Must Attend" },
                          { id: "is_unmissable", label: "Unmissable" },
                          { id: "is_kids_allowed", label: "Kids Allowed" },
                          { id: "is_masterclass", label: "Masterclass" },
                          { id: "is_new_year_party", label: "New Year Party" },
                        ].map((flag) => {
                          const checked = Boolean(watch(flag.id as any));
                          return (
                            <label
                              key={flag.id}
                              className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                                checked
                                  ? "bg-vybhz-mist border-vybhz-purple text-vybhz-purple font-medium"
                                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setValue(flag.id as any, e.target.checked)
                                }
                                className="rounded border-slate-300 text-vybhz-purple focus:ring-vybhz-purple"
                              />
                              <span>{flag.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Step 3: Ticket Tiers */}
                {step === 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-5"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif text-xl font-semibold text-slate-900">
                        Ticket Tiers
                      </h2>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          appendTicket({
                            name: "",
                            price_paise: 0,
                            capacity: 0,
                            max_per_booking: 1,
                          })
                        }
                        className="rounded-xl"
                      >
                        <Plus className="h-4 w-4" />
                        Add Tier
                      </Button>
                    </div>

                    {errors.ticket_categories?.root?.message && (
                      <p className="text-xs text-rose-600">
                        {errors.ticket_categories.root.message}
                      </p>
                    )}

                    <div className="space-y-4">
                      {ticketFields.map((field, i) => (
                        <div
                          key={field.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/20 p-4"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm font-semibold text-slate-900">
                              Tier {i + 1}
                            </span>
                            {ticketFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeTicket(i)}
                                className="h-8 w-8 text-rose-600 hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                              <Label className="text-xs font-medium">
                                Tier Name *
                              </Label>
                              <Input
                                placeholder="e.g. VIP, Early Bird"
                                className="h-10 rounded-xl"
                                {...register(
                                  `ticket_categories.${i}.name` as const,
                                )}
                              />
                              {errors.ticket_categories?.[i]?.name &&
                                touchedFields.ticket_categories?.[i]?.name && (
                                  <p className="text-xs text-rose-600">
                                    {errors.ticket_categories[i]?.name?.message}
                                  </p>
                                )}
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                Price (₹) *
                              </Label>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="85.00"
                                className="h-10 rounded-xl"
                                {...register(
                                  `ticket_categories.${i}.price_paise` as const,
                                  { valueAsNumber: true },
                                )}
                              />
                              {errors.ticket_categories?.[i]?.price_paise &&
                                touchedFields.ticket_categories?.[i]
                                  ?.price_paise && (
                                  <p className="text-xs text-rose-600">
                                    {
                                      errors.ticket_categories[i]?.price_paise
                                        ?.message
                                    }
                                  </p>
                                )}
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                Capacity *
                              </Label>
                              <Input
                                type="number"
                                placeholder="100"
                                className="h-10 rounded-xl"
                                {...register(
                                  `ticket_categories.${i}.capacity` as const,
                                  { valueAsNumber: true },
                                )}
                              />
                              {errors.ticket_categories?.[i]?.capacity &&
                                touchedFields.ticket_categories?.[i]
                                  ?.capacity && (
                                  <p className="text-xs text-rose-600">
                                    {
                                      errors.ticket_categories[i]?.capacity
                                        ?.message
                                    }
                                  </p>
                                )}
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                Max Per Booking *
                              </Label>
                              <Input
                                type="number"
                                placeholder="4"
                                className="h-10 rounded-xl"
                                {...register(
                                  `ticket_categories.${i}.max_per_booking` as const,
                                  { valueAsNumber: true },
                                )}
                              />
                              {errors.ticket_categories?.[i]?.max_per_booking &&
                                touchedFields.ticket_categories?.[i]
                                  ?.max_per_booking && (
                                  <p className="text-xs text-rose-600">
                                    {
                                      errors.ticket_categories[i]?.max_per_booking
                                        ?.message
                                    }
                                  </p>
                                )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
                {step === 4 && (
                  <motion.div
                    key="step4"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-8"
                  >
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Artists & Extra Info{" "}
                      <span className="text-sm text-slate-500">(optional)</span>
                    </h2>

                    {/* Artists */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">Artists</Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() =>
                            appendArtist({ name: "", role: "", image_url: "" })
                          }
                        >
                          <Plus className="h-4 w-4" /> Add Artist
                        </Button>
                      </div>
                      {artistFields.map((f, i) => {
                        const img = watch(`artists.${i}.image_url`);
                        return (
                          <div
                            key={f.id}
                            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                          >
                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100">
                              {img && (
                                <img
                                  src={img}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="grid flex-1 gap-2 sm:grid-cols-2">
                              <Input
                                placeholder="Artist name"
                                className="h-9 rounded-lg"
                                {...register(`artists.${i}.name` as const)}
                              />
                              <Input
                                placeholder="Role (Headliner)"
                                className="h-9 rounded-lg"
                                {...register(`artists.${i}.role` as const)}
                              />
                              <input
                                type="file"
                                accept="image/*"
                                className="text-xs sm:col-span-2"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setValue(
                                    `artists.${i}.image_url`,
                                    await fileToDataUrl(file, 300, 0.7),
                                  );
                                }}
                              />
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeArtist(i)}
                              className="h-8 w-8 text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Layout image */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Stage / Seating Layout
                      </Label>
                      <input
                        type="file"
                        accept="image/*"
                        className="text-xs"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            setValue(
                              "layout_image_url",
                              await fileToDataUrl(file, 1400, 0.8),
                            );
                        }}
                      />
                      {watch("layout_image_url") && (
                        <img
                          src={watch("layout_image_url")}
                          className="max-h-40 rounded-lg border"
                        />
                      )}
                    </div>

                    {/* Gallery */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Gallery Images
                      </Label>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="text-xs"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          const urls = await Promise.all(
                            files.map((f) => fileToDataUrl(f, 800, 0.7)),
                          );
                          setValue("gallery_images", [
                            ...(watch("gallery_images") || []),
                            ...urls,
                          ]);
                        }}
                      />
                      <div className="flex flex-wrap gap-2">
                        {(watch("gallery_images") || []).map((u, i) => (
                          <div key={i} className="relative">
                            <img
                              src={u}
                              className="h-16 w-24 rounded-lg object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setValue(
                                  "gallery_images",
                                  (watch("gallery_images") || []).filter(
                                    (_, x) => x !== i,
                                  ),
                                )
                              }
                              className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-rose-600 text-xs text-white"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Promoter */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        Official Offline Promoter
                      </Label>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          placeholder="Name"
                          className="h-10 rounded-xl"
                          {...register("offline_promoter.name")}
                        />
                        <Input
                          placeholder="Phone number"
                          className="h-10 rounded-xl"
                          {...register("offline_promoter.contact")}
                        />
                        <Input
                          placeholder="Details (address, timings)"
                          className="h-10 rounded-xl sm:col-span-2"
                          {...register("offline_promoter.details")}
                        />
                      </div>
                    </div>

                    {/* FAQs */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">FAQs</Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() => appendFaq({ question: "", answer: "" })}
                        >
                          <Plus className="h-4 w-4" /> Add FAQ
                        </Button>
                      </div>
                      {faqFields.map((f, i) => (
                        <div
                          key={f.id}
                          className="space-y-2 rounded-xl border border-slate-200 p-3"
                        >
                          <div className="flex gap-2">
                            <Input
                              placeholder="Question"
                              className="h-9 rounded-lg"
                              {...register(`faqs.${i}.question` as const)}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeFaq(i)}
                              className="h-9 w-9 text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <Textarea
                            placeholder="Answer"
                            className="rounded-lg"
                            {...register(`faqs.${i}.answer` as const)}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Bullet-wise Terms & Conditions */}
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-bold shrink-0">
                            <ListOrdered className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Label className="text-sm font-bold text-slate-900">
                                Terms & Conditions
                              </Label>
                              <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700 border border-orange-200">
                                {bulletTerms.length} Points
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              Establish clear attendee guidelines and entry requirements
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto flex-wrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => updateBullets([...STANDARD_EVENT_TERMS])}
                            className="h-7 text-xs rounded-lg border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 gap-1 font-semibold"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Load Standard Template
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (termsInputMode === "raw") {
                                const raw = getValues("terms_text") || "";
                                updateBullets(normalizeTermsToBullets(raw));
                                setTermsInputMode("bullets");
                              } else {
                                setValue("terms_text", bulletTerms.join("\n"));
                                setTermsInputMode("raw");
                              }
                            }}
                            className="h-7 text-xs text-slate-600 hover:text-slate-900"
                          >
                            {termsInputMode === "bullets" ? "Switch to Raw Text" : "Switch to Bullet List"}
                          </Button>
                        </div>
                      </div>

                      {termsInputMode === "bullets" ? (
                        <div className="space-y-3 pt-1">
                          {bulletTerms.length === 0 ? (
                            <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                              <ListOrdered className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-60" />
                              <p className="text-xs font-medium text-slate-700">No terms added yet</p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Add bullet points below or insert our standard 10-point event policy.
                              </p>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => updateBullets([...STANDARD_EVENT_TERMS])}
                                className="mt-3 text-xs rounded-xl border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 gap-1 font-semibold"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Insert Standard Event Terms
                              </Button>
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                              {bulletTerms.map((term, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-start gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200"
                                >
                                  <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <textarea
                                    value={term}
                                    rows={2}
                                    onChange={(e) => {
                                      const updated = [...bulletTerms];
                                      updated[idx] = e.target.value;
                                      updateBullets(updated);
                                    }}
                                    className="flex-1 bg-white border border-slate-200 rounded-lg p-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                  />
                                  <div className="flex flex-col gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => {
                                        if (idx === 0) return;
                                        const updated = [...bulletTerms];
                                        const temp = updated[idx];
                                        updated[idx] = updated[idx - 1];
                                        updated[idx - 1] = temp;
                                        updateBullets(updated);
                                      }}
                                      className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-500"
                                      title="Move Up"
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === bulletTerms.length - 1}
                                      onClick={() => {
                                        if (idx === bulletTerms.length - 1) return;
                                        const updated = [...bulletTerms];
                                        const temp = updated[idx];
                                        updated[idx] = updated[idx + 1];
                                        updated[idx + 1] = temp;
                                        updateBullets(updated);
                                      }}
                                      className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-500"
                                      title="Move Down"
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateBullets(bulletTerms.filter((_, i) => i !== idx));
                                      }}
                                      className="p-1 rounded hover:bg-rose-100 text-rose-600"
                                      title="Delete Point"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Add New Point Form */}
                          <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                            <Input
                              type="text"
                              value={newBulletText}
                              onChange={(e) => setNewBulletText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (newBulletText.trim()) {
                                    updateBullets([...bulletTerms, newBulletText.trim()]);
                                    setNewBulletText("");
                                  }
                                }
                              }}
                              placeholder="Type a new condition point and press Enter..."
                              className="flex-1 rounded-xl text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={!newBulletText.trim()}
                              onClick={() => {
                                if (newBulletText.trim()) {
                                  updateBullets([...bulletTerms, newBulletText.trim()]);
                                  setNewBulletText("");
                                }
                              }}
                              className="h-9 px-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white gap-1 text-xs shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Point
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 pt-1">
                          <Textarea
                            className="min-h-[140px] rounded-xl font-mono text-xs"
                            placeholder="Paste multiple lines of terms and conditions here..."
                            {...register("terms_text")}
                            onChange={(e) => {
                              setValue("terms_text", e.target.value);
                            }}
                          />
                          <p className="text-[11px] text-slate-500">
                            Enter one point per line. When you switch back to "Bullet List", they will automatically be parsed into numbered bullet points.
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Navigation */}
              <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6">
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={prevStep}
                    className="rounded-xl"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                ) : (
                  <div />
                )}

                {step < 4 ? (
                  <Button
                    type="button"
                    onClick={nextStep}
                    className="rounded-xl bg-vybhz-purple text-sm font-semibold text-white shadow-sm hover:bg-vybhz-pink"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
  type="button"
  disabled={submitting}
  onClick={handleSubmit(onSubmit, () =>
    toast.error("Please fix the errors in the form before submitting"),
  )}
  className="rounded-xl bg-vybhz-purple text-sm font-semibold text-white shadow-sm hover:bg-vybhz-pink"
>
  {submitting ? (
    <Loader2 className="h-4 w-4 animate-spin" />
  ) : (
    <>
      <Check className="h-4 w-4" />
      Create Event
    </>
  )}
</Button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    );
  }
