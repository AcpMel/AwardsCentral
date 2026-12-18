
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import TurnstileWidget from "@/components/security/TurnstileWidget";

import GoogleSignInButton from "./GoogleSignInButton";
import { useCustomerAuth } from "./hooks/useCustomerAuth";
import { authService } from "./services/authService";

type AuthMode = "login" | "register" | "forgot";

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const inputClass =
    "w-full rounded-xl border border-[#39362F] bg-[#1D1D1B] px-3.5 py-3 text-sm text-[#F7F5EF] outline-none transition-all duration-200 placeholder:text-[#77736B] hover:border-[#76613B] focus:border-[#C6A15B] focus:bg-[#22221F] focus:ring-4 focus:ring-[#C6A15B]/10";

const labelClass =
    "mb-1.5 block text-[12px] font-semibold tracking-wide text-[#D8D3C7]";

function EyeIcon({ visible }: { visible: boolean }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-5 w-5"
            aria-hidden="true"
        >
            {visible ? (
                <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                    <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1-1.3 2.4-2.7 3.7" />
                    <path d="M6.2 6.2C3.9 7.7 2.6 10 2.5 12c1 2.5 4.5 7 9.5 7 1.4 0 2.7-.3 3.8-.9" />
                </>
            ) : (
                <>
                    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                    <circle cx="12" cy="12" r="3" />
                </>
            )}
        </svg>
    );
}

function MessageIcon({ success = false }: { success?: boolean }) {
    return success ? (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-5 w-5 shrink-0"
        >
            <path d="M20 6L9 17l-5-5" />
        </svg>
    ) : (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-5 w-5 shrink-0"
        >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4m0 4h.01" />
        </svg>
    );
}

export default function CustomerLoginModal({
    isOpen,
    onClose,
    onSuccess,
}: Props) {
    const { login, loginWithGoogle } = useCustomerAuth();

    const [mode, setMode] = useState<AuthMode>("login");
    const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
    const [resetCode, setResetCode] = useState("");
    const [resetNewPassword, setResetNewPassword] = useState("");
    const [resetConfirmPassword, setResetConfirmPassword] = useState("");
    const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

    const submitLockRef = useRef(false);

    // Personal information
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");

    // Shipping address
    const [streetAddress, setStreetAddress] = useState("");
    const [barangay, setBarangay] = useState("");
    const [city, setCity] = useState("");
    const [province, setProvince] = useState("");
    const [postalCode, setPostalCode] = useState("");
    const [country, setCountry] = useState("Philippines");

    // Account credentials
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Cloudflare Turnstile state. A fresh widget is mounted after every
    // protected request because Turnstile tokens are single-use.
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileWidgetKey, setTurnstileWidgetKey] = useState(0);

    function resetTurnstile() {
        setTurnstileToken("");
        setTurnstileWidgetKey((current) => current + 1);
    }

    if (!isOpen) return null;

    function resetMessages() {
        setError("");
        setSuccess("");
    }

    function changeMode(newMode: AuthMode) {
        if (loading) return;

        setMode(newMode);
        resetMessages();
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setForgotStep(1);
        setResetCode("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setDevCodeHint(null);
        resetTurnstile();
    }

    function resetForm() {
        setFirstName("");
        setLastName("");
        setEmail("");
        setPhoneNumber("");

        setStreetAddress("");
        setBarangay("");
        setCity("");
        setProvince("");
        setPostalCode("");
        setCountry("Philippines");

        setPassword("");
        setConfirmPassword("");

        setShowPassword(false);
        setShowConfirmPassword(false);
    }

    function handleClose() {
        if (loading) return;

        resetMessages();
        resetForm();
        setMode("login");
        setForgotStep(1);
        setResetCode("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setDevCodeHint(null);
        resetTurnstile();

        onClose();
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (submitLockRef.current || loading) return;

        resetMessages();

        if (!email.trim()) {
            setError("Please enter your email address.");
            return;
        }

        if (!password) {
            setError("Please enter your password.");
            return;
        }

        if (!turnstileToken) {
            setError("Please complete the security verification.");
            return;
        }

        if (mode === "register") {
            if (!firstName.trim() || !lastName.trim()) {
                setError("Please enter your first name and last name.");
                return;
            }

            const normalizedNumber = phoneNumber.replace(/[\s-]/g, "");
            const mobileRegex = /^(09\d{9}|\+639\d{9})$/;

            if (!mobileRegex.test(normalizedNumber)) {
                setError(
                    "Please enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)."
                );
                return;
            }

            if (!streetAddress.trim()) {
                setError("Please enter your street address.");
                return;
            }

            if (!barangay.trim()) {
                setError("Please enter your barangay.");
                return;
            }

            if (!city.trim()) {
                setError("Please enter your city or municipality.");
                return;
            }

            if (!province.trim()) {
                setError("Please enter your province.");
                return;
            }

            if (!postalCode.trim()) {
                setError("Please enter your postal code.");
                return;
            }

            if (!country.trim()) {
                setError("Please enter your country.");
                return;
            }

            if (password.length < 8) {
                setError("Your password must contain at least 8 characters.");
                return;
            }

            if (password !== confirmPassword) {
                setError("Your passwords do not match.");
                return;
            }
        }

        try {
            submitLockRef.current = true;
            setLoading(true);

            if (mode === "login") {
                await login({
                    email: email.trim(),
                    password,
                    turnstile_token: turnstileToken,
                });

                setEmail("");
                setPassword("");

                onSuccess();
            } else {
                await authService.register({
                    first_name: firstName.trim(),
                    last_name: lastName.trim(),
                    email: email.trim(),
                    phone_number: phoneNumber.replace(/[\s-]/g, ""),
                    street_address: streetAddress.trim(),
                    barangay: barangay.trim(),
                    city: city.trim(),
                    province: province.trim(),
                    postal_code: postalCode.trim(),
                    country: country.trim(),
                    password,
                    confirm_password: confirmPassword,
                    turnstile_token: turnstileToken,
                });

                resetForm();
                setMode("login");

                setSuccess(
                    "Your account has been created successfully. You can now sign in."
                );
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong. Please try again."
            );
        } finally {
            resetTurnstile();
            submitLockRef.current = false;
            setLoading(false);
        }
    }

    async function handleGoogleCredential(credential: string) {
        if (submitLockRef.current || loading) return;

        if (!turnstileToken) {
            setError("Please complete the security verification before continuing with Google.");
            return;
        }

        submitLockRef.current = true;
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            await loginWithGoogle(credential, turnstileToken);
            resetForm();
            onSuccess();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Google sign-in failed. Please try again."
            );
        } finally {
            resetTurnstile();
            submitLockRef.current = false;
            setLoading(false);
        }
    }

    async function handleForgotSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (submitLockRef.current || loading) return;

        submitLockRef.current = true;
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const cleanEmail = email.trim();

            if (!cleanEmail) {
                throw new Error("Please enter your email address.");
            }

            if (forgotStep === 1) {
                if (!turnstileToken) {
                    throw new Error("Please complete the security verification.");
                }

                const res =
                    await authService.requestPasswordReset(cleanEmail, turnstileToken);

                setDevCodeHint(res.dev_code ?? null);
                setSuccess(res.detail);
                setForgotStep(2);
            } else if (forgotStep === 2) {
                const cleanCode = resetCode.trim();

                if (cleanCode.length !== 6) {
                    throw new Error(
                        "Please enter the 6-digit verification code."
                    );
                }

                const res =
                    await authService.verifyPasswordResetCode(
                        cleanEmail,
                        cleanCode
                    );

                setSuccess(res.detail);
                setForgotStep(3);
            } else {
                if (resetNewPassword.length < 8) {
                    throw new Error(
                        "New password must be at least 8 characters long."
                    );
                }

                if (resetNewPassword !== resetConfirmPassword) {
                    throw new Error("New passwords do not match.");
                }

                const res = await authService.confirmPasswordReset({
                    email: cleanEmail,
                    code: resetCode.trim(),
                    new_password: resetNewPassword,
                    new_password_confirm: resetConfirmPassword,
                });

                setMode("login");
                setForgotStep(1);
                setResetCode("");
                setResetNewPassword("");
                setResetConfirmPassword("");
                setDevCodeHint(null);
                setPassword("");
                setSuccess(res.detail);
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to process password reset. Please try again."
            );
        } finally {
            if (forgotStep === 1) resetTurnstile();
            submitLockRef.current = false;
            setLoading(false);
        }
    }

    async function handleResendResetCode() {
        if (submitLockRef.current || loading) return;

        submitLockRef.current = true;
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            if (!turnstileToken) {
                throw new Error("Please complete the security verification.");
            }

            const res =
                await authService.requestPasswordReset(email.trim(), turnstileToken);

            setDevCodeHint(res.dev_code ?? null);
            setSuccess(res.detail);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to resend verification code."
            );
        } finally {
            resetTurnstile();
            submitLockRef.current = false;
            setLoading(false);
        }
    }

    const passwordStrength =
        password.length === 0
            ? 0
            : password.length < 8
              ? 1
              : password.length < 12
                ? 2
                : 3;

    const passwordStrengthLabel = [
        "",
        "Weak password",
        "Good password",
        "Strong password",
    ][passwordStrength];

    const passwordMatches =
        confirmPassword.length > 0 && password === confirmPassword;

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/85 px-4 py-4 backdrop-blur-md sm:px-5 sm:py-6"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) handleClose();
            }}
            onKeyDown={(e) => {
                if (e.key === "Escape") handleClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="customer-auth-title"
                className="relative my-auto flex max-h-[calc(100dvh-32px)] w-full max-w-[420px] flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-[#111110] shadow-[0_25px_80px_rgba(0,0,0,0.75)] sm:max-h-[calc(100dvh-48px)] sm:max-w-[440px] sm:rounded-3xl"
            >
                {/* GOLD ACCENT */}
                <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[#80602D] via-[#E6C77E] to-[#80602D]" />

                {/* CLOSE BUTTON */}
                <Button
                    type="button"
                    onClick={handleClose}
                    disabled={loading}
                    aria-label="Close authentication modal"
                    className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#39362F] bg-[#1D1D1B] text-[#AAA49A] transition-all hover:border-[#C6A15B] hover:bg-[#29251D] hover:text-[#E6C77E] disabled:opacity-40 sm:right-4 sm:top-4"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-4 w-4"
                    >
                        <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                </Button>

                {/* SCROLLABLE MODAL CONTENT */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-5 [scrollbar-width:thin] [scrollbar-color:#514A3D_transparent] sm:px-6 sm:pb-6 sm:pt-6">
                    {/* BRAND */}
                    <div className="mb-4 flex flex-col items-center sm:mb-5">
                        <Image
                            src="/images/acp_logo.png"
                            alt="Awards Central Philippines"
                            width={180}
                            height={100}
                            priority
                            className="h-auto max-h-[52px] w-32 object-contain sm:max-h-[58px] sm:w-36"
                        />

                        <div className="mt-3 flex items-center gap-2.5">
                            <span className="h-px w-6 bg-[#C6A15B]/60" />
                            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#C6A15B]">
                                Awards Central Philippines
                            </p>
                            <span className="h-px w-6 bg-[#C6A15B]/60" />
                        </div>
                    </div>

                    {/* HEADING */}
                    <div className="mb-4 text-center sm:mb-5">
                        <h2
                            id="customer-auth-title"
                            className="text-[23px] font-semibold tracking-tight text-[#F7F5EF] sm:text-[26px]"
                        >
                            {mode === "login"
                                ? "Welcome Back"
                                : mode === "register"
                                  ? "Create Your Account"
                                  : "Reset Your Password"}
                        </h2>

                        <p className="mx-auto mt-1.5 max-w-[330px] text-[12px] leading-relaxed text-[#969187]">
                            {mode === "login"
                                ? "Sign in to discover exceptional awards and manage your account."
                                : mode === "register"
                                  ? "Create an account to enjoy a more convenient shopping experience."
                                  : forgotStep === 1
                                    ? "Enter your account email and we will send a 6-digit verification code."
                                    : forgotStep === 2
                                      ? "Enter the 6-digit code sent to your email address."
                                      : "Choose a strong new password for your account."}
                        </p>
                    </div>

                    {/* AUTH TABS */}
                    {mode !== "forgot" && (
                        <div className="mb-4 grid grid-cols-2 rounded-xl border border-[#39362F] bg-[#191917] p-1">
                            <Button
                                type="button"
                                onClick={() => changeMode("login")}
                                disabled={loading}
                                className={`rounded-lg px-3 py-2.5 text-[12px] font-semibold transition-all duration-200 ${
                                    mode === "login"
                                        ? "bg-[#D4AF37] text-[#171717] shadow-[0_3px_12px_rgba(212,175,55,0.15)]"
                                        : "text-[#969187] hover:text-[#F7F5EF]"
                                }`}
                            >
                                Sign In
                            </Button>

                            <Button
                                type="button"
                                onClick={() => changeMode("register")}
                                disabled={loading}
                                className={`rounded-lg px-3 py-2.5 text-[12px] font-semibold transition-all duration-200 ${
                                    mode === "register"
                                        ? "bg-[#D4AF37] text-[#171717] shadow-[0_3px_12px_rgba(212,175,55,0.15)]"
                                        : "text-[#969187] hover:text-[#F7F5EF]"
                                }`}
                            >
                                Create Account
                            </Button>
                        </div>
                    )}

                    {/* GOOGLE QUICK LOGIN / SIGNUP */}
                    {mode !== "forgot" && (
                        <div className="mb-4 space-y-3">
                            <GoogleSignInButton
                                theme="dark"
                                disabled={loading}
                                label={
                                    mode === "login"
                                        ? "Continue with Google"
                                        : "Sign up with Google"
                                }
                                onCredential={handleGoogleCredential}
                                onError={(msg) => setError(msg)}
                            />

                            <div className="flex items-center gap-3">
                                <span className="h-px flex-1 bg-[#2E2B24]" />
                                <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#7D786E]">
                                    or continue with email
                                </span>
                                <span className="h-px flex-1 bg-[#2E2B24]" />
                            </div>
                        </div>
                    )}

                    {/* SUCCESS */}
                    {success && (
                        <div
                            role="status"
                            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#6D9272]/30 bg-[#1C2920] px-3 py-3 text-xs text-[#A9C8A9]"
                        >
                            <MessageIcon success />
                            <p className="leading-relaxed">{success}</p>
                        </div>
                    )}

                    {/* ERROR */}
                    {error && (
                        <div
                            role="alert"
                            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#B85C50]/30 bg-[#2B1C1A] px-3 py-3 text-xs text-[#E3A39B]"
                        >
                            <MessageIcon />
                            <p className="leading-relaxed">{error}</p>
                        </div>
                    )}

                    {/* CLOUDFLARE TURNSTILE SECURITY VERIFICATION */}
                    {(mode !== "forgot" || forgotStep === 1 || forgotStep === 2) && (
                        <div className="mb-4 flex justify-center rounded-xl border border-[#39362F] bg-[#191917] px-2 py-3">
                            <TurnstileWidget
                                key={turnstileWidgetKey}
                                onVerify={setTurnstileToken}
                                action={mode === "forgot" ? "customer_password_reset" : mode === "register" ? "customer_register" : "customer_login"}
                            />
                        </div>
                    )}

                    {/* FORGOT PASSWORD FLOW */}
                    {mode === "forgot" ? (
                        <form
                            onSubmit={handleForgotSubmit}
                            className="space-y-3.5"
                        >
                            <div className="mb-2 grid grid-cols-3 gap-1.5">
                                {[
                                    { step: 1, label: "1. Email" },
                                    { step: 2, label: "2. Code" },
                                    { step: 3, label: "3. Password" },
                                ].map((item) => (
                                    <div
                                        key={item.step}
                                        className={`rounded-lg border px-1.5 py-2 text-center text-[10px] font-semibold transition-colors ${
                                            forgotStep === item.step
                                                ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#E6C77E]"
                                                : forgotStep > item.step
                                                  ? "border-[#6D9272]/40 bg-[#1C2920] text-[#9FC4A3]"
                                                  : "border-[#2E2B24] bg-[#181816] text-[#7D786E]"
                                        }`}
                                    >
                                        {item.label}
                                    </div>
                                ))}
                            </div>

                            {forgotStep === 1 && (
                                <div>
                                    <label
                                        htmlFor="customer-forgot-email"
                                        className={labelClass}
                                    >
                                        Account Email Address
                                    </label>
                                    <input
                                        id="customer-forgot-email"
                                        type="email"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        placeholder="name@example.com"
                                        autoComplete="email"
                                        required
                                        className={inputClass}
                                    />
                                </div>
                            )}

                            {forgotStep === 2 && (
                                <div className="space-y-3">
                                    <div className="rounded-xl border border-[#2E2B24] bg-[#181816] px-3 py-2.5 text-xs text-[#AAA49A]">
                                        Sending verification code to{" "}
                                        <span className="font-semibold text-[#F7F5EF]">
                                            {email}
                                        </span>
                                    </div>

                                    {devCodeHint && (
                                        <div className="rounded-xl border border-[#C6A15B]/30 bg-[#252015] px-3 py-2.5 text-xs text-[#E6C77E]">
                                            Development verification code:{" "}
                                            <span className="font-mono font-bold tracking-widest">
                                                {devCodeHint}
                                            </span>
                                        </div>
                                    )}

                                    <div>
                                        <label
                                            htmlFor="customer-reset-code"
                                            className={labelClass}
                                        >
                                            6-Digit Verification Code
                                        </label>
                                        <input
                                            id="customer-reset-code"
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={6}
                                            value={resetCode}
                                            onChange={(e) =>
                                                setResetCode(
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        ""
                                                    )
                                                )
                                            }
                                            placeholder="000000"
                                            required
                                            className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between text-xs">
                                        <Button
                                            type="button"
                                            disabled={loading}
                                            onClick={() => {
                                                setForgotStep(1);
                                                setError("");
                                                setSuccess("");
                                            }}
                                            className="text-[#969187] hover:text-[#F7F5EF]"
                                        >
                                            Change email
                                        </Button>
                                        <Button
                                            type="button"
                                            disabled={loading}
                                            onClick={handleResendResetCode}
                                            className="font-semibold text-[#D4AF37] hover:text-[#F0D58F]"
                                        >
                                            Resend code
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {forgotStep === 3 && (
                                <div className="space-y-3">
                                    <div>
                                        <label
                                            htmlFor="customer-reset-new-password"
                                            className={labelClass}
                                        >
                                            New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="customer-reset-new-password"
                                                type={
                                                    showPassword
                                                        ? "text"
                                                        : "password"
                                                }
                                                value={resetNewPassword}
                                                onChange={(e) =>
                                                    setResetNewPassword(
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="At least 8 characters"
                                                autoComplete="new-password"
                                                required
                                                className={`${inputClass} pr-12`}
                                            />
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    setShowPassword(
                                                        !showPassword
                                                    )
                                                }
                                                aria-label={
                                                    showPassword
                                                        ? "Hide password"
                                                        : "Show password"
                                                }
                                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#858077] transition-colors hover:text-[#E6C77E]"
                                            >
                                                <EyeIcon
                                                    visible={showPassword}
                                                />
                                            </Button>
                                        </div>
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="customer-reset-confirm-password"
                                            className={labelClass}
                                        >
                                            Confirm New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="customer-reset-confirm-password"
                                                type={
                                                    showConfirmPassword
                                                        ? "text"
                                                        : "password"
                                                }
                                                value={resetConfirmPassword}
                                                onChange={(e) =>
                                                    setResetConfirmPassword(
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Re-enter new password"
                                                autoComplete="new-password"
                                                required
                                                className={`${inputClass} pr-12`}
                                            />
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    setShowConfirmPassword(
                                                        !showConfirmPassword
                                                    )
                                                }
                                                aria-label={
                                                    showConfirmPassword
                                                        ? "Hide confirm password"
                                                        : "Show confirm password"
                                                }
                                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#858077] transition-colors hover:text-[#E6C77E]"
                                            >
                                                <EyeIcon
                                                    visible={
                                                        showConfirmPassword
                                                    }
                                                />
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <Button
                                type="submit"
                                disabled={loading}
                                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-3.5 text-[12px] font-bold tracking-wide text-[#171717] shadow-[0_5px_20px_rgba(198,161,91,0.12)] transition-all duration-300 hover:from-[#D4AF37] hover:to-[#F0D58F] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading
                                    ? "Please wait..."
                                    : forgotStep === 1
                                      ? "Send Verification Code"
                                      : forgotStep === 2
                                        ? "Verify Code"
                                        : "Reset Password"}
                            </Button>
                        </form>
                    ) : (
                        /* LOGIN / REGISTRATION FORM */
                        <form
                            onSubmit={handleSubmit}
                            className="space-y-3.5"
                        >
                            {mode === "register" && (
                                <>
                                    {/* PERSONAL INFORMATION */}
                                    <section className="space-y-3">
                                        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#C6A15B]">
                                            01 — Personal Information
                                        </p>

                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                            <div>
                                                <label
                                                    htmlFor="customer-first-name"
                                                    className={labelClass}
                                                >
                                                    First Name
                                                </label>
                                                <input
                                                    id="customer-first-name"
                                                    type="text"
                                                    value={firstName}
                                                    onChange={(e) =>
                                                        setFirstName(
                                                            e.target.value
                                                        )
                                                    }
                                                    placeholder="First name"
                                                    autoComplete="given-name"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor="customer-last-name"
                                                    className={labelClass}
                                                >
                                                    Last Name
                                                </label>
                                                <input
                                                    id="customer-last-name"
                                                    type="text"
                                                    value={lastName}
                                                    onChange={(e) =>
                                                        setLastName(
                                                            e.target.value
                                                        )
                                                    }
                                                    placeholder="Last name"
                                                    autoComplete="family-name"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="customer-email"
                                                className={labelClass}
                                            >
                                                Email Address
                                            </label>
                                            <input
                                                id="customer-email"
                                                type="email"
                                                value={email}
                                                onChange={(e) =>
                                                    setEmail(e.target.value)
                                                }
                                                placeholder="name@example.com"
                                                autoComplete="email"
                                                required
                                                className={inputClass}
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="customer-phone"
                                                className={labelClass}
                                            >
                                                Mobile Number
                                            </label>
                                            <input
                                                id="customer-phone"
                                                type="tel"
                                                value={phoneNumber}
                                                onChange={(e) =>
                                                    setPhoneNumber(
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="09XX XXX XXXX"
                                                autoComplete="tel"
                                                inputMode="tel"
                                                required
                                                className={inputClass}
                                            />
                                            <p className="mt-1 text-[10px] text-[#858077]">
                                                Example: 09171234567
                                            </p>
                                        </div>
                                    </section>

                                    <div className="border-t border-[#39362F]" />

                                    {/* SHIPPING ADDRESS */}
                                    <section className="space-y-3">
                                        <div>
                                            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#C6A15B]">
                                                02 — Shipping Address
                                            </p>
                                            <p className="mt-1 text-[10px] text-[#858077]">
                                                Provide your delivery address
                                                for future orders.
                                            </p>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="customer-street"
                                                className={labelClass}
                                            >
                                                Street Address / House No.
                                            </label>
                                            <input
                                                id="customer-street"
                                                type="text"
                                                value={streetAddress}
                                                onChange={(e) =>
                                                    setStreetAddress(
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="House No., Building, Street"
                                                autoComplete="address-line1"
                                                required
                                                className={inputClass}
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="customer-barangay"
                                                className={labelClass}
                                            >
                                                Barangay
                                            </label>
                                            <input
                                                id="customer-barangay"
                                                type="text"
                                                value={barangay}
                                                onChange={(e) =>
                                                    setBarangay(e.target.value)
                                                }
                                                placeholder="Enter your barangay"
                                                required
                                                className={inputClass}
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                            <div>
                                                <label
                                                    htmlFor="customer-city"
                                                    className={labelClass}
                                                >
                                                    City / Municipality
                                                </label>
                                                <input
                                                    id="customer-city"
                                                    type="text"
                                                    value={city}
                                                    onChange={(e) =>
                                                        setCity(e.target.value)
                                                    }
                                                    placeholder="City"
                                                    autoComplete="address-level2"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor="customer-province"
                                                    className={labelClass}
                                                >
                                                    Province
                                                </label>
                                                <input
                                                    id="customer-province"
                                                    type="text"
                                                    value={province}
                                                    onChange={(e) =>
                                                        setProvince(
                                                            e.target.value
                                                        )
                                                    }
                                                    placeholder="Province"
                                                    autoComplete="address-level1"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                            <div>
                                                <label
                                                    htmlFor="customer-postal"
                                                    className={labelClass}
                                                >
                                                    Postal Code
                                                </label>
                                                <input
                                                    id="customer-postal"
                                                    type="text"
                                                    value={postalCode}
                                                    onChange={(e) =>
                                                        setPostalCode(
                                                            e.target.value
                                                        )
                                                    }
                                                    placeholder="Postal code"
                                                    autoComplete="postal-code"
                                                    inputMode="numeric"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor="customer-country"
                                                    className={labelClass}
                                                >
                                                    Country
                                                </label>
                                                <input
                                                    id="customer-country"
                                                    type="text"
                                                    value={country}
                                                    onChange={(e) =>
                                                        setCountry(
                                                            e.target.value
                                                        )
                                                    }
                                                    autoComplete="country-name"
                                                    required
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>
                                    </section>

                                    <div className="border-t border-[#39362F]" />

                                    {/* ACCOUNT SECURITY */}
                                    <section>
                                        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#C6A15B]">
                                            03 — Account Security
                                        </p>
                                    </section>
                                </>
                            )}

                            {/* LOGIN EMAIL */}
                            {mode === "login" && (
                                <div>
                                    <label
                                        htmlFor="customer-login-email"
                                        className={labelClass}
                                    >
                                        Email Address
                                    </label>
                                    <input
                                        id="customer-login-email"
                                        type="email"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        placeholder="name@example.com"
                                        autoComplete="email"
                                        required
                                        className={inputClass}
                                    />
                                </div>
                            )}

                            {/* PASSWORD */}
                            <div>
                                <div className="mb-1.5 flex items-center justify-between gap-2">
                                    <label
                                        htmlFor="customer-password"
                                        className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C6A15B]"
                                    >
                                        Password
                                    </label>

                                    {mode === "login" && (
                                        <Button
                                            type="button"
                                            disabled={loading}
                                            onClick={() =>
                                                changeMode("forgot")
                                            }
                                            className="text-[10px] font-semibold text-[#D4AF37] transition-colors hover:text-[#F0D58F] disabled:opacity-50"
                                        >
                                            Forgot password?
                                        </Button>
                                    )}
                                </div>

                                <div className="relative">
                                    <input
                                        id="customer-password"
                                        type={
                                            showPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        placeholder={
                                            mode === "login"
                                                ? "Enter your password"
                                                : "Create a password"
                                        }
                                        autoComplete={
                                            mode === "login"
                                                ? "current-password"
                                                : "new-password"
                                        }
                                        required
                                        className={`${inputClass} pr-12`}
                                    />

                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#858077] transition-colors hover:text-[#E6C77E]"
                                    >
                                        <EyeIcon visible={showPassword} />
                                    </Button>
                                </div>

                                {mode === "register" && (
                                    <div className="mt-2">
                                        <div className="mb-1.5 flex gap-1.5">
                                            {[1, 2, 3].map((level) => (
                                                <div
                                                    key={level}
                                                    className={`h-1 flex-1 rounded-full transition-colors ${
                                                        passwordStrength >=
                                                        level
                                                            ? passwordStrength ===
                                                              1
                                                                ? "bg-[#B85C50]"
                                                                : passwordStrength ===
                                                                    2
                                                                  ? "bg-[#C6A15B]"
                                                                  : "bg-[#6D9272]"
                                                            : "bg-[#39362F]"
                                                    }`}
                                                />
                                            ))}
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[10px] text-[#858077]">
                                                Use at least 8 characters.
                                            </p>
                                            {passwordStrength > 0 && (
                                                <p className="text-[10px] font-medium text-[#B7A77F]">
                                                    {passwordStrengthLabel}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* CONFIRM PASSWORD */}
                            {mode === "register" && (
                                <div>
                                    <label
                                        htmlFor="customer-confirm-password"
                                        className={labelClass}
                                    >
                                        Confirm Password
                                    </label>

                                    <div className="relative">
                                        <input
                                            id="customer-confirm-password"
                                            type={
                                                showConfirmPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            value={confirmPassword}
                                            onChange={(e) =>
                                                setConfirmPassword(
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Re-enter your password"
                                            autoComplete="new-password"
                                            required
                                            className={`${inputClass} pr-12 ${
                                                confirmPassword &&
                                                !passwordMatches
                                                    ? "border-[#B85C50] focus:border-[#B85C50] focus:ring-[#B85C50]/10"
                                                    : ""
                                            }`}
                                        />

                                        <Button
                                            type="button"
                                            onClick={() =>
                                                setShowConfirmPassword(
                                                    !showConfirmPassword
                                                )
                                            }
                                            aria-label={
                                                showConfirmPassword
                                                    ? "Hide confirm password"
                                                    : "Show confirm password"
                                            }
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#858077] transition-colors hover:text-[#E6C77E]"
                                        >
                                            <EyeIcon
                                                visible={
                                                    showConfirmPassword
                                                }
                                            />
                                        </Button>
                                    </div>

                                    {confirmPassword && (
                                        <p
                                            className={`mt-1.5 text-[10px] ${
                                                passwordMatches
                                                    ? "text-[#9FC4A3]"
                                                    : "text-[#E3A39B]"
                                            }`}
                                        >
                                            {passwordMatches
                                                ? "Passwords match."
                                                : "Passwords do not match."}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* SUBMIT */}
                            <Button
                                type="submit"
                                disabled={loading}
                                className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-3.5 text-[12px] font-bold tracking-wide text-[#171717] shadow-[0_5px_20px_rgba(198,161,91,0.12)] transition-all duration-300 hover:from-[#D4AF37] hover:to-[#F0D58F] hover:shadow-[0_8px_28px_rgba(198,161,91,0.22)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#171717]/30 border-t-[#171717]" />
                                        {mode === "login"
                                            ? "Signing In..."
                                            : "Creating Account..."}
                                    </>
                                ) : (
                                    <>
                                        {mode === "login"
                                            ? "Sign In to Your Account"
                                            : "Create My Account"}

                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.8"
                                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                                        >
                                            <path d="M5 12h14m-6-6l6 6-6 6" />
                                        </svg>
                                    </>
                                )}
                            </Button>
                        </form>
                    )}

                    {/* FOOTER */}
                    <div className="mt-5 border-t border-[#39362F] pt-4 text-center">
                        <p className="text-[11px] text-[#969187]">
                            {mode === "login" ? (
                                <>
                                    New to Awards Central?{" "}
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            changeMode("register")
                                        }
                                        disabled={loading}
                                        className="font-bold text-[#D4AF37] transition-colors hover:text-[#F0D58F]"
                                    >
                                        Create an account
                                    </Button>
                                </>
                            ) : mode === "register" ? (
                                <>
                                    Already have an account?{" "}
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            changeMode("login")
                                        }
                                        disabled={loading}
                                        className="font-bold text-[#D4AF37] transition-colors hover:text-[#F0D58F]"
                                    >
                                        Sign in
                                    </Button>
                                </>
                            ) : (
                                <>
                                    Remembered your password?{" "}
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            changeMode("login")
                                        }
                                        disabled={loading}
                                        className="font-bold text-[#D4AF37] transition-colors hover:text-[#F0D58F]"
                                    >
                                        Back to Sign In
                                    </Button>
                                </>
                            )}
                        </p>

                        <div className="mt-4 flex items-center justify-center gap-2 text-[8px] font-semibold uppercase tracking-[0.2em] text-[#716C62]">
                            <span className="h-px w-5 bg-[#514A3D]" />
                            Crafted for Recognition
                            <span className="h-px w-5 bg-[#514A3D]" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
