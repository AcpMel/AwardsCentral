"use client";
import Button from "@/components/ui/Button";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";

export type NotificationTone = "success" | "error" | "info";

export interface NotificationModalOptions {
    title: string;
    message: string;
    tone?: NotificationTone;
    confirmLabel?: string;
}

interface NotificationContextValue {
    notify: (options: NotificationModalOptions) => void;
    closeNotification: () => void;
}

const NotificationModalContext = createContext<NotificationContextValue>({
    notify: () => {},
    closeNotification: () => {},
});

const NOTIFY_EVENT = "awardscentral:notify";

export function showNotificationModal(options: NotificationModalOptions) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(NOTIFY_EVENT, { detail: options }));
}

export function useNotificationModal() {
    return useContext(NotificationModalContext);
}

export function NotificationModalProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [current, setCurrent] = useState<NotificationModalOptions | null>(
        null
    );

    const notify = useCallback((options: NotificationModalOptions) => {
        setCurrent({
            tone: "success",
            confirmLabel: "Okay, Got It",
            ...options,
        });
    }, []);

    const closeNotification = useCallback(() => {
        setCurrent(null);
    }, []);

    useEffect(() => {
        const handler = (event: Event) => {
            const customEvent = event as CustomEvent<NotificationModalOptions>;
            if (customEvent.detail) {
                notify(customEvent.detail);
            }
        };
        window.addEventListener(NOTIFY_EVENT, handler);
        return () => window.removeEventListener(NOTIFY_EVENT, handler);
    }, [notify]);

    useEffect(() => {
        if (!current) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeNotification();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [current, closeNotification]);

    const tone = current?.tone ?? "success";

    const badgeStyles: Record<NotificationTone, string> = {
        success: "border-emerald-200 bg-emerald-50 text-emerald-700",
        error: "border-red-200 bg-red-50 text-red-700",
        info: "border-[#D4AF37]/40 bg-[#FAF6EC] text-[#987537]",
    };

    const iconSymbol: Record<NotificationTone, string> = {
        success: "✓",
        error: "!",
        info: "i",
    };

    return (
        <NotificationModalContext.Provider
            value={{ notify, closeNotification }}
        >
            {children}

            {current && (
                <div
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeNotification();
                        }
                    }}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="global-notif-title"
                        aria-describedby="global-notif-message"
                        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white shadow-[0_25px_80px_rgba(0,0,0,0.35)]"
                    >
                        <div className="h-1.5 w-full bg-gradient-to-r from-[#8B6A29] via-[#E6C77E] to-[#8B6A29]" />

                        <div className="p-6 sm:p-7">
                            <div className="flex items-start gap-4">
                                <div
                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-lg font-bold ${badgeStyles[tone]}`}
                                >
                                    {iconSymbol[tone]}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <h3
                                        id="global-notif-title"
                                        className="text-lg font-bold text-gray-900"
                                    >
                                        {current.title}
                                    </h3>
                                    <p
                                        id="global-notif-message"
                                        className="mt-1.5 text-sm leading-relaxed text-gray-600"
                                    >
                                        {current.message}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-6 flex justify-end">
                                <Button
                                    type="button"
                                    onClick={closeNotification}
                                    className="rounded-xl bg-[#171717] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#E6C77E] transition hover:bg-[#D4AF37] hover:text-black"
                                >
                                    {current.confirmLabel || "Okay, Got It"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </NotificationModalContext.Provider>
    );
}
