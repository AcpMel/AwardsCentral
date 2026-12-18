"use client";

import { useEffect, useRef, useState } from "react";

interface TurnstileRenderOptions {
    sitekey: string;
    action?: string;
    theme?: "light" | "dark" | "auto";
    callback: (token: string) => void;
    "expired-callback"?: () => void;
    "error-callback"?: () => void;
}

interface TurnstileAPI {
    render: (
        container: HTMLElement,
        options: TurnstileRenderOptions
    ) => string;

    remove: (widgetId: string) => void;

    reset: (widgetId?: string) => void;
}

declare global {
    interface Window {
        turnstile?: TurnstileAPI;
    }
}

interface Props {
    onVerify: (token: string) => void;
    action?: string;
}

const TURNSTILE_SCRIPT =
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
    if (typeof window === "undefined") {
        return Promise.reject(
            new Error("Turnstile requires a browser environment.")
        );
    }

    if (window.turnstile) {
        return Promise.resolve();
    }

    if (scriptPromise) {
        return scriptPromise;
    }

    scriptPromise = new Promise<void>((resolve, reject) => {
        const existingScript = document.querySelector<HTMLScriptElement>(
            `script[src="${TURNSTILE_SCRIPT}"]`
        );

        if (existingScript) {
            existingScript.addEventListener("load", () => resolve(), {
                once: true,
            });

            existingScript.addEventListener(
                "error",
                () => reject(new Error("Unable to load Turnstile.")),
                { once: true }
            );

            if (window.turnstile) {
                resolve();
            }

            return;
        }

        const script = document.createElement("script");

        script.src = TURNSTILE_SCRIPT;
        script.async = true;
        script.defer = true;

        script.onload = () => resolve();

        script.onerror = () => {
            scriptPromise = null;
            reject(new Error("Unable to load Turnstile."));
        };

        document.head.appendChild(script);
    });

    return scriptPromise;
}

export default function TurnstileWidget({
    onVerify,
    action = "customer_auth",
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);

    const [error, setError] = useState("");

    const siteKey =
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

    useEffect(() => {
        let active = true;

        async function initializeWidget() {
            if (!siteKey) {
                setError(
                    "Security verification is not configured. Please contact support."
                );
                onVerify("");
                return;
            }

            try {
                await loadTurnstileScript();

                if (!active || !containerRef.current || !window.turnstile) {
                    return;
                }

                const widgetId = window.turnstile.render(
                    containerRef.current,
                    {
                        sitekey: siteKey,
                        action,
                        theme: "dark",

                        callback: (token: string) => {
                            if (!active) return;

                            setError("");
                            onVerify(token);
                        },

                        "expired-callback": () => {
                            if (!active) return;

                            onVerify("");
                            setError(
                                "Your security verification expired. Please verify again."
                            );
                        },

                        "error-callback": () => {
                            if (!active) return;

                            onVerify("");
                            setError(
                                "Security verification failed. Please try again."
                            );
                        },
                    }
                );

                widgetIdRef.current = widgetId;
            } catch {
                if (!active) return;

                setError(
                    "Unable to load security verification. Please refresh and try again."
                );

                onVerify("");
            }
        }

        initializeWidget();

        return () => {
            active = false;

            if (widgetIdRef.current && window.turnstile) {
                try {
                    window.turnstile.remove(widgetIdRef.current);
                } catch {
                    // Ignore cleanup errors.
                }
            }

            widgetIdRef.current = null;
        };
    }, [siteKey, action, onVerify]);

    return (
        <div className="flex w-full flex-col items-center gap-2">
            <div
                ref={containerRef}
                className="flex min-h-[65px] w-full justify-center"
            />

            {error && (
                <p
                    role="alert"
                    className="max-w-sm text-center text-xs text-red-400"
                >
                    {error}
                </p>
            )}
        </div>
    );
}