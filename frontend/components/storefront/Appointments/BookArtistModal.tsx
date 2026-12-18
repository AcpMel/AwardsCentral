"use client";
import Button from "@/components/ui/Button";

import { useEffect } from "react";
import type { ArtistAppointment, OrderItem } from "@/types/order";
import ArtistAppointmentSection from "./ArtistAppointmentSection";

interface BookArtistModalProps {
    isOpen: boolean;
    onClose: () => void;
    orderItem: OrderItem;
    customizationId?: number | null;
    existingAppointments: ArtistAppointment[];
    onAppointmentCreated: () => Promise<void> | void;
    subtitle?: string;
}

export default function BookArtistModal({
    isOpen,
    onClose,
    orderItem,
    customizationId = null,
    existingAppointments,
    onAppointmentCreated,
    subtitle,
}: BookArtistModalProps) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="book-artist-modal-title"
                className="my-6 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#FAF9F6] shadow-[0_30px_90px_rgba(0,0,0,0.45)]"
            >
                {/* LUXURY HEADER */}
                <div className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/25 bg-[#111110] px-6 py-5 text-white">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C77E]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                                Online Artist Consultation
                            </span>
                            {orderItem.order_number && (
                                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
                                    Order {orderItem.order_number}
                                </span>
                            )}
                        </div>
                        <h2
                            id="book-artist-modal-title"
                            className="mt-2 font-serif text-xl font-medium text-white sm:text-2xl"
                        >
                            Book an Artist for Order{" "}
                            <span className="text-[#E6C77E]">
                                {orderItem.order_number}
                            </span>
                        </h2>
                    </div>

                    <Button
                        type="button"
                        onClick={onClose}
                        aria-label="Close Book an Artist modal"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-white/75 transition hover:border-[#D4AF37] hover:text-[#E6C77E]"
                    >
                        ✕
                    </Button>
                </div>

                {/* MODAL BODY */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    <ArtistAppointmentSection
                        orderItem={orderItem}
                        customizationId={customizationId}
                        existingAppointments={existingAppointments}
                        onAppointmentCreated={onAppointmentCreated}
                        allowToggle={false}
                        subtitle={
                            subtitle ||
                            "Schedule a 1-on-1 online consultation with an Awards Central artist to review your layout, engraving, and finishing details."
                        }
                    />
                </div>
            </div>
        </div>
    );
}
