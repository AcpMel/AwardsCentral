
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import CustomerLoginModal from "@/components/auth/CustomerLoginModal";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import { useCart } from "@/components/storefront/Cart/CartContext";

const navigationLinks = [
    { name: "Home", href: "/" },
    { name: "Products", href: "/products" },
    { name: "About Us", href: "/about-us" },
    { name: "Contact", href: "/contact" },
];

export default function Navbar() {
    const router = useRouter();
    const pathname = usePathname();

    const {
        customer,
        isAuthenticated,
        isLoading,
        logout,
    } = useCustomerAuth();

    const { cartCount, openCart } = useCart();

    const [isMounted, setIsMounted] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
    const [nextPath, setNextPath] = useState("/products");

    const accountDropdownRef = useRef<HTMLDivElement>(null);

    // Authentication UI is rendered only after browser initialization.
    const isAuthReady = isMounted && !isLoading;

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const customerName =
        [customer?.first_name, customer?.last_name]
            .filter(Boolean)
            .join(" ") ||
        customer?.username ||
        customer?.email ||
        "Customer";

    // Close account dropdown when clicking outside or pressing Escape.
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                accountDropdownRef.current &&
                !accountDropdownRef.current.contains(event.target as Node)
            ) {
                setIsAccountDropdownOpen(false);
            }
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsAccountDropdownOpen(false);
                setIsMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    // Close dropdown and mobile menu when route changes.
    useEffect(() => {
        setIsAccountDropdownOpen(false);
        setIsMenuOpen(false);
    }, [pathname]);

    const handleNavigation = (href: string) => {
        setIsMenuOpen(false);
        setIsAccountDropdownOpen(false);

        if (href === "/products" && !isAuthenticated) {
            setNextPath(href);
            setIsLoginModalOpen(true);
            return;
        }

        router.push(href);
    };

    const handleLoginSuccess = () => {
        setIsLoginModalOpen(false);
        router.push(nextPath);
    };

    const handleSignIn = () => {
        setIsMenuOpen(false);
        setNextPath("/products");
        setIsLoginModalOpen(true);
    };

    const handleSignOut = () => {
        setIsAccountDropdownOpen(false);
        setIsMenuOpen(false);
        logout();
        router.push("/");
    };

    const handleAccountDetails = () => {
        setIsAccountDropdownOpen(false);
        setIsMenuOpen(false);
        router.push("/account");
    };

    const handleMyOrders = () => {
        setIsAccountDropdownOpen(false);
        setIsMenuOpen(false);
        router.push("/account?tab=orders");
    };

    const handleOpenCart = () => {
        setIsMenuOpen(false);
        setIsAccountDropdownOpen(false);
        openCart();
    };

    return (
        <>
            <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#080808]/95 shadow-[0_8px_30px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                <nav className="mx-auto flex h-[78px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">

                    {/* LOGO */}
                    <Link
                        href="/"
                        className="relative flex shrink-0 items-center"
                        onClick={() => setIsMenuOpen(false)}
                    >
                        <Image
                            src="/images/acp_logo.png"
                            alt="Awards Central Philippines"
                            width={172}
                            height={58}
                            priority
                            className="h-12 w-auto object-contain transition-opacity duration-300 hover:opacity-80"
                        />
                    </Link>

                    {/* DESKTOP NAVIGATION */}
                    <div className="hidden items-center gap-9 lg:flex">
                        {navigationLinks.map((link) => {
                            const isActive =
                                pathname === link.href ||
                                (link.href !== "/" &&
                                    pathname.startsWith(`${link.href}/`));

                            return (
                                <Button
                                    key={link.name}
                                    onClick={() => handleNavigation(link.href)}
                                    className={`group relative py-2 text-[13px] font-medium tracking-[0.04em] transition-colors duration-300 ${
                                        isActive
                                            ? "text-[#D6B77A]"
                                            : "text-white/75 hover:text-white"
                                    }`}
                                >
                                    {link.name}

                                    <span
                                        className={`absolute bottom-0 left-0 h-px w-full origin-left bg-[#C6A15B] transition-transform duration-300 ${
                                            isActive
                                                ? "scale-x-100"
                                                : "scale-x-0 group-hover:scale-x-100"
                                        }`}
                                    />
                                </Button>
                            );
                        })}
                    </div>

                    {/* DESKTOP RIGHT ACTIONS */}
                    <div className="hidden items-center gap-7 lg:flex">

                        {/* DESKTOP CART BUTTON */}
                        <Button
                            type="button"
                            onClick={handleOpenCart}
                            aria-label="Open shopping cart"
                            className="group relative flex h-10 w-10 items-center justify-center text-white/75 transition-colors duration-300 hover:text-[#D6B77A]"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="21"
                                height="21"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="transition-transform duration-300 group-hover:-translate-y-0.5"
                            >
                                <circle cx="9" cy="21" r="1" />
                                <circle cx="20" cy="21" r="1" />
                                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                            </svg>

                            {isMounted && cartCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#C6A15B] px-1 text-[9px] font-bold text-[#111111]">
                                    {cartCount > 99 ? "99+" : cartCount}
                                </span>
                            )}
                        </Button>

                        {/* CUSTOMER ACCOUNT DROPDOWN */}
                        {!isAuthReady ? (
                            <div
                                className="h-10 w-24"
                                aria-hidden="true"
                            />
                        ) : isAuthenticated ? (
                            <div
                                ref={accountDropdownRef}
                                className="relative"
                            >
                                {/* MY ACCOUNT BUTTON */}
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setIsAccountDropdownOpen((prev) => !prev)
                                    }
                                    aria-expanded={isAccountDropdownOpen}
                                    aria-haspopup="true"
                                    className="group relative flex items-center gap-2 py-2 text-[13px] font-medium tracking-[0.06em] text-[#D6B77A] transition-colors duration-300 hover:text-white"
                                >
                                    My Account

                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="15"
                                        height="15"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className={`transition-transform duration-300 ${
                                            isAccountDropdownOpen
                                                ? "rotate-180"
                                                : ""
                                        }`}
                                    >
                                        <path d="m6 9 6 6 6-6" />
                                    </svg>

                                    <span className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-[#C6A15B] transition-transform duration-300 group-hover:scale-x-100" />
                                </Button>

                                {/* ACCOUNT DROPDOWN PANEL */}
                                <div
                                    className={`absolute right-0 top-full z-50 mt-4 w-[260px] origin-top-right rounded-xl border border-white/[0.09] bg-[#111111] p-2 shadow-[0_15px_45px_rgba(0,0,0,0.45)] transition-all duration-200 ${
                                        isAccountDropdownOpen
                                            ? "visible translate-y-0 scale-100 opacity-100"
                                            : "invisible -translate-y-2 scale-[0.98] opacity-0"
                                    }`}
                                >
                                    {/* CUSTOMER INFORMATION */}
                                    <div className="border-b border-white/[0.08] px-4 py-4">
                                        <p className="truncate text-sm font-medium text-white">
                                            {customerName}
                                        </p>

                                        <p className="mt-1 truncate text-xs text-white/45">
                                            {customer?.email}
                                        </p>
                                    </div>

                                    {/* ACCOUNT DETAILS */}
                                    <Button
                                        type="button"
                                        onClick={handleAccountDetails}
                                        className="group flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-[13px] text-white/70 transition-colors duration-200 hover:bg-white/[0.05] hover:text-[#D6B77A]"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="17"
                                            height="17"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <circle cx="12" cy="8" r="4" />
                                            <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                                        </svg>

                                        Account Details
                                    </Button>

                                    {/* MY ORDERS */}
                                    <Button
                                        type="button"
                                        onClick={handleMyOrders}
                                        className="group flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-[13px] text-white/70 transition-colors duration-200 hover:bg-white/[0.05] hover:text-[#D6B77A]"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="17"
                                            height="17"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                                            <path d="M3 6h18" />
                                            <path d="M16 10a4 4 0 0 1-8 0" />
                                        </svg>

                                        My Orders & Customizations
                                    </Button>

                                    {/* SIGN OUT */}
                                    <Button
                                        type="button"
                                        onClick={handleSignOut}
                                        className="group flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-[13px] text-white/70 transition-colors duration-200 hover:bg-white/[0.05] hover:text-red-400"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="17"
                                            height="17"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                            <path d="M16 17l5-5-5-5" />
                                            <path d="M21 12H9" />
                                        </svg>

                                        Sign Out
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            /* SIGN IN BUTTON */
                            <Button
                                type="button"
                                onClick={handleSignIn}
                                className="group relative py-2 text-[13px] font-medium tracking-[0.06em] text-[#D6B77A] transition-colors duration-300 hover:text-white"
                            >
                                Sign In

                                <span className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-[#C6A15B] transition-transform duration-300 group-hover:scale-x-100" />
                            </Button>
                        )}
                    </div>

                    {/* MOBILE ACTIONS */}
                    <div className="flex items-center gap-4 lg:hidden">

                        {/* MOBILE CART BUTTON */}
                        <Button
                            type="button"
                            onClick={handleOpenCart}
                            aria-label="Open shopping cart"
                            className="relative flex h-10 w-10 items-center justify-center text-white/80 transition-colors duration-300 hover:text-[#D6B77A]"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="21"
                                height="21"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <circle cx="9" cy="21" r="1" />
                                <circle cx="20" cy="21" r="1" />
                                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                            </svg>

                            {isMounted && cartCount > 0 && (
                                <span className="absolute right-0 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#C6A15B] px-1 text-[9px] font-bold text-[#111111]">
                                    {cartCount > 99 ? "99+" : cartCount}
                                </span>
                            )}
                        </Button>

                        {/* MOBILE MENU BUTTON */}
                        <Button
                            type="button"
                            aria-label={
                                isMenuOpen ? "Close menu" : "Open menu"
                            }
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                                setIsMenuOpen((previous) => !previous)
                            }
                            className="group flex h-10 w-10 items-center justify-center text-white transition-colors duration-300 hover:text-[#D6B77A]"
                        >
                            <span className="relative flex h-5 w-6 flex-col items-center justify-center">
                                <span
                                    className={`absolute h-[1.5px] w-6 bg-current transition-all duration-300 ${
                                        isMenuOpen
                                            ? "translate-y-0 rotate-45"
                                            : "-translate-y-[6px]"
                                    }`}
                                />

                                <span
                                    className={`absolute h-[1.5px] w-6 bg-current transition-all duration-300 ${
                                        isMenuOpen
                                            ? "opacity-0"
                                            : "opacity-100"
                                    }`}
                                />

                                <span
                                    className={`absolute h-[1.5px] w-6 bg-current transition-all duration-300 ${
                                        isMenuOpen
                                            ? "translate-y-0 -rotate-45"
                                            : "translate-y-[6px]"
                                    }`}
                                />
                            </span>
                        </Button>
                    </div>
                </nav>

                {/* MOBILE MENU */}
                <div
                    className={`overflow-hidden border-t border-white/[0.06] bg-[#080808] transition-all duration-300 ease-in-out lg:hidden ${
                        isMenuOpen
                            ? "max-h-[600px] opacity-100"
                            : "max-h-0 border-transparent opacity-0"
                    }`}
                >
                    <div className="mx-auto flex max-w-[1440px] flex-col px-6 py-4 sm:px-8">

                        {/* MOBILE NAVIGATION LINKS */}
                        {navigationLinks.map((link, index) => {
                            const isActive =
                                pathname === link.href ||
                                (link.href !== "/" &&
                                    pathname.startsWith(`${link.href}/`));

                            return (
                                <Button
                                    key={link.name}
                                    onClick={() => handleNavigation(link.href)}
                                    style={{
                                        transitionDelay: isMenuOpen
                                            ? `${index * 45}ms`
                                            : "0ms",
                                    }}
                                    className={`flex items-center justify-between border-b border-white/[0.06] py-4 text-left text-sm font-medium tracking-wide transition-all duration-300 ${
                                        isMenuOpen
                                            ? "translate-y-0 opacity-100"
                                            : "-translate-y-2 opacity-0"
                                    } ${
                                        isActive
                                            ? "text-[#D6B77A]"
                                            : "text-white/75 hover:text-white"
                                    }`}
                                >
                                    {link.name}

                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="opacity-50"
                                    >
                                        <path d="m9 18 6-6-6-6" />
                                    </svg>
                                </Button>
                            );
                        })}

                        {/* MOBILE CUSTOMER ACCOUNT */}
                        {!isAuthReady ? (
                            <div
                                className="mt-4 h-12"
                                aria-hidden="true"
                            />
                        ) : isAuthenticated ? (
                            <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">

                                {/* MY ACCOUNT HEADER */}
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setIsAccountDropdownOpen((prev) => !prev)
                                    }
                                    aria-expanded={isAccountDropdownOpen}
                                    className="flex w-full items-center justify-between text-left"
                                >
                                    <span className="text-sm font-medium tracking-[0.06em] text-[#D6B77A]">
                                        My Account
                                    </span>

                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="15"
                                        height="15"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className={`text-[#D6B77A] transition-transform duration-300 ${
                                            isAccountDropdownOpen
                                                ? "rotate-180"
                                                : ""
                                        }`}
                                    >
                                        <path d="m6 9 6 6 6-6" />
                                    </svg>
                                </Button>

                                {/* MOBILE ACCOUNT DROPDOWN */}
                                <div
                                    className={`grid transition-all duration-300 ${
                                        isAccountDropdownOpen
                                            ? "mt-4 grid-rows-[1fr] opacity-100"
                                            : "mt-0 grid-rows-[0fr] opacity-0"
                                    }`}
                                >
                                    <div className="overflow-hidden">
                                        <div className="border-t border-white/[0.08] pt-4">

                                            {/* CUSTOMER INFORMATION */}
                                            <div className="mb-3 border-b border-white/[0.08] pb-4">
                                                <p className="truncate text-sm font-medium text-white">
                                                    {customerName}
                                                </p>

                                                <p className="mt-1 truncate text-xs text-white/40">
                                                    {customer?.email}
                                                </p>
                                            </div>

                                            {/* ACCOUNT DETAILS */}
                                            <Button
                                                type="button"
                                                onClick={handleAccountDetails}
                                                className="flex w-full items-center gap-3 py-3 text-left text-sm text-white/70 transition-colors duration-200 hover:text-[#D6B77A]"
                                            >
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    width="17"
                                                    height="17"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <circle cx="12" cy="8" r="4" />
                                                    <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                                                </svg>

                                                Account Details
                                            </Button>

                                            {/* MY ORDERS */}
                                            <Button
                                                type="button"
                                                onClick={handleMyOrders}
                                                className="flex w-full items-center gap-3 py-3 text-left text-sm text-white/70 transition-colors duration-200 hover:text-[#D6B77A]"
                                            >
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    width="17"
                                                    height="17"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                                                    <path d="M3 6h18" />
                                                    <path d="M16 10a4 4 0 0 1-8 0" />
                                                </svg>

                                                My Orders & Customizations
                                            </Button>

                                            {/* SIGN OUT */}
                                            <Button
                                                type="button"
                                                onClick={handleSignOut}
                                                className="flex w-full items-center gap-3 py-3 text-left text-sm text-white/70 transition-colors duration-200 hover:text-red-400"
                                            >
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    width="17"
                                                    height="17"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                                    <path d="M16 17l5-5-5-5" />
                                                    <path d="M21 12H9" />
                                                </svg>

                                                Sign Out
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* MOBILE SIGN IN */
                            <div className="pt-5 pb-2">
                                <Button
                                    type="button"
                                    onClick={handleSignIn}
                                    className="group inline-flex items-center gap-2 text-sm font-medium tracking-[0.06em] text-[#D6B77A] transition-colors duration-300 hover:text-white"
                                >
                                    Sign In

                                    <span className="transition-transform duration-300 group-hover:translate-x-1">
                                        →
                                    </span>
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* CUSTOMER LOGIN MODAL */}
            <CustomerLoginModal
                isOpen={isLoginModalOpen}
                onClose={() => setIsLoginModalOpen(false)}
                onSuccess={handleLoginSuccess}
            />
        </>
    );
}
