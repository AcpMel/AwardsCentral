
"use client";
import Button from "@/components/ui/Button";

import { useRef, useState, type FormEvent } from "react";

import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { orderService } from "@/services/order.service";
import type { ArtistAppointment, OrderItem } from "@/types/order";

const TIME_SLOTS = [
    "09:00 AM - 10:00 AM",
    "10:30 AM - 11:30 AM",
    "01:30 PM - 02:30 PM",
    "03:00 PM - 04:00 PM",
    "04:30 PM - 05:30 PM",
];

/**
 * Returns the earliest available appointment date.
 * Today + 4 days means today and the next 3 days are disabled.
 *
 * Uses local date values to avoid UTC/timezone conversion issues.
 */
function getMinimumAppointmentDate(): string {
    const date = new Date();

    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 4);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

interface ArtistAppointmentSectionProps {
    orderItem: OrderItem;
    customizationId?: number | null;
    existingAppointments: ArtistAppointment[];
    onAppointmentCreated: () => Promise<void> | void;
    allowToggle?: boolean;
    subtitle?: string;
}

export default function ArtistAppointmentSection({
    orderItem,
    customizationId = null,
    existingAppointments,
    onAppointmentCreated,
    allowToggle = true,
    subtitle,
}: ArtistAppointmentSectionProps) {
    const [wantsAppointment, setWantsAppointment] = useState(true);

    const [projectTitleInput, setProjectTitleInput] = useState<string | null>(
        null
    );

    const [minDate, setMinDate] = useState(getMinimumAppointmentDate);
    const [preferredDate, setPreferredDate] = useState(getMinimumAppointmentDate);

    const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_SLOTS[0]);
    const [appointmentNotes, setAppointmentNotes] = useState("");

    const [bookingAppointment, setBookingAppointment] = useState(false);

    const bookingLockRef = useRef(false);

    const [appointmentMessage, setAppointmentMessage] = useState("");
    const [appointmentError, setAppointmentError] = useState("");

    const defaultProjectTitle = `Artist Consultation (${orderItem.order_number || "Order"})`;

    const projectTitle = projectTitleInput ?? defaultProjectTitle;

    const handleBookAppointment = async (event: FormEvent) => {
        event.preventDefault();

        if (bookingLockRef.current || bookingAppointment) return;

        // Recalculate the minimum date when submitting.
        // This prevents submitting an expired date if the page
        // has remained open across a date change.
        const earliestDate = getMinimumAppointmentDate();

        setMinDate(earliestDate);

        // Validate the selected appointment date.
        if (!preferredDate) {
            const message = "Please select an appointment date.";

            setAppointmentError(message);

            showNotificationModal({
                tone: "error",
                title: "Invalid Appointment Date",
                message,
            });

            return;
        }

        if (preferredDate < earliestDate) {
            const message =
                "Appointments must be scheduled at least 4 days from today. Please select another date.";

            setPreferredDate(earliestDate);
            setAppointmentError(message);

            showNotificationModal({
                tone: "error",
                title: "Appointment Date Not Available",
                message,
            });

            return;
        }

        bookingLockRef.current = true;
        setBookingAppointment(true);
        setAppointmentMessage("");
        setAppointmentError("");

        try {
            const booked = await orderService.createAppointment({
                order_id: orderItem.order_id,
                customization: customizationId || null,
                project_title: projectTitle.trim() || defaultProjectTitle,
                preferred_date: preferredDate,
                preferred_time_slot: preferredTimeSlot,
                meeting_type: "online",
                notes: appointmentNotes.trim(),
            });

            const msg = `Appointment booked for "${booked.project_title}". An administrator will assign an artist shortly.`;

            setAppointmentMessage(msg);

            showNotificationModal({
                tone: "success",
                title: "Appointment Booked",
                message: msg,
            });

            setAppointmentNotes("");

            await onAppointmentCreated();
        } catch (err) {
            const errMsg =
                err instanceof Error
                    ? err.message
                    : "Unable to book artist appointment.";

            setAppointmentError(errMsg);

            showNotificationModal({
                tone: "error",
                title: "Booking Failed",
                message: errMsg,
            });
        } finally {
            bookingLockRef.current = false;
            setBookingAppointment(false);
        }
    };

    return (
        <div className="rounded-2xl border border-[#ebe7de] bg-white p-6 shadow-sm sm:p-8">
            {/* HEADER */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f0ede6] pb-5">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27b31]">
                        Artist Consultation Service
                    </p>

                    <h2 className="mt-1 text-xl font-semibold text-[#292722]">
                        Book an Artist Appointment for This Order
                    </h2>

                    <p className="mt-1 text-sm text-[#777168]">
                        {subtitle ||
                            "Schedule a consultation with an artist for your project and our admin team will assign an artist to assist you."}
                    </p>
                </div>

                {allowToggle && (
                    <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#e5dfd2] bg-[#faf9f6] px-4 py-2.5 text-xs font-semibold text-[#292722]">
                        <input
                            type="checkbox"
                            checked={wantsAppointment}
                            onChange={(e) =>
                                setWantsAppointment(e.target.checked)
                            }
                            className="h-4 w-4 accent-[#a27b31]"
                        />
                        Book an Artist Appointment
                    </label>
                )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
                {existingAppointments.length > 0 ? (
                    <div className="flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm text-emerald-800">
                        An artist appointment is already booked for this order. You can review its schedule and assignment here.
                    </div>
                ) : !allowToggle || wantsAppointment ? (
                    <form
                        onSubmit={handleBookAppointment}
                        className="space-y-4"
                    >
                        {/* PROJECT TITLE */}
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-[#444]">
                                Project Title
                            </label>

                            <input
                                type="text"
                                required
                                value={projectTitle}
                                onChange={(e) =>
                                    setProjectTitleInput(e.target.value)
                                }
                                placeholder="Enter project title"
                                className="w-full rounded-xl border border-[#e5dfd2] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#292722] outline-none focus:border-[#a27b31] focus:bg-white"
                            />
                        </div>

                        {/* DATE AND TIME */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-[#444]">
                                    Preferred Date
                                </label>

                                <input
                                    type="date"
                                    required
                                    min={minDate || undefined}
                                    value={preferredDate}
                                    onChange={(e) =>
                                        setPreferredDate(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-[#e5dfd2] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#292722] outline-none focus:border-[#a27b31] focus:bg-white"
                                />

                                <p className="mt-1.5 text-[11px] leading-5 text-[#a27b31]">
                                    <span className="font-semibold">
                                        Booking notice:
                                    </span>{" "}
                                    Appointments must be booked at least 4 days
                                    in advance. Dates within the next 3 days
                                    are unavailable.
                                </p>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-[#444]">
                                    Preferred Time Slot
                                </label>

                                <select
                                    value={preferredTimeSlot}
                                    onChange={(e) =>
                                        setPreferredTimeSlot(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-[#e5dfd2] bg-[#faf9f6] px-4 py-2.5 text-sm text-[#292722] outline-none focus:border-[#a27b31] focus:bg-white"
                                >
                                    {TIME_SLOTS.map((slot) => (
                                        <option key={slot} value={slot}>
                                            {slot}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* CONSULTATION FORMAT */}
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-[#444]">
                                Consultation Format
                            </label>

                            <div className="rounded-xl border border-[#a27b31]/40 bg-[#f5efe0] px-4 py-2.5 text-xs font-semibold text-[#7a5a1b]">
                                Online Consultation Only (Video / Virtual Meeting)
                            </div>
                        </div>

                        {/* NOTES */}
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-[#444]">
                                Design Brief / Notes for Artist
                            </label>

                            <textarea
                                rows={3}
                                value={appointmentNotes}
                                onChange={(e) =>
                                    setAppointmentNotes(e.target.value)
                                }
                                placeholder="Share engraving text, event details, plate wording, or questions for the artist..."
                                className="w-full resize-none rounded-xl border border-[#e5dfd2] bg-[#faf9f6] p-3.5 text-sm text-[#292722] outline-none focus:border-[#a27b31] focus:bg-white"
                            />
                        </div>

                        {/* SUCCESS MESSAGE */}
                        {appointmentMessage && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                                {appointmentMessage}
                            </div>
                        )}

                        {/* ERROR MESSAGE */}
                        {appointmentError && (
                            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                {appointmentError}
                            </div>
                        )}

                        {/* SUBMIT */}
                        <Button
                            type="submit"
                            disabled={bookingAppointment || !minDate}
                            className="w-full rounded-xl bg-[#171715] px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#a27b31] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {bookingAppointment
                                ? "Booking Appointment..."
                                : "Book Artist Appointment"}
                        </Button>
                    </form>
                ) : (
                    <div className="flex items-center justify-center rounded-xl border border-dashed border-[#ded8cb] bg-[#faf9f6] p-6 text-center text-sm text-[#8d887e]">
                        Toggle &ldquo;Book an Artist Appointment&rdquo; above if
                        you would like an artist assigned to assist with this
                        project.
                    </div>
                )}

                {/* EXISTING APPOINTMENTS */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-[#292722]">
                        Your Booked Appointments for This Order
                    </h3>

                    {existingAppointments.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#ded8cb] bg-[#faf9f6] p-6 text-center text-xs text-[#8d887e]">
                            No artist appointment booked for this order yet.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {existingAppointments.map((appt) => (
                                <div
                                    key={appt.id}
                                    className="rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-4"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-[#292722]">
                                            {appt.project_title}
                                        </p>

                                        <span
                                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${
                                                appt.status === "assigned"
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : appt.status ===
                                                        "completed"
                                                      ? "bg-blue-50 text-blue-700"
                                                      : appt.status ===
                                                          "cancelled"
                                                        ? "bg-red-50 text-red-700"
                                                        : "bg-amber-50 text-amber-700"
                                            }`}
                                        >
                                            {appt.status.replaceAll("_", " ")}
                                        </span>
                                    </div>

                                    <p className="mt-2 text-xs text-[#666]">
                                        {appt.preferred_date} ·{" "}
                                        {appt.preferred_time_slot} · Online
                                        Consultation
                                    </p>

                                    {appt.notes && (
                                        <p className="mt-2 text-xs text-[#777]">
                                            Brief: {appt.notes}
                                        </p>
                                    )}

                                    {appt.artist_details ? (
                                        <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-3 text-xs">
                                            <p className="font-semibold text-emerald-800">
                                                Assigned Artist:{" "}
                                                {appt.artist_details.name}
                                            </p>

                                            {appt.artist_details.specialty && (
                                                <p className="mt-0.5 text-[#666]">
                                                    Specialty:{" "}
                                                    {
                                                        appt.artist_details
                                                            .specialty
                                                    }
                                                </p>
                                            )}

                                            <p className="mt-0.5 text-[#666]">
                                                Contact:{" "}
                                                {appt.artist_details.email}
                                            </p>

                                            {appt.admin_notes && (
                                                <p className="mt-1 text-[#555]">
                                                    Admin Note:{" "}
                                                    {appt.admin_notes}
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="mt-2 text-[11px] font-medium text-amber-700">
                                            Awaiting admin artist assignment
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
