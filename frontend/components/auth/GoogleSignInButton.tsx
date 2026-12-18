
"use client";
import Button from "@/components/ui/Button";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

interface Props {
    onCredential: (credential: string) => void;
    onError?: (message: string) => void;
    disabled?: boolean;
    label?: string;
    theme?: "light" | "dark";
}

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (config: {
                        client_id: string;
                        callback: (response: {
                            credential: string;
                        }) => void;
                    }) => void;
                    renderButton: (
                        parent: HTMLElement,
                        options: {
                            type?: "standard" | "icon";
                            theme?: "outline" | "filled_black";
                            size?: "large" | "medium" | "small";
                            text?: string;
                            shape?: "rectangular" | "pill" | "circle" | "square";
                            width?: number;
                            logo_alignment?: "left" | "center";
                            locale?: string;
                        }
                    ) => void;
                };
            };
        };
    }
}

const GOOGLE_CLIENT_ID =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";

export default function GoogleSignInButton({
    onCredential,
    onError,
    disabled = false,
    label = "Continue with Google",
    theme = "dark",
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLDivElement>(null);

    const callbackRef = useRef(onCredential);
    const errorCallbackRef = useRef(onError);

    const [isReady, setIsReady] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);

    const isDark = theme === "dark";

    useEffect(() => {
        callbackRef.current = onCredential;
        errorCallbackRef.current = onError;
    }, [onCredential, onError]);

    const reportError = useCallback((message: string) => {
        setHasError(true);
        setIsLoading(false);
        errorCallbackRef.current?.(message);
    }, []);

    const initializeGoogle = useCallback(() => {
        if (!window.google?.accounts?.id) {
            reportError("Google Sign-In could not be initialized.");
            return;
        }

        if (!GOOGLE_CLIENT_ID) {
            reportError(
                "Google Sign-In is not configured. Please contact support."
            );
            return;
        }

        try {
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: (response) => {
                    if (!response.credential) {
                        reportError(
                            "Google did not return a valid sign-in credential."
                        );
                        return;
                    }

                    callbackRef.current(response.credential);
                },
            });

            setIsReady(true);
            setIsLoading(false);
            setHasError(false);
        } catch {
            reportError("Unable to initialize Google Sign-In.");
        }
    }, [reportError]);

    useEffect(() => {
        let isMounted = true;

        const loadGoogleScript = () => {
            if (window.google?.accounts?.id) {
                if (isMounted) initializeGoogle();
                return;
            }

            let script = document.querySelector<HTMLScriptElement>(
                'script[src="https://accounts.google.com/gsi/client"]'
            );

            const handleLoad = () => {
                if (isMounted) initializeGoogle();
            };

            const handleError = () => {
                if (isMounted) {
                    reportError(
                        "Unable to load Google Sign-In. Check your internet connection."
                    );
                }
            };

            if (!script) {
                script = document.createElement("script");
                script.src =
                    "https://accounts.google.com/gsi/client";
                script.async = true;
                script.defer = true;
                script.dataset.googleSignin = "true";

                script.addEventListener("load", handleLoad);
                script.addEventListener("error", handleError);

                document.head.appendChild(script);
            } else {
                script.addEventListener("load", handleLoad);
                script.addEventListener("error", handleError);

                // Handle a script that has already loaded.
                if (script.dataset.loaded === "true") {
                    handleLoad();
                }
            }

            const markLoaded = () => {
                if (script) {
                    script.dataset.loaded = "true";
                }
            };

            script.addEventListener("load", markLoaded);

            return () => {
                script?.removeEventListener("load", handleLoad);
                script?.removeEventListener("error", handleError);
                script?.removeEventListener("load", markLoaded);
            };
        };

        const cleanup = loadGoogleScript();

        return () => {
            isMounted = false;
            cleanup?.();
        };
    }, [initializeGoogle, reportError]);

    useEffect(() => {
        if (!isReady || !buttonRef.current || !containerRef.current) {
            return;
        }

        const renderGoogleButton = () => {
            if (
                !buttonRef.current ||
                !containerRef.current ||
                !window.google?.accounts?.id
            ) {
                return;
            }

            const availableWidth =
                Math.floor(
                    containerRef.current.getBoundingClientRect().width
                );

            if (availableWidth <= 0) return;

            buttonRef.current.innerHTML = "";

            window.google.accounts.id.renderButton(
                buttonRef.current,
                {
                    type: "standard",
                    theme: isDark ? "filled_black" : "outline",
                    size: "large",
                    text: "continue_with",
                    shape: "rectangular",
                    width: Math.min(availableWidth, 400),
                    logo_alignment: "center",
                    locale: "en",
                }
            );
        };

        renderGoogleButton();

        const observer = new ResizeObserver(() => {
            renderGoogleButton();
        });

        observer.observe(containerRef.current);

        return () => observer.disconnect();
    }, [isReady, isDark]);

    const handleRetry = () => {
        setHasError(false);
        setIsLoading(true);

        if (window.google?.accounts?.id) {
            initializeGoogle();
            return;
        }

        const script = document.querySelector<HTMLScriptElement>(
            'script[src="https://accounts.google.com/gsi/client"]'
        );

        if (script) {
            script.addEventListener("load", initializeGoogle, {
                once: true,
            });

            script.addEventListener(
                "error",
                () => reportError("Unable to load Google Sign-In."),
                { once: true }
            );

            // If the script is already loaded, initialize immediately.
            if (script.dataset.loaded === "true") {
                initializeGoogle();
            }
        } else {
            reportError("Please refresh the page and try again.");
        }
    };

    return (
        <div className="w-full min-w-0">
            <div
                className={`relative w-full min-w-0 overflow-hidden rounded-xl border p-1 transition-all duration-200 ${
                    isDark
                        ? "border-[#39362F] bg-[#1D1D1B] hover:border-[#76613B]"
                        : "border-gray-200 bg-white hover:border-gray-300"
                } ${disabled ? "pointer-events-none opacity-50" : ""}`}
            >
                {/* Google loading state */}
                {isLoading && !hasError && (
                    <div className="flex h-[44px] w-full items-center justify-center gap-2.5">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#C6A15B]/30 border-t-[#C6A15B]" />
                        <span
                            className={`text-xs font-medium ${
                                isDark
                                    ? "text-[#AAA49A]"
                                    : "text-gray-600"
                            }`}
                        >
                            Preparing Google Sign-In...
                        </span>
                    </div>
                )}

                {/* Google button */}
                {!hasError && (
                    <div
                        ref={containerRef}
                        className={`w-full min-w-0 ${
                            isReady && !isLoading
                                ? "block"
                                : "absolute inset-0 invisible"
                        }`}
                    >
                        <div
                            ref={buttonRef}
                            className="flex min-h-[44px] w-full min-w-0 justify-center overflow-hidden"
                        />
                    </div>
                )}

                {/* Error state */}
                {hasError && (
                    <div className="flex min-h-[44px] w-full flex-col items-center justify-center gap-2 px-2 py-2 text-center">
                        <p
                            className={`text-[11px] ${
                                isDark
                                    ? "text-[#AAA49A]"
                                    : "text-gray-600"
                            }`}
                        >
                            Unable to load Google Sign-In.
                        </p>

                        <Button
                            type="button"
                            onClick={handleRetry}
                            disabled={disabled}
                            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/10 hover:text-[#F0D58F] disabled:opacity-50"
                        >
                            Try again
                        </Button>
                    </div>
                )}
            </div>

            {/* Screen-reader description */}
            <span className="sr-only">{label}</span>
        </div>
    );
}
