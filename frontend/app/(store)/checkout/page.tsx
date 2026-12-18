
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCart } from "@/components/storefront/Cart/CartContext";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import { StoreDetailSkeleton } from "@/components/ui/Skeleton";
import TurnstileWidget from "@/components/security/TurnstileWidget";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { orderService } from "@/services/order.service";

const COUNTRY_PHONE_CODES = [
    { code: "+63", short: "PH", flag: "ph", name: "Philippines" },
    { code: "+1", short: "US/CA", flag: "us", name: "United States / Canada" },
    { code: "+44", short: "UK", flag: "gb", name: "United Kingdom" },
    { code: "+61", short: "AU", flag: "au", name: "Australia" },
    { code: "+65", short: "SG", flag: "sg", name: "Singapore" },
    { code: "+81", short: "JP", flag: "jp", name: "Japan" },
    { code: "+82", short: "KR", flag: "kr", name: "South Korea" },
    { code: "+86", short: "CN", flag: "cn", name: "China" },
    { code: "+971", short: "AE", flag: "ae", name: "United Arab Emirates" },
];

type PSGCOption = { code: string; name: string };

const PSGC_API_BASE = "https://psgc.billyjamesramos.com/api/v1";

async function fetchPSGCOptions(path: string): Promise<PSGCOption[]> {
    const response = await fetch(`${PSGC_API_BASE}${path}`);
    if (!response.ok) throw new Error("Unable to load Philippine address options.");
    const payload = await response.json();
    return Array.isArray(payload.data) ? payload.data : [];
}

const MAX_CHECKOUT_FILES = 3;
const MAX_CHECKOUT_FILE_BYTES = 5 * 1024 * 1024;

type CheckoutAttachmentItem = {
    id: string;
    type: "namelist" | "logo";
    file: File;
};

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function getImageUrl(image?: string | null): string {
    return (
        resolveMediaUrl(image, "/images/product-placeholder.png") ||
        "/images/product-placeholder.png"
    );
}

function getLocalDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDeadline(date: string): string {
    if (!date) return "";

    const [year, month, day] = date.split("-").map(Number);
    const localDate = new Date(year, month - 1, day);

    return localDate.toLocaleDateString("en-PH", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

function getEarliestDeadline(): string {
    const currentDate = new Date();
    const earliestDate = new Date(currentDate);
    earliestDate.setDate(earliestDate.getDate() + 14);
    return getLocalDateString(earliestDate);
}

export default function CheckoutPage() {
    const { cartItems, cartCount, removeFromCart, updateQuantity, clearCart } =
        useCart();

    const {
        customer,
        isAuthenticated,
        isLoading: authLoading,
    } = useCustomerAuth();

    const [minimumDeadline, setMinimumDeadline] = useState("");
    const [deadline, setDeadline] = useState("");
    const [regions, setRegions] = useState<PSGCOption[]>([]);

    const [orderNotes, setOrderNotes] = useState("");
    const [customerNameInput, setCustomerNameInput] = useState<string | null>(null);
    const [phoneCountryCode, setPhoneCountryCode] = useState("+63");
    const [phoneCountryDropdownOpen, setPhoneCountryDropdownOpen] = useState(false);
    const [customerPhoneInput, setCustomerPhoneInput] = useState<string | null>(null);
    const [streetInput, setStreetInput] = useState<string | null>(null);
    const [barangayInput, setBarangayInput] = useState<string | null>(null);
    const [cityInput, setCityInput] = useState<string | null>(null);
    const [provinceInput, setProvinceInput] = useState<string | null>(null);
    const [postalInput, setPostalInput] = useState<string | null>(null);
    const [countryInput, setCountryInput] = useState<string | null>(null);
    const [provinces, setProvinces] = useState<PSGCOption[]>([]);
    const [cities, setCities] = useState<PSGCOption[]>([]);
    const [barangays, setBarangays] = useState<PSGCOption[]>([]);
    const [independentCities, setIndependentCities] = useState<PSGCOption[]>([]);
    const [selectedRegionCode, setSelectedRegionCode] = useState("");
    const [selectedProvinceCode, setSelectedProvinceCode] = useState("");
    const [selectedCityCode, setSelectedCityCode] = useState("");
    const [selectedBarangayCode, setSelectedBarangayCode] = useState("");
    const [addressLoading, setAddressLoading] = useState({
        regions: false,
        provinces: false,
        cities: false,
        barangays: false,
    });
    const [addressLoadError, setAddressLoadError] = useState("");
    const [attachments, setAttachments] = useState<CheckoutAttachmentItem[]>([]);
    const [fileUploadError, setFileUploadError] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [deadlineError, setDeadlineError] = useState("");
    const [paymentError, setPaymentError] = useState("");
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [submittingPayment, setSubmittingPayment] = useState(false);
    const [submittingQuotation, setSubmittingQuotation] = useState(false);

    // Cloudflare Turnstile checkout verification.
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileKey, setTurnstileKey] = useState(0);

    const handleTurnstileVerify = useCallback((token: string) => {
        setTurnstileToken(token);
        setPaymentError("");
    }, []);

    const paymentLockRef = useRef(false);
    const idempotencyKeyRef = useRef<string | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            const earliest = getEarliestDeadline();
            setMinimumDeadline(earliest);
            setDeadline((prev) => prev || earliest);
        }, 0);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        let active = true;

        setAddressLoading((current) => ({ ...current, regions: true }));

        fetchPSGCOptions("/regions?limit=100")
            .then((items) => {
                if (active) setRegions(items);
            })
            .catch(() => {
                if (active) {
                    setAddressLoadError(
                        "Address options could not be loaded. Please refresh and try again."
                    );
                }
            })
            .finally(() => {
                if (active) {
                    setAddressLoading((current) => ({
                        ...current,
                        regions: false,
                    }));
                }
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!customer || !regions.length || selectedRegionCode) return;

        const savedProvince = (customer.province || "").trim().toLowerCase();
        const savedCity = (customer.city || "").trim().toLowerCase();
        const savedBarangay = (customer.barangay || "").trim().toLowerCase();

        if (!savedProvince && !savedCity && !savedBarangay) return;

        let active = true;

        const restoreSavedAddress = async () => {
            try {
                const allProvinces = await fetchPSGCOptions("/provinces?limit=100");
                if (!active) return;

                const provinceMatch = allProvinces.find(
                    (item) => item.name.trim().toLowerCase() === savedProvince
                );

                const isNCR =
                    savedProvince.includes("metro manila") ||
                    savedProvince === "ncr";

                const regionCode = provinceMatch
                    ? (
                          (provinceMatch as PSGCOption & {
                              regionCode?: string;
                          }).regionCode || ""
                      )
                    : isNCR
                      ? "1300000000"
                      : "";

                if (!regionCode) return;

                setSelectedRegionCode(regionCode);

                const [provinceOptions, independentOptions] = await Promise.all([
                    fetchPSGCOptions(`/regions/${regionCode}/provinces`),
                    fetchPSGCOptions(
                        `/regions/${regionCode}/cities-municipalities?province=none&limit=2000`
                    ),
                ]);

                if (!active) return;

                setProvinces(provinceOptions);
                setIndependentCities(independentOptions);

                const selectedProvince = provinceMatch?.code || (isNCR ? "none" : "");

                if (!selectedProvince) return;

                setSelectedProvinceCode(selectedProvince);
                setProvinceInput(provinceMatch?.name || "Metro Manila");

                const cityOptions =
                    selectedProvince === "none"
                        ? independentOptions
                        : await fetchPSGCOptions(
                              `/provinces/${selectedProvince}/cities-municipalities?limit=500`
                          );

                if (!active) return;

                setCities(cityOptions);

                const cityMatch = cityOptions.find(
                    (item) =>
                        item.name.trim().toLowerCase() === savedCity ||
                        item.name
                            .replace(/^city of /i, "")
                            .trim()
                            .toLowerCase() === savedCity
                );

                if (!cityMatch) return;

                setSelectedCityCode(cityMatch.code);
                setCityInput(cityMatch.name);

                const barangayOptions = await fetchPSGCOptions(
                    `/cities-municipalities/${cityMatch.code}/barangays?limit=1000`
                );

                if (!active) return;

                setBarangays(barangayOptions);

                const barangayMatch = barangayOptions.find(
                    (item) => item.name.trim().toLowerCase() === savedBarangay
                );

                if (barangayMatch) {
                    setSelectedBarangayCode(barangayMatch.code);
                    setBarangayInput(barangayMatch.name);
                }
            } catch {
                // Keep saved customer text values if the lookup service is unavailable.
            }
        };

        restoreSavedAddress();

        return () => {
            active = false;
        };
    }, [customer, regions, selectedRegionCode]);

    const defaultCustomerName = useMemo(() => {
        if (!customer) return "";

        return (
            [customer.first_name, customer.last_name]
                .filter(Boolean)
                .join(" ") ||
            customer.username ||
            ""
        );
    }, [customer]);

    const customerName = customerNameInput ?? defaultCustomerName;
    const rawCustomerPhone =
        customerPhoneInput ?? (customer?.phone_number || "");
    const streetAddress = streetInput ?? (customer?.street_address || "");
    const barangay = barangayInput ?? (customer?.barangay || "");
    const city = cityInput ?? (customer?.city || "");
    const province = provinceInput ?? (customer?.province || "");
    const postalCode = postalInput ?? (customer?.postal_code || "");
    const country = countryInput ?? (customer?.country || "Philippines");

    const getInputClass = (field: string) =>
        `mt-2 h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#292722] outline-none transition placeholder:text-[#aaa49a] focus:ring-4 ${
            fieldErrors[field]
                ? "border-red-500 bg-red-50/60 focus:border-red-500 focus:ring-red-100"
                : "border-[#e5dfd2] hover:border-[#c5ad7d] focus:border-[#a27b31] focus:ring-[#a27b31]/10"
        }`;

    const clearFieldError = (field: string) => {
        setFieldErrors((previous) => {
            if (!previous[field]) return previous;

            const next = { ...previous };
            delete next[field];
            return next;
        });

        setPaymentError("");
    };

    const formattedCustomerPhone = useMemo(() => {
        const cleaned = rawCustomerPhone.trim();
        if (!cleaned) return "";
        if (cleaned.startsWith("+")) return cleaned;

        const normalized =
            phoneCountryCode === "+63" && cleaned.startsWith("0")
                ? cleaned.slice(1)
                : cleaned;

        return `${phoneCountryCode} ${normalized}`;
    }, [phoneCountryCode, rawCustomerPhone]);

    const shippingAddress = useMemo(() => {
        return [
            streetAddress,
            barangay,
            city,
            province,
            postalCode,
            country,
        ]
            .map((part) => part.trim())
            .filter(Boolean)
            .join(", ");
    }, [streetAddress, barangay, city, province, postalCode, country]);

    const subtotal = useMemo(() => {
        return cartItems.reduce(
            (total, item) =>
                total + Number(item.product.price) * item.quantity,
            0
        );
    }, [cartItems]);

    const hasCustomizableItems = useMemo(() => {
        return cartItems.some(
            (item) =>
                Boolean(item.product.is_customizable) ||
                Boolean(item.product.product_glb)
        );
    }, [cartItems]);

    const handleRegionChange = async (regionCode: string) => {
        setSelectedRegionCode(regionCode);
        setSelectedProvinceCode("");
        setSelectedCityCode("");
        setSelectedBarangayCode("");
        setProvinceInput("");
        setCityInput("");
        setBarangayInput("");
        setProvinces([]);
        setCities([]);
        setBarangays([]);

        clearFieldError("region");
        clearFieldError("province");
        clearFieldError("city");
        clearFieldError("barangay");

        setAddressLoadError("");
        setConfirmed(false);

        if (!regionCode) return;

        setAddressLoading((current) => ({
            ...current,
            provinces: true,
            cities: true,
        }));

        try {
            const [provinceOptions, independentCities] = await Promise.all([
                fetchPSGCOptions(`/regions/${regionCode}/provinces`),
                fetchPSGCOptions(
                    `/regions/${regionCode}/cities-municipalities?province=none&limit=2000`
                ),
            ]);

            setProvinces(provinceOptions);
            setIndependentCities(independentCities);

            if (provinceOptions.length === 0) {
                setCities(independentCities);
                setProvinceInput("Metro Manila");
                setSelectedProvinceCode("none");
            } else {
                setCities([]);
            }
        } catch {
            setAddressLoadError(
                "Unable to load provinces and cities. Please try again."
            );
        } finally {
            setAddressLoading((current) => ({
                ...current,
                provinces: false,
                cities: false,
            }));
        }
    };

    const handleProvinceChange = async (provinceCode: string) => {
        setSelectedProvinceCode(provinceCode);
        setSelectedCityCode("");
        setSelectedBarangayCode("");
        setCityInput("");
        setBarangayInput("");
        setCities([]);
        setBarangays([]);

        clearFieldError("province");
        clearFieldError("city");
        clearFieldError("barangay");

        setConfirmed(false);

        const provinceOption = provinces.find(
            (item) => item.code === provinceCode
        );

        setProvinceInput(
            provinceOption?.name ||
                (provinceCode === "none"
                    ? "Metro Manila / Independent City"
                    : "")
        );

        if (!provinceCode) return;

        setAddressLoading((current) => ({
            ...current,
            cities: true,
        }));

        try {
            const items =
                provinceCode === "none"
                    ? independentCities
                    : await fetchPSGCOptions(
                          `/provinces/${provinceCode}/cities-municipalities?limit=500`
                      );

            setCities(items);
        } catch {
            setAddressLoadError(
                "Unable to load cities and municipalities. Please try again."
            );
        } finally {
            setAddressLoading((current) => ({
                ...current,
                cities: false,
            }));
        }
    };

    const handleCityChange = async (cityCode: string) => {
        setSelectedCityCode(cityCode);
        setSelectedBarangayCode("");
        setBarangayInput("");
        setBarangays([]);

        setCityInput(
            cities.find((item) => item.code === cityCode)?.name || ""
        );

        clearFieldError("city");
        clearFieldError("barangay");
        setConfirmed(false);

        if (!cityCode) return;

        setAddressLoading((current) => ({
            ...current,
            barangays: true,
        }));

        try {
            setBarangays(
                await fetchPSGCOptions(
                    `/cities-municipalities/${cityCode}/barangays?limit=1000`
                )
            );
        } catch {
            setAddressLoadError(
                "Unable to load barangays for the selected city. Please try again."
            );
        } finally {
            setAddressLoading((current) => ({
                ...current,
                barangays: false,
            }));
        }
    };

    const handleBarangayChange = (barangayCode: string) => {
        setSelectedBarangayCode(barangayCode);
        setBarangayInput(
            barangays.find((item) => item.code === barangayCode)?.name || ""
        );

        clearFieldError("barangay");
        setConfirmed(false);
    };

    const handleQuantityChange = (
        productId: number,
        currentQuantity: number,
        change: number
    ) => {
        const newQuantity = currentQuantity + change;

        if (newQuantity < 1) {
            removeFromCart(productId);
        } else {
            updateQuantity(productId, newQuantity);
        }

        setConfirmed(false);
    };

    const handleDeadlineChange = (value: string) => {
        setDeadline(value);
        setDeadlineError("");
        clearFieldError("deadline");
        setConfirmed(false);
    };

    const validateBeforePayment = (): boolean => {
        const errors: Record<string, string> = {};

        if (!customerName.trim()) {
            errors.customerName = "Please enter your full name.";
        }

        if (!rawCustomerPhone.trim()) {
            errors.phone = "Please enter your contact number.";
        }

        if (!streetAddress.trim()) {
            errors.streetAddress = "Street address is required.";
        }

        if (!selectedRegionCode) {
            errors.region = "Please select a region.";
        }

        if (!barangay.trim()) {
            errors.barangay = "Please select a barangay.";
        }

        if (!city.trim()) {
            errors.city = "City / Municipality is required.";
        }

        if (!province.trim()) {
            errors.province = "Province is required.";
        }

        if (!postalCode.trim()) {
            errors.postalCode = "Postal code is required.";
        }

        if (!country.trim()) {
            errors.country = "Country is required.";
        }

        let nextDeadlineError = "";

        if (!deadline) {
            nextDeadlineError = "Please select your preferred deadline.";
            errors.deadline = nextDeadlineError;
        } else if (minimumDeadline && deadline < minimumDeadline) {
            nextDeadlineError =
                "Your deadline must be at least 14 days from today.";
            errors.deadline = nextDeadlineError;
        }

        setFieldErrors(errors);
        setDeadlineError(nextDeadlineError);

        if (cartItems.length === 0) return false;

        if (Object.keys(errors).length > 0) {
            setPaymentError(
                "Please review the fields highlighted in red and complete the required information."
            );
            return false;
        }

        setPaymentError("");
        return true;
    };

    const handleAttachmentUpload = (
        type: "namelist" | "logo",
        files: FileList | null
    ) => {
        if (!files || files.length === 0) return;

        setFileUploadError("");

        const nextItems: CheckoutAttachmentItem[] = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            if (attachments.length + nextItems.length >= MAX_CHECKOUT_FILES) {
                setFileUploadError(
                    `Maximum of ${MAX_CHECKOUT_FILES} files total (namelist & logo combined).`
                );
                break;
            }

            if (file.size > MAX_CHECKOUT_FILE_BYTES) {
                setFileUploadError(
                    `"${file.name}" exceeds the 5 MB file size limit.`
                );
                continue;
            }

            nextItems.push({
                id: `${type}-${file.name}-${file.size}-${i}-${Date.now()}`,
                type,
                file,
            });
        }

        if (nextItems.length > 0) {
            setAttachments((prev) => [...prev, ...nextItems]);
            setConfirmed(false);
        }
    };

    const removeAttachment = (id: string) => {
        setAttachments((prev) => prev.filter((item) => item.id !== id));
        setFileUploadError("");
        setConfirmed(false);
    };

    const handleConfirmDetails = () => {
        if (!validateBeforePayment()) return;

        sessionStorage.setItem(
            "awardscentral_checkout_details",
            JSON.stringify({
                deadline,
                orderNotes,
            })
        );

        // Every new confirmation requires a fresh Turnstile token.
        setTurnstileToken("");
        setTurnstileKey((previous) => previous + 1);

        setConfirmed(true);
        setDeadlineError("");
        setPaymentError("");
    };

    const handleSaveAsQuotation = async () => {
        if (paymentLockRef.current || submittingPayment || submittingQuotation) return;

        if (!validateBeforePayment()) return;

        paymentLockRef.current = true;
        setSubmittingQuotation(true);
        setPaymentError("");

        if (!idempotencyKeyRef.current) {
            idempotencyKeyRef.current =
                typeof crypto !== "undefined" && "randomUUID" in crypto
                    ? crypto.randomUUID()
                    : `quote-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        }

        try {
            const response = await orderService.createCheckout({
                items: cartItems.map((item) => ({
                    product_id: item.product.id,
                    quantity: item.quantity,
                })),
                preferred_deadline: deadline,
                order_notes: orderNotes,
                customer_name: customerName.trim(),
                customer_email: customer?.email || "",
                customer_phone: formattedCustomerPhone,
                shipping_address: shippingAddress.trim(),
                idempotency_key: idempotencyKeyRef.current,
                save_as_quotation: true,
                namelist_files: attachments
                    .filter((attachment) => attachment.type === "namelist")
                    .map((attachment) => attachment.file),
                logo_files: attachments
                    .filter((attachment) => attachment.type === "logo")
                    .map((attachment) => attachment.file),
            });

            if (!response.order) {
                throw new Error("The quotation was not returned by the server.");
            }

            clearCart();
            sessionStorage.removeItem("awardscentral_checkout_details");
            window.location.assign("/account?tab=orders");
        } catch (err) {
            setPaymentError(
                err instanceof Error
                    ? err.message
                    : "Unable to save your quotation. Please try again."
            );
            paymentLockRef.current = false;
            setSubmittingQuotation(false);
        }
    };

    const handleHitPayPayment = async () => {
        if (paymentLockRef.current || submittingPayment || submittingQuotation) return;

        if (!validateBeforePayment()) return;

        if (!acceptedTerms) {
            setPaymentError(
                "Please read and accept the Terms and Conditions of Sale before proceeding to payment."
            );
            return;
        }

        if (!turnstileToken) {
            setPaymentError(
                "Please complete the security verification before proceeding to payment."
            );
            return;
        }

        paymentLockRef.current = true;
        setSubmittingPayment(true);
        setPaymentError("");

        if (!idempotencyKeyRef.current) {
            idempotencyKeyRef.current =
                typeof crypto !== "undefined" && "randomUUID" in crypto
                    ? crypto.randomUUID()
                    : `chk-${Date.now()}-${Math.random()
                          .toString(36)
                          .slice(2)}`;
        }

        try {
            const response = await orderService.createCheckout({
                items: cartItems.map((item) => ({
                    product_id: item.product.id,
                    quantity: item.quantity,
                })),
                preferred_deadline: deadline,
                order_notes: orderNotes,
                customer_name: customerName.trim(),
                customer_email: customer?.email || "",
                customer_phone: formattedCustomerPhone,
                shipping_address: shippingAddress.trim(),
                idempotency_key: idempotencyKeyRef.current,
                turnstile_token: turnstileToken,
                namelist_files: attachments
                    .filter((attachment) => attachment.type === "namelist")
                    .map((attachment) => attachment.file),
                logo_files: attachments
                    .filter((attachment) => attachment.type === "logo")
                    .map((attachment) => attachment.file),
            });

            if (response.payment_url) {
                clearCart();
                sessionStorage.removeItem("awardscentral_checkout_details");
                window.location.assign(response.payment_url);
                return;
            }

            throw new Error("HitPay checkout URL was not returned.");
        } catch (err) {
            setPaymentError(
                err instanceof Error
                    ? err.message
                    : "Unable to initiate HitPay payment. Please try again."
            );

            // Turnstile tokens are single-use. Require a fresh challenge.
            setTurnstileToken("");
            setTurnstileKey((previous) => previous + 1);

            paymentLockRef.current = false;
            setSubmittingPayment(false);
        }
    };

    if (authLoading) {
        return <StoreDetailSkeleton />;
    }

    if (!isAuthenticated) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3] px-5">
                <div className="max-w-md text-center">
                    <h1 className="text-2xl font-semibold text-[#292722]">
                        Account Required
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-[#8d887e]">
                        Please log in to review, pay, and confirm your order.
                    </p>

                    <Link
                        href="/"
                        className="mt-6 inline-flex rounded-lg bg-[#171715] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#a27b31]"
                    >
                        Return to Home
                    </Link>
                </div>
            </main>
        );
    }

    if (cartItems.length === 0) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3] px-5">
                <div className="max-w-md text-center">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#f0ede5]">
                        <svg
                            className="h-7 w-7 text-[#a27b31]"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                        >
                            <circle cx="9" cy="21" r="1" />
                            <circle cx="20" cy="21" r="1" />
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                        </svg>
                    </div>

                    <h1 className="text-2xl font-semibold text-[#292722]">
                        Your Cart Is Empty
                    </h1>

                    <p className="mt-3 text-sm text-[#8d887e]">
                        Add some products before proceeding to checkout.
                    </p>

                    <Link
                        href="/products"
                        className="mt-6 inline-flex rounded-lg bg-[#171715] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#a27b31]"
                    >
                        Browse Products
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#f4efe3_0%,_#f8f7f3_42%,_#f8f7f3_100%)] pb-16">
            {/* PAGE HEADER */}
            <section className="border-b border-[#ebe7de] bg-white">
                <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8 lg:px-12">
                    <div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-[#a27b31]">
                        <Link href="/" className="hover:text-[#76571e]">
                            Home
                        </Link>
                        <span>/</span>
                        <Link href="/products" className="hover:text-[#76571e]">
                            Products
                        </Link>
                        <span>/</span>
                        <span>Checkout</span>
                    </div>

                    <h1 className="text-2xl font-semibold tracking-tight text-[#292722] sm:text-3xl">
                        Review Your Order
                    </h1>

                    <p className="mt-1 text-sm text-[#8d887e]">
                        Review your delivery details and preferred deadline before proceeding to secure payment.
                    </p>
                </div>
            </section>

            <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 lg:px-12 lg:py-12">
                {/* CHECKOUT PROGRESS */}
                <div className="mb-9 flex items-center gap-3">
                    <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                            confirmed
                                ? "bg-[#426b48] text-white"
                                : "bg-[#171715] text-white"
                        }`}
                    >
                        {confirmed ? "✓" : "1"}
                    </div>

                    <span className="text-xs font-semibold text-[#292722]">
                        Order Review
                    </span>

                    <div className="h-px w-10 bg-[#ded8cb]" />

                    <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                            confirmed
                                ? "bg-[#171715] text-white"
                                : "border border-[#ded8cb] text-[#aaa49a]"
                        }`}
                    >
                        2
                    </div>

                    <span
                        className={`text-xs ${
                            confirmed
                                ? "font-semibold text-[#292722]"
                                : "text-[#aaa49a]"
                        }`}
                    >
                        HitPay Payment
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
                    {/* LEFT COLUMN */}
                    <div className="space-y-7">
                        {/* CUSTOMER INFORMATION */}
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <div className="mb-6 flex items-start justify-between gap-4">
                                <div>
                                    <h2 className="text-base font-semibold tracking-tight text-[#292722] sm:text-lg">
                                        Customer & Delivery Details
                                    </h2>
                                    <p className="mt-1 text-xs text-[#99938a]">
                                        Enter the details needed for your receipt and delivery. Fields marked * are required.
                                    </p>
                                </div>

                                <span className="rounded-full bg-[#f5f2eb] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider text-[#99752f]">
                                    Customer
                                </span>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Full Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={customerName}
                                        onChange={(e) => {
                                            setCustomerNameInput(e.target.value);
                                            clearFieldError("customerName");
                                            setConfirmed(false);
                                        }}
                                        placeholder="e.g. Juan Dela Cruz"
                                        aria-invalid={Boolean(fieldErrors.customerName)}
                                        className={getInputClass("customerName")}
                                    />
                                    {fieldErrors.customerName && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.customerName}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Email Address
                                    </label>
                                    <p className="mt-2 flex h-11 items-center rounded-xl border border-[#eeeae2] bg-[#faf9f6] px-3.5 text-sm font-medium text-[#292722]">
                                        {customer?.email || "Not provided"}
                                    </p>
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Phone Number (Default Philippines +63) <span className="text-red-500">*</span>
                                    </label>
                                    <div className="mt-2 flex w-full items-center gap-2">
                                        <div className="relative h-12 w-[124px] shrink-0 sm:w-[150px]">
                                            {(() => {
                                                const selectedCountry =
                                                    COUNTRY_PHONE_CODES.find(
                                                        (item) =>
                                                            item.code === phoneCountryCode
                                                    ) ?? COUNTRY_PHONE_CODES[0];

                                                return (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            aria-label="Choose phone country code"
                                                            aria-expanded={phoneCountryDropdownOpen}
                                                            onClick={() =>
                                                                setPhoneCountryDropdownOpen(
                                                                    (open) => !open
                                                                )
                                                            }
                                                            className="flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-[#e5dfd2] bg-white px-2.5 text-left text-[11px] font-semibold text-[#292722] outline-none transition hover:border-[#c5ad7d] focus:border-[#a27b31] focus:ring-4 focus:ring-[#a27b31]/10 sm:px-3 sm:text-sm"
                                                        >
                                                            <span className="flex min-w-0 items-center gap-2">
                                                                <img
                                                                    src={`https://flagcdn.com/w40/${selectedCountry.flag}.png`}
                                                                    srcSet={`https://flagcdn.com/w80/${selectedCountry.flag}.png 2x`}
                                                                    alt={`${selectedCountry.name} flag`}
                                                                    className="h-4 w-6 shrink-0 rounded-[2px] object-cover"
                                                                />
                                                                <span className="truncate">
                                                                    {selectedCountry.code}
                                                                </span>
                                                            </span>
                                                            <svg
                                                                aria-hidden="true"
                                                                className={`h-4 w-4 shrink-0 text-[#8d887e] transition-transform ${
                                                                    phoneCountryDropdownOpen
                                                                        ? "rotate-180"
                                                                        : ""
                                                                }`}
                                                                viewBox="0 0 20 20"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                strokeWidth="1.7"
                                                            >
                                                                <path
                                                                    d="m5 7.5 5 5 5-5"
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                />
                                                            </svg>
                                                        </Button>

                                                        {phoneCountryDropdownOpen && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    aria-label="Close country list"
                                                                    className="fixed inset-0 z-40 cursor-default"
                                                                    onClick={() =>
                                                                        setPhoneCountryDropdownOpen(
                                                                            false
                                                                        )
                                                                    }
                                                                />
                                                                <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-64 w-[230px] overflow-y-auto rounded-xl border border-[#e8e1d5] bg-white p-1.5 shadow-xl">
                                                                    {COUNTRY_PHONE_CODES.map(
                                                                        (item) => (
                                                                            <Button
                                                                                key={item.code}
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setPhoneCountryCode(
                                                                                        item.code
                                                                                    );
                                                                                    setPhoneCountryDropdownOpen(
                                                                                        false
                                                                                    );
                                                                                    clearFieldError(
                                                                                        "phone"
                                                                                    );
                                                                                    setConfirmed(
                                                                                        false
                                                                                    );
                                                                                }}
                                                                                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-[#f7f4ed] ${
                                                                                    phoneCountryCode ===
                                                                                    item.code
                                                                                        ? "bg-[#f7f4ed] font-semibold text-[#8b682d]"
                                                                                        : "text-[#292722]"
                                                                                }`}
                                                                            >
                                                                                <img
                                                                                    src={`https://flagcdn.com/w40/${item.flag}.png`}
                                                                                    srcSet={`https://flagcdn.com/w80/${item.flag}.png 2x`}
                                                                                    alt=""
                                                                                    className="h-4 w-6 shrink-0 rounded-[2px] object-cover"
                                                                                />
                                                                                <span className="min-w-0 flex-1 truncate">
                                                                                    {item.name}
                                                                                </span>
                                                                                <span className="text-xs text-[#777166]">
                                                                                    {item.code}
                                                                                </span>
                                                                            </Button>
                                                                        )
                                                                    )}
                                                                </div>
                                                            </>
                                                        )}
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        <input
                                            type="tel"
                                            inputMode="numeric"
                                            autoComplete="tel-national"
                                            maxLength={10}
                                            value={rawCustomerPhone}
                                            onChange={(e) => {
                                                const digitsOnly = e.target.value
                                                    .replace(/\D/g, "")
                                                    .slice(0, 10);

                                                setCustomerPhoneInput(digitsOnly);
                                                clearFieldError("phone");
                                                setConfirmed(false);
                                            }}
                                            placeholder="10-digit number"
                                            aria-invalid={Boolean(fieldErrors.phone)}
                                            className={`${getInputClass("phone")} mt-0 block h-12 min-h-12 flex-1 box-border`}
                                        />
                                    </div>
                                    {fieldErrors.phone && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.phone}
                                        </p>
                                    )}
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Street Address / House No. <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={streetAddress}
                                        onChange={(e) => {
                                            setStreetInput(e.target.value);
                                            clearFieldError("streetAddress");
                                            setConfirmed(false);
                                        }}
                                        placeholder="e.g. Unit 4B, 123 Example Street"
                                        aria-invalid={Boolean(fieldErrors.streetAddress)}
                                        className={getInputClass("streetAddress")}
                                    />
                                    {fieldErrors.streetAddress && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.streetAddress}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Region <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={selectedRegionCode}
                                        onChange={(e) => handleRegionChange(e.target.value)}
                                        disabled={addressLoading.regions}
                                        aria-invalid={Boolean(fieldErrors.region)}
                                        className={getInputClass("region")}
                                    >
                                        <option value="">
                                            {addressLoading.regions
                                                ? "Loading regions..."
                                                : "Select region"}
                                        </option>
                                        {regions.map((item) => (
                                            <option key={item.code} value={item.code}>
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                    {fieldErrors.region && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.region}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Province <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={selectedProvinceCode}
                                        onChange={(e) => handleProvinceChange(e.target.value)}
                                        disabled={
                                            !selectedRegionCode ||
                                            addressLoading.provinces ||
                                            provinces.length === 0
                                        }
                                        aria-invalid={Boolean(fieldErrors.province)}
                                        className={getInputClass("province")}
                                    >
                                        <option value="">
                                            {addressLoading.provinces
                                                ? "Loading provinces..."
                                                : provinces.length === 0 &&
                                                    selectedRegionCode
                                                  ? "Not applicable (NCR)"
                                                  : "Select province"}
                                        </option>
                                        {provinces.map((item) => (
                                            <option key={item.code} value={item.code}>
                                                {item.name}
                                            </option>
                                        ))}
                                        {selectedRegionCode && (
                                            <option value="none">
                                                {provinces.length === 0
                                                    ? "Metro Manila (NCR)"
                                                    : "Independent city (HUC)"}
                                            </option>
                                        )}
                                    </select>
                                    {fieldErrors.province && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.province}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        City / Municipality <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={selectedCityCode}
                                        onChange={(e) => handleCityChange(e.target.value)}
                                        disabled={!selectedProvinceCode || addressLoading.cities}
                                        aria-invalid={Boolean(fieldErrors.city)}
                                        className={getInputClass("city")}
                                    >
                                        <option value="">
                                            {addressLoading.cities
                                                ? "Loading cities..."
                                                : "Select city / municipality"}
                                        </option>
                                        {cities.map((item) => (
                                            <option key={item.code} value={item.code}>
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                    {fieldErrors.city && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.city}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                        Barangay <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={selectedBarangayCode}
                                        onChange={(e) => handleBarangayChange(e.target.value)}
                                        disabled={!selectedCityCode || addressLoading.barangays}
                                        aria-invalid={Boolean(fieldErrors.barangay)}
                                        className={getInputClass("barangay")}
                                    >
                                        <option value="">
                                            {addressLoading.barangays
                                                ? "Loading barangays..."
                                                : "Select barangay"}
                                        </option>
                                        {barangays.map((item) => (
                                            <option key={item.code} value={item.code}>
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                    {fieldErrors.barangay && (
                                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                            {fieldErrors.barangay}
                                        </p>
                                    )}
                                </div>

                                {addressLoadError && (
                                    <p className="sm:col-span-2 text-xs font-medium text-red-600">
                                        {addressLoadError}
                                    </p>
                                )}

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                            Postal Code <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={postalCode}
                                            onChange={(e) => {
                                                setPostalInput(e.target.value);
                                                clearFieldError("postalCode");
                                                setConfirmed(false);
                                            }}
                                            placeholder="e.g. 1200"
                                            aria-invalid={Boolean(fieldErrors.postalCode)}
                                            className={getInputClass("postalCode")}
                                        />
                                        {fieldErrors.postalCode && (
                                            <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                                {fieldErrors.postalCode}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-medium uppercase tracking-wider text-[#aaa49a]">
                                            Country <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={country}
                                            onChange={(e) => {
                                                setCountryInput(e.target.value);
                                                clearFieldError("country");
                                                setConfirmed(false);
                                            }}
                                            placeholder="e.g. Philippines"
                                            aria-invalid={Boolean(fieldErrors.country)}
                                            className={getInputClass("country")}
                                        />
                                        {fieldErrors.country && (
                                            <p className="mt-1.5 text-[11px] font-medium text-red-600">
                                                {fieldErrors.country}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* ORDER ITEMS */}
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <div className="mb-6 flex items-center justify-between">
                                <div>
                                    <h2 className="text-sm font-semibold text-[#292722]">
                                        Order Items
                                    </h2>
                                    <p className="mt-1 text-xs text-[#99938a]">
                                        {cartCount} item(s) in your cart
                                    </p>
                                </div>

                                <Link
                                    href="/products"
                                    className="text-[10px] font-semibold uppercase tracking-wider text-[#a27b31] hover:underline"
                                >
                                    Add More
                                </Link>
                            </div>

                            <div className="divide-y divide-[#f0ede6]">
                                {cartItems.map((item) => {
                                    const isCustom =
                                        Boolean(item.product.is_customizable) ||
                                        Boolean(item.product.product_glb);

                                    return (
                                        <div
                                            key={item.product.id}
                                            className="flex gap-4 py-5 first:pt-0 last:pb-0"
                                        >
                                            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f0eee8] sm:h-28 sm:w-24">
                                                <Image
                                                    src={getImageUrl(item.product.product_image)}
                                                    alt={item.product.product_name || "Product"}
                                                    fill
                                                    sizes="96px"
                                                    unoptimized
                                                    className="object-cover"
                                                />
                                            </div>

                                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="line-clamp-2 text-sm font-semibold text-[#292722]">
                                                            {item.product.product_name}
                                                        </h3>
                                                        {isCustom && (
                                                            <span className="rounded-full bg-[#f5efe0] px-2.5 py-0.5 text-[10px] font-semibold text-[#8c6821]">
                                                                3D Customizable After Payment
                                                            </span>
                                                        )}
                                                    </div>

                                                    <p className="mt-1 text-xs text-[#99938a]">
                                                        {formatPrice(item.product.price)}
                                                    </p>
                                                </div>

                                                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                                    <div className="flex items-center rounded-lg border border-[#e9e5dc]">
                                                        <Button
                                                            type="button"
                                                            onClick={() =>
                                                                handleQuantityChange(
                                                                    item.product.id,
                                                                    item.quantity,
                                                                    -1
                                                                )
                                                            }
                                                            aria-label="Decrease quantity"
                                                            className="px-3 py-1.5 text-sm text-[#777168] hover:text-[#a27b31]"
                                                        >
                                                            −
                                                        </Button>

                                                        <span className="min-w-8 text-center text-xs font-semibold text-[#292722]">
                                                            {item.quantity}
                                                        </span>

                                                        <Button
                                                            type="button"
                                                            onClick={() =>
                                                                handleQuantityChange(
                                                                    item.product.id,
                                                                    item.quantity,
                                                                    1
                                                                )
                                                            }
                                                            aria-label="Increase quantity"
                                                            className="px-3 py-1.5 text-sm text-[#777168] hover:text-[#a27b31]"
                                                        >
                                                            +
                                                        </Button>
                                                    </div>

                                                    <p className="text-sm font-semibold text-[#292722]">
                                                        {formatPrice(
                                                            Number(item.product.price) *
                                                                item.quantity
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                onClick={() => {
                                                    removeFromCart(item.product.id);
                                                    setConfirmed(false);
                                                }}
                                                aria-label={`Remove ${item.product.product_name}`}
                                                className="self-start text-[#aaa49a] transition hover:text-red-600"
                                            >
                                                <svg
                                                    className="h-4 w-4"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                >
                                                    <path
                                                        d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v6m4-6v6"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                </svg>
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="mt-5 rounded-xl border border-[#e9dec6] bg-[#fcfaf5] p-4 text-xs leading-5 text-[#755a24]">
                                <strong>Post-Payment Access:</strong>{" "}
                                {hasCustomizableItems
                                    ? "Once your HitPay payment is confirmed, you will unlock 3D product customization and online artist appointment booking for your items."
                                    : "Once your HitPay payment is confirmed, you will unlock online artist appointment booking for your items."}
                            </div>
                        </section>

                        {/* DEADLINE SELECTION */}
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <div className="mb-6 flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5f1e8]">
                                    <svg
                                        className="h-5 w-5 text-[#a27b31]"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                    >
                                        <rect x="3" y="5" width="18" height="16" rx="2" />
                                        <path d="M16 3v4M8 3v4M3 10h18" />
                                        <path d="m9 15 2 2 4-4" />
                                    </svg>
                                </div>

                                <div>
                                    <h2 className="text-sm font-semibold text-[#292722]">
                                        Preferred Completion Deadline
                                    </h2>
                                    <p className="mt-1 text-xs text-[#99938a]">
                                        Select when you need your order completed.
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#eeeae2] bg-[#faf9f6] p-4 sm:p-6">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <label
                                        htmlFor="order-deadline"
                                        className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#777168]"
                                    >
                                        Choose your deadline
                                    </label>

                                    <span className="rounded-full bg-[#f0e8d5] px-3 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#99752f]">
                                        14 days minimum
                                    </span>
                                </div>

                                <input
                                    id="order-deadline"
                                    type="date"
                                    aria-invalid={Boolean(fieldErrors.deadline)}
                                    min={minimumDeadline}
                                    value={deadline}
                                    onChange={(event) =>
                                        handleDeadlineChange(event.target.value)
                                    }
                                    className={`h-14 w-full cursor-pointer rounded-xl border bg-white px-4 text-sm font-medium text-[#292722] outline-none transition focus:ring-4 ${
                                        fieldErrors.deadline
                                            ? "border-red-500 bg-red-50/60 focus:border-red-500 focus:ring-red-100"
                                            : "border-[#e5dfd2] hover:border-[#c5ad7d] focus:border-[#a27b31] focus:ring-[#a27b31]/10"
                                    }`}
                                />

                                {deadlineError && (
                                    <p className="mt-3 text-xs text-red-600">
                                        {deadlineError}
                                    </p>
                                )}

                                {deadline && (
                                    <div className="mt-5 rounded-xl border border-[#e8e0d0] bg-white p-4">
                                        <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[#aaa49a]">
                                            Your selected deadline
                                        </p>

                                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                                            <p className="text-base font-semibold text-[#292722] sm:text-lg">
                                                {formatDeadline(deadline)}
                                            </p>

                                            <Button
                                                type="button"
                                                onClick={() => {
                                                    setDeadline(minimumDeadline);
                                                    setDeadlineError("");
                                                    setConfirmed(false);
                                                }}
                                                className="text-[10px] font-semibold text-[#a27b31] transition hover:text-[#76571e]"
                                            >
                                                Use earliest date
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* NAMELIST & LOGO FILE UPLOADS */}
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-sm font-semibold text-[#292722]">
                                        Namelist &amp; Logo Attachments
                                    </h2>
                                    <p className="mt-1 text-xs text-[#99938a]">
                                        Optional: Upload up to 3 files total (max 5 MB per file) for engraving names or logos.
                                    </p>
                                </div>

                                <span className="rounded-full bg-[#f5f2eb] px-3 py-1 text-[10px] font-bold text-[#99752f]">
                                    {attachments.length} / {MAX_CHECKOUT_FILES} files
                                </span>
                            </div>

                            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <label
                                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3.5 text-xs font-semibold transition ${
                                        attachments.length >= MAX_CHECKOUT_FILES
                                            ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
                                            : "border-[#C6A15B] bg-[#FAF6EC] text-[#8B6A29] hover:bg-[#F3E9D2]"
                                    }`}
                                >
                                    <span>+ Upload Namelist</span>
                                    <input
                                        type="file"
                                        multiple
                                        disabled={attachments.length >= MAX_CHECKOUT_FILES}
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                                        onChange={(e) => {
                                            handleAttachmentUpload(
                                                "namelist",
                                                e.target.files
                                            );
                                            e.target.value = "";
                                        }}
                                        className="hidden"
                                    />
                                </label>

                                <label
                                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3.5 text-xs font-semibold transition ${
                                        attachments.length >= MAX_CHECKOUT_FILES
                                            ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
                                            : "border-[#171717]/40 bg-[#faf9f6] text-[#292722] hover:border-[#a27b31]"
                                    }`}
                                >
                                    <span>+ Upload Logo</span>
                                    <input
                                        type="file"
                                        multiple
                                        disabled={attachments.length >= MAX_CHECKOUT_FILES}
                                        accept="image/*,.svg,.pdf,.ai,.eps"
                                        onChange={(e) => {
                                            handleAttachmentUpload(
                                                "logo",
                                                e.target.files
                                            );
                                            e.target.value = "";
                                        }}
                                        className="hidden"
                                    />
                                </label>
                            </div>

                            {fileUploadError && (
                                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                    {fileUploadError}
                                </p>
                            )}

                            {attachments.length > 0 && (
                                <div className="mt-4 space-y-2">
                                    {attachments.map((att) => (
                                        <div
                                            key={att.id}
                                            className="flex items-center justify-between gap-3 rounded-xl border border-[#eeeae2] bg-[#faf9f6] px-3.5 py-2.5 text-xs"
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <span
                                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                        att.type === "namelist"
                                                            ? "bg-blue-50 text-blue-700"
                                                            : "bg-amber-50 text-[#987537]"
                                                    }`}
                                                >
                                                    {att.type}
                                                </span>

                                                <span className="truncate font-medium text-[#292722]">
                                                    {att.file.name}
                                                </span>

                                                <span className="shrink-0 text-[11px] text-[#8d887e]">
                                                    {(
                                                        att.file.size /
                                                        (1024 * 1024)
                                                    ).toFixed(2)}{" "}
                                                    MB
                                                </span>
                                            </div>

                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    removeAttachment(att.id)
                                                }
                                                className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* ORDER NOTES */}
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <h2 className="text-sm font-semibold text-[#292722]">
                                Additional Order Notes
                            </h2>

                            <p className="mt-1 text-xs text-[#99938a]">
                                Add any special instructions for your order.
                            </p>

                            <textarea
                                value={orderNotes}
                                onChange={(event) => {
                                    setOrderNotes(event.target.value);
                                    setConfirmed(false);
                                }}
                                rows={4}
                                placeholder="Share engraving details, preferred colors, delivery instructions, or other special requests (optional)."
                                className="mt-5 w-full resize-none rounded-xl border border-[#eeeae2] bg-[#faf9f6] p-4 text-sm text-[#292722] outline-none transition placeholder:text-[#aaa49a] focus:border-[#a27b31] focus:bg-white focus:ring-2 focus:ring-[#a27b31]/10"
                            />
                        </section>
                    </div>

                    {/* RIGHT COLUMN: ORDER SUMMARY & HITPAY */}
                    <aside className="lg:sticky lg:top-24 lg:self-start">
                        <section className="rounded-2xl border border-[#e9e2d5] bg-white p-5 shadow-[0_12px_40px_rgba(40,32,16,0.045)] sm:p-7">
                            <h2 className="text-sm font-semibold text-[#292722]">
                                Order Summary
                            </h2>

                            <p className="mt-1 text-xs text-[#99938a]">
                                Review your order, save a quotation, or proceed to secure payment.
                            </p>

                            <div className="mt-6 space-y-4 border-b border-[#eeeae2] pb-6">
                                <div className="flex justify-between text-xs">
                                    <span className="text-[#8d887e]">Items</span>
                                    <span className="font-medium text-[#292722]">
                                        {cartCount}
                                    </span>
                                </div>

                                <div className="flex justify-between text-xs">
                                    <span className="text-[#8d887e]">Subtotal</span>
                                    <span className="font-medium text-[#292722]">
                                        {formatPrice(subtotal)}
                                    </span>
                                </div>

                                <div className="flex justify-between text-xs">
                                    <span className="text-[#8d887e]">Payment Method</span>
                                    <span className="font-semibold text-[#292722]">
                                        HitPay Checkout
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center justify-between py-5">
                                <span className="text-sm font-semibold text-[#292722]">
                                    Total Amount
                                </span>

                                <span className="text-xl font-bold text-[#292722]">
                                    {formatPrice(subtotal)}
                                </span>
                            </div>

                            {/* HITPAY PAYMENT BADGE */}
                            <div className="mb-5 rounded-xl border border-[#e6dfd1] bg-[#faf9f6] p-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold tracking-wide text-[#171715]">
                                        HITPAY PAYMENT GATEWAY
                                    </span>
                                    <span className="rounded bg-[#00296b] px-2 py-0.5 text-[10px] font-bold text-white">
                                        HitPay
                                    </span>
                                </div>

                                <p className="mt-2 text-[11px] leading-5 text-[#777168]">
                                    Pay securely via GCash, Maya, QRPh, Visa/Mastercard, or Online Banking. Your order will be sent to our admins for validation after payment.
                                </p>
                            </div>

                            {!confirmed ? (
                                <Button
                                    type="button"
                                    onClick={handleConfirmDetails}
                                    disabled={!deadline || !minimumDeadline}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#171715] px-5 py-4 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#a27b31] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Confirm Order Details
                                    <svg
                                        className="h-4 w-4"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                    >
                                        <path
                                            d="M5 12h14m-6-6 6 6-6 6"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </Button>
                            ) : (
                                <div className="space-y-3">
                                    <div className="rounded-xl border border-[#dce8dc] bg-[#f3f8f2] p-3.5">
                                        <p className="text-xs font-semibold text-[#426b48]">
                                            ✓ Order details confirmed
                                        </p>
                                        <p className="mt-1 text-[11px] text-[#66816a]">
                                            Proceed to HitPay to complete your payment and unlock product customization.
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-[#e7dcc5] bg-[#fbf8f1] p-4">
                                        <p className="text-xs font-semibold text-[#292722]">
                                            Prefer to pay later?
                                        </p>
                                        <p className="mt-1 text-[11px] leading-5 text-[#777168]">
                                            Save your order as a quotation first. No payment will be collected until you return to My Orders and select Pay Now.
                                        </p>
                                        <Button
                                            type="button"
                                            onClick={handleSaveAsQuotation}
                                            disabled={submittingQuotation || submittingPayment}
                                            className="mt-3 flex w-full items-center justify-center rounded-xl border border-[#a27b31] bg-white px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#8a6625] transition hover:bg-[#f5efe2] disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {submittingQuotation
                                                ? "Saving Quotation..."
                                                : "Save as Quotation"}
                                        </Button>
                                    </div>

                                    <div className="rounded-xl border border-[#e9e2d5] bg-white p-4">
                                        <div className="flex items-start gap-3">
                                            <input
                                                id="accept-sale-terms"
                                                type="checkbox"
                                                required
                                                aria-required="true"
                                                checked={acceptedTerms}
                                                onChange={(event) => {
                                                    setAcceptedTerms(event.target.checked);
                                                    if (event.target.checked) {
                                                        setPaymentError((current) =>
                                                            current.startsWith("Please read and accept") ? "" : current
                                                        );
                                                    }
                                                }}
                                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#a27b31]"
                                            />
                                            <div className="text-xs leading-5 text-[#514d45]">
                                                <label htmlFor="accept-sale-terms" className="cursor-pointer">
                                                    I have read, understood, and agree to the Awards Central Philippines Inc. Terms and Conditions of Sale.
                                                </label>{" "}
                                                <a
                                                    href="/terms-and-conditions.pdf"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="font-semibold text-[#8a6625] underline underline-offset-2 hover:text-[#5e461b]"
                                                >
                                                    Read the full terms
                                                </a>
                                                <p className="mt-1 text-[11px] text-[#8d887e]">
                                                    Acceptance is required before continuing to HitPay.
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* CLOUDFLARE TURNSTILE */}
                                    <div className="rounded-xl border border-[#e9e2d5] bg-[#faf9f6] p-4">
                                        <p className="mb-3 text-center text-xs font-semibold text-[#292722]">
                                            Security Verification
                                        </p>

                                        <div className="flex justify-center">
                                            <TurnstileWidget
                                                key={turnstileKey}
                                                action="checkout_payment"
                                                onVerify={handleTurnstileVerify}
                                            />
                                        </div>

                                        <p className="mt-2 text-center text-[10px] text-[#99938a]">
                                            Complete this verification before proceeding to payment.
                                        </p>
                                    </div>

                                    <Button
                                        type="button"
                                        onClick={handleHitPayPayment}
                                        disabled={
                                            submittingPayment || submittingQuotation || !turnstileToken || !acceptedTerms
                                        }
                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00296b] px-5 py-4 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#001d4d] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {submittingPayment
                                            ? "Connecting to HitPay..."
                                            : !acceptedTerms
                                              ? "Accept Terms to Continue"
                                              : !turnstileToken
                                              ? "Complete Security Verification"
                                              : `Pay ${formatPrice(subtotal)} with HitPay`}
                                    </Button>
                                </div>
                            )}

                            {paymentError && (
                                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                    {paymentError}
                                </div>
                            )}

                            <Link
                                href="/products"
                                className="mt-4 flex w-full items-center justify-center rounded-xl border border-[#e5dfd2] px-5 py-3.5 text-xs font-semibold text-[#777168] transition hover:border-[#a27b31] hover:text-[#99752f]"
                            >
                                Continue Shopping
                            </Link>

                            <div className="mt-6 flex items-center justify-center gap-2 text-[10px] text-[#aaa49a]">
                                <svg
                                    className="h-3.5 w-3.5"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                >
                                    <rect
                                        x="4"
                                        y="10"
                                        width="16"
                                        height="11"
                                        rx="2"
                                    />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                </svg>
                                Secured by HitPay
                            </div>
                        </section>
                    </aside>
                </div>
            </div>
        </main>
    );
}
