// src/features/checkout/components/StepShipping.tsx

import { InkCta } from "@/shared/components/InkCta";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addressesQuery } from "@/features/account/queries";
import type { Address } from "@/features/account/api";
import { motion } from "framer-motion";
import { useAuthStore } from "@/features/auth/store";
import {
  Truck,
  MapPin,
  ChevronRight,
  Loader2,
  AlertCircle,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCheckoutStore } from "../store";
import { checkoutApi } from "../api";
import type { FulfillmentType } from "../types";
import { haptics } from "@/shared/lib/haptics";

interface Props {
  onContinue: () => void;
}


const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -24 : 24,
    opacity: 0,
  }),
};

const ETH_PHONE_RE = /^\+251[79]\d{8}$/;

const normalizePhone = (phone: string) => {
  let p = phone.trim();

  // Reject leading/trailing hyphens
  if (/^-|-$/.test(p)) {
    return null;
  }

  // Only allow digits, spaces, hyphens, and an optional leading +
  if (!/^\+?\d[\d\s-]*$/.test(p)) {
    return null;
  }

  p = p.replace(/[\s-]/g, "");

  if (p.startsWith("09") || p.startsWith("07")) {
    p = p.substring(1);
  }

  if (/^[79]\d{8}$/.test(p)) {
    p = "+251" + p;
  }

  if (p.startsWith("00251")) {
    p = "+251" + p.slice(5);
  }

  return p;
};


function validatePhone(phone: string): { valid: boolean; message?: string } {
  const trimmed = phone.trim();
  if (!trimmed) return { valid: false, message: "Phone number is required" };

  const normalized = normalizePhone(trimmed);

  if (!normalized || !ETH_PHONE_RE.test(normalized)) {
    return {
      valid: false,
      message: "Enter a valid Ethiopian phone (09..., 07..., or +251...)",
    };
  }

  return { valid: true };
}

function validateName(name: string): { valid: boolean; message?: string } {
  const trimmed = name.trim();
  if (!trimmed) return { valid: false, message: "Full name is required" };
  if (trimmed.length < 2) return { valid: false, message: "Name must be at least 2 characters" };
  if (trimmed.length > 200) return { valid: false, message: "Name must be under 200 characters" };
  return { valid: true };
}

function validateStreet(street: string): { valid: boolean; message?: string } {
  const trimmed = street.trim();
  if (!trimmed) return { valid: false, message: "Street address is required" };
  if (trimmed.length < 3) return { valid: false, message: "Street address too short" };
  if (trimmed.length > 500) return { valid: false, message: "Street address too long" };
  return { valid: true };
}

export function StepShipping({ onContinue }: Props) {
  const user = useAuthStore((s) => s.user);
  const {
    shippingAddress,
    setShippingAddress,
    fulfillmentType,
    setFulfillmentType,
    selectedVendorCode,
    setSelectedVendorCode,
    selectedPickupId,
    setSelectedPickupId,
    cities,
    setCities,
    citiesLoading,
    setCitiesLoading,
    shippingOptions,
    setShippingOptions,
    shippingLoading,
    setShippingLoading,
    fieldErrors,
    setFieldErrors,
    clearFieldError,
    getTotalQuantity,
    getSubtotal,
  } = useCheckoutStore();

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      user?.display_name &&
      !shippingAddress.fullName.trim()
    ) {
      setShippingAddress({
        fullName: user.display_name,
      });
    }
  }, [
    user?.display_name,
    shippingAddress.fullName,
    setShippingAddress,
  ]);

  // Saved addresses: the default (else the first) fills the form once, so the buyer can use it as is or change it.
  const savedQ = useQuery({ ...addressesQuery(), enabled: !!user });
  const saved = useMemo(() => {
    const list = savedQ.data ?? [];
    return [...list].sort((a, b) => Number(b.is_default) - Number(a.is_default));
  }, [savedQ.data]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const autoFilled = useRef(false);

  const applySaved = (a: Address) => {
    const city = cities.find((c) => c.name.trim().toLowerCase() === a.city.trim().toLowerCase());
    setShippingAddress({
      fullName: a.full_name || shippingAddress.fullName,
      phone: a.phone || "",
      street: [a.line1, a.line2].filter(Boolean).join(", "),
      cityId: city?.id ?? "",
      cityName: city?.name ?? a.city,
      state: city?.state ?? a.state,
      postalCode: a.postal_code || "",
    });
    setSavedId(a.id);
  };

  useEffect(() => {
    if (autoFilled.current || saved.length === 0 || cities.length === 0) return;
    // Never overwrite something the buyer already typed (e.g. when coming back to this step).
    if (shippingAddress.street.trim() || shippingAddress.phone.trim() || shippingAddress.cityId) {
      autoFilled.current = true;
      return;
    }
    autoFilled.current = true;
    applySaved(saved[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, cities.length]);

  // Fetch cities on mount
  useEffect(() => {
    if (cities.length > 0) return;
    setCitiesLoading(true);
    checkoutApi
      .getCities()
      .then(setCities)
      .catch(() => setFieldErrors({ city: "Failed to load cities" }))
      .finally(() => setCitiesLoading(false));
  }, [cities.length, setCities, setCitiesLoading, setFieldErrors]);

  // Fetch shipping options when city changes
  useEffect(() => {
    if (!shippingAddress.cityId) {
      setShippingOptions(null);
      return;
    }
    const qty = getTotalQuantity();
    const subtotal = getSubtotal();
    setShippingLoading(true);
    checkoutApi
      .getShippingOptions(shippingAddress.cityId)
      .then((opts) => {
        setShippingOptions(opts);
        if (opts.delivery.length > 0 && !selectedVendorCode) {
          setSelectedVendorCode(opts.delivery[0].vendorCode);
        } else if (opts.pickup.length > 0 && !selectedPickupId) {
          setSelectedPickupId(opts.pickup[0].locationId);
        }
      })
      .catch(() => setFieldErrors({ vendor: "Failed to load shipping options" }))
      .finally(() => setShippingLoading(false));
  }, [shippingAddress.cityId, getSubtotal, getTotalQuantity, setShippingOptions, setShippingLoading, setFieldErrors, setSelectedVendorCode, setSelectedPickupId, selectedVendorCode, selectedPickupId]);

  const nameValidation = validateName(shippingAddress.fullName);

    const phoneValidation =
    fulfillmentType === "delivery"
        ? validatePhone(shippingAddress.phone)
        : { valid: true };

    const streetValidation =
    fulfillmentType === "delivery"
        ? validateStreet(shippingAddress.street)
        : { valid: true };

  const hasSelectedShipping =
    fulfillmentType === "delivery" ? !!selectedVendorCode : !!selectedPickupId;

  // FIXED: Proper validation logic for continue button
  const canContinue =
  !shippingLoading &&
  !!shippingAddress.cityId &&
  nameValidation.valid &&
  hasSelectedShipping &&
  phoneValidation.valid &&
  streetValidation.valid;

  const handleContinue = () => {
    const errors: typeof fieldErrors = {};
    if (!nameValidation.valid) errors.fullName = nameValidation.message;
    if (!shippingAddress.cityId) errors.city = "Please select a city";
    if (fulfillmentType === "delivery") {
      if (!phoneValidation.valid) errors.phone = phoneValidation.message;
      if (!streetValidation.valid) errors.street = streetValidation.message;
      if (!selectedVendorCode) errors.vendor = "Please select a delivery option";
    } else {
      if (!selectedPickupId) errors.pickupLocation = "Please select a pickup location";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    onContinue();
  };

    const selectedCity = cities.find((c) => c.id === shippingAddress.cityId);


  return (
    <motion.div
      custom={1}
      variants={slideVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Scrollable content */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-10 overflow-y-auto px-5 pb-8 pt-4 no-scrollbar sm:px-2">
        {/* Saved addresses */}
        {saved.length > 0 && fulfillmentType === "delivery" && (
          <div className="space-y-3">
            <Label className="silk-eyebrow">Deliver to</Label>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" data-no-swipe>
              {saved.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { haptics.impactOccurred("light"); applySaved(a); }}
                  className={`w-56 shrink-0 rounded-3xl p-4 text-left transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                    savedId === a.id ? "bg-primary/15 ring-1 ring-primary/40" : "silk-flat bg-card"
                  }`}
                >
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    {a.label || "Address"}
                    {a.is_default && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wide text-primary-ink">Default</span>}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{a.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{[a.line1, a.city].filter(Boolean).join(", ")}</p>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Edit any detail below to change it for this order.</p>
          </div>
        )}

        {/* Full Name */}
        <div className="space-y-3">
          <Label className="silk-eyebrow">Full name
          </Label>
          <Input
            value={shippingAddress.fullName}
            onChange={(e) => {
                const value = e.target.value;

                setShippingAddress({
                fullName: value,
                });

                clearFieldError("fullName");
            }}
            placeholder="Full name"
            className={`${
                shippingAddress.fullName &&
                !nameValidation.valid
                ? "border-destructive"
                : ""
            }`}
            />

            {shippingAddress.fullName.length > 0 &&
            !nameValidation.valid && (
                <p className="flex items-center gap-1 text-[11px] text-destructive">
                <AlertCircle className="h-3 w-3" />
                {nameValidation.message}
                </p>
            )}
        </div>

        {/* City Selection */}
        <div className="space-y-3">
          <Label className="silk-eyebrow">City
          </Label>
          {citiesLoading ? (
            <div className="flex h-12 items-center gap-2 rounded-2xl bg-muted px-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Loading cities…
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {cities.map((city) => (
                <button
                  key={city.id}
                  onClick={() => {
                    setShippingAddress({ cityId: city.id, cityName: city.name, state: city.state });
                    clearFieldError("city");
                    haptics.impactOccurred("light")
                  }}
                  className={`min-h-11 rounded-full px-4 text-sm font-normal transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                    shippingAddress.cityId === city.id
                      ? "bg-primary/15 text-foreground ring-1 ring-primary/40"
                      : "silk-flat bg-card text-foreground hover:ring-1 hover:ring-primary/30"
                  }`}
                >
                  {city.name}
                </button>
              ))}
            </div>
          )}
          {fieldErrors.city && (
            <p className="flex items-center gap-1 text-[11px] text-destructive">
              <AlertCircle className="h-3 w-3" />
              {fieldErrors.city}
            </p>
          )}
        </div>

        {/* Fulfillment Type Toggle */}
        {selectedCity && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-10"
          >
            <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
              {(["delivery", "pickup"] as FulfillmentType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    setFulfillmentType(type);
                    if (type === "pickup") {
                        clearFieldError("phone");
                        clearFieldError("street");
                    }
                    clearFieldError("vendor");
                    clearFieldError("pickupLocation");
                    haptics.impactOccurred("light")
                  }}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-normal transition-all duration-300 ease-[var(--ease-silk)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                    fulfillmentType === type
                      ? "bg-primary/15 text-foreground ring-1 ring-primary/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {type === "delivery" ? <Truck className="h-[18px] w-[18px]" strokeWidth={1.5} /> : <MapPin className="h-[18px] w-[18px]" strokeWidth={1.5} />}
                  {type === "delivery" ? "Delivery" : "Pickup"}
                </button>
              ))}
            </div>

            {/* Delivery Options */}
            {fulfillmentType === "delivery" && shippingOptions && (
              <div className="space-y-3">
                {shippingLoading ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    Loading options…
                  </div>
                ) : (
                  shippingOptions.delivery.map((opt) => (
                    <button
                      key={opt.vendorCode}
                      onClick={() => {
                        setSelectedVendorCode(opt.vendorCode);
                        clearFieldError("vendor");
                      }}
                      className={`flex min-h-14 w-full items-center justify-between rounded-3xl p-5 text-left transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                        selectedVendorCode === opt.vendorCode
                          ? "bg-primary/15 ring-1 ring-primary/40"
                          : "silk-flat bg-card hover:ring-1 hover:ring-primary/30"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium tracking-tight">{opt.vendorName}</p>
                        <p className="text-xs text-muted-foreground">
                          {opt.serviceName} · {opt.estimatedDays}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium tabular">
                          {opt.isFree ? "Free" : `${opt.currency} ${opt.cost}`}
                        </p>
                      </div>
                    </button>
                  ))
                )}
                {fieldErrors.vendor && (
                  <p className="flex items-center gap-1 text-[11px] text-destructive">
                    <AlertCircle className="h-3 w-3" />
                    {fieldErrors.vendor}
                  </p>
                )}

                {/* Delivery-specific fields */}
                <div className="mt-10 space-y-10">
                  <div className="space-y-3">
                    <Label className="silk-eyebrow">Phone
                    </Label>
                    <Input
                        value={shippingAddress.phone}
                        onChange={(e) => {
                            setShippingAddress({
                            phone: e.target.value,
                            });

                            clearFieldError("phone");
                        }}
                        placeholder="+251911234567"
                        className={`${
                            shippingAddress.phone &&
                            !phoneValidation.valid
                            ? "border-destructive"
                            : ""
                        }`}
                        />

                        {shippingAddress.phone.length > 0 &&
                        !phoneValidation.valid && (
                            <p className="flex items-center gap-1 text-[11px] text-destructive">
                            <AlertCircle className="h-3 w-3" />
                            {phoneValidation.message}
                            </p>
                        )}

                        {shippingAddress.phone.length > 0 &&
                        phoneValidation.valid && (
                            <p className="flex items-center gap-1 text-[11px] text-emerald">
                            <Check className="h-3 w-3" />
                            Phone number
                            </p>
                        )}
                  </div>

                  <div className="space-y-3">
                    <Label className="silk-eyebrow">Street address
                    </Label>
                    <Input
                        value={shippingAddress.street}
                        onChange={(e) => {
                            setShippingAddress({
                            street: e.target.value,
                            });

                            clearFieldError("street");
                        }}
                        placeholder="Bole Road, House 123"
                        className={`${
                            shippingAddress.street &&
                            !streetValidation.valid
                            ? "border-destructive"
                            : ""
                        }`}
                        />

                        {shippingAddress.street.length > 0 &&
                        !streetValidation.valid && (
                            <p className="flex items-center gap-1 text-[11px] text-destructive">
                            <AlertCircle className="h-3 w-3" />
                            {streetValidation.message}
                            </p>
                        )}
                  </div>
                </div>
              </div>
            )}

            {/* Pickup Options */}
            {fulfillmentType === "pickup" && shippingOptions && (
              <div className="space-y-3">
                {shippingLoading ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    Loading options…
                  </div>
                ) : (
                  shippingOptions.pickup.map((loc) => (
                    <button
                      key={loc.locationId}
                      onClick={() => {
                        setSelectedPickupId(loc.locationId);
                        clearFieldError("pickupLocation");
                      }}
                      className={`flex min-h-14 w-full items-start gap-3 rounded-3xl p-5 text-left transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                        selectedPickupId === loc.locationId
                          ? "bg-primary/15 ring-1 ring-primary/40"
                          : "silk-flat bg-card hover:ring-1 hover:ring-primary/30"
                      }`}
                    >
                      <MapPin className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-muted-foreground" strokeWidth={1.5} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{loc.name}</p>
                        <p className="text-xs text-muted-foreground">{loc.address}</p>
                        {loc.landmark && (
                          <p className="text-xs text-muted-foreground">Near {loc.landmark}</p>
                        )}
                        <p className="text-xs text-muted-foreground">{loc.estimatedDays}</p>
                      </div>
                    </button>
                  ))
                )}
                {fieldErrors.pickupLocation && (
                  <p className="flex items-center gap-1 text-[11px] text-destructive">
                    <AlertCircle className="h-3 w-3" />
                    {fieldErrors.pickupLocation}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Order Note */}
        <div className="space-y-3">
          <Label className="silk-eyebrow">Order note (optional)
          </Label>
          <Input
            value={shippingAddress.deliveryInstructions ?? ""}
            onChange={(e) => setShippingAddress({ deliveryInstructions: e.target.value })}
            placeholder="Any special instructions…"
            
          />
        </div>

      </div>

      {/* Pinned footer */}
      <div className="silk-bar shrink-0 border-t border-border px-5 pb-[calc(max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px))+0.75rem)] pt-3 sm:px-6">
        <InkCta onClick={handleContinue} disabled={!canContinue}>
          Continue
        </InkCta>
      </div>
    </motion.div>
  );
}
