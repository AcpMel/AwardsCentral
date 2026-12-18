"use client";
import Button from "@/components/ui/Button";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type FormEvent,
} from "react";

import { useRBACPermissions } from "../hooks/useRBACPermissions";
import { AdminPageSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination from "@/components/admin/AdminTablePagination";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { orderService } from "@/services/order.service";
import type { Artist, ArtistAppointment } from "@/types/order";

function Badge({
    label,
    tone,
}: {
    label: string;
    tone: "green" | "amber" | "red" | "blue" | "slate";
}) {
    const styles: Record<typeof tone, string> = {
        green: "bg-emerald-50 text-emerald-700 border-emerald-200",
        amber: "bg-amber-50 text-amber-700 border-amber-200",
        red: "bg-red-50 text-red-700 border-red-200",
        blue: "bg-blue-50 text-blue-700 border-blue-200",
        slate: "bg-slate-100 text-slate-700 border-slate-200",
    };

    return (
        <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${styles[tone]}`}
        >
            {label}
        </span>
    );
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0) return "A";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminArtistsAppointmentsPage() {
    const { hasPermission, loading: permissionsLoading } =
        useRBACPermissions();

    const canViewPage =
        hasPermission("appointments.view") ||
        hasPermission("artists.view") ||
        hasPermission("appointments.assign") ||
        hasPermission("artists.manage");

    const canAssignArtist = hasPermission("appointments.assign");
    const canAddArtist =
        hasPermission("artists.add") || hasPermission("artists.manage");
    const canEditArtist =
        hasPermission("artists.edit") || hasPermission("artists.manage");
    const canToggleArtist =
        hasPermission("artists.toggle") || hasPermission("artists.manage");

    const [activeTab, setActiveTab] = useState<"appointments" | "artists">(
        "appointments"
    );

    const [appointments, setAppointments] = useState<ArtistAppointment[]>([]);
    const [appointmentsCount, setAppointmentsCount] = useState(0);
    const [appointmentPage, setAppointmentPage] = useState(1);
    const [artists, setArtists] = useState<Artist[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [bannerMessage, setBannerMessage] = useState("");

    // Appointment filters
    const [appointmentSearch, setAppointmentSearch] = useState("");
    const [debouncedAppointmentSearch, setDebouncedAppointmentSearch] = useState("");
    const [appointmentStatusFilter, setAppointmentStatusFilter] = useState("");

    // Artist search
    const [artistSearch, setArtistSearch] = useState("");

    // Assign Artist Modal
    const [selectedAppointment, setSelectedAppointment] =
        useState<ArtistAppointment | null>(null);
    const [assignArtistId, setAssignArtistId] = useState("");
    const [assignStatus, setAssignStatus] =
        useState<ArtistAppointment["status"]>("assigned");
    const [assignAdminNotes, setAssignAdminNotes] = useState("");
    const [savingAssignment, setSavingAssignment] = useState(false);

    // Artist Form Modal
    const [showArtistModal, setShowArtistModal] = useState(false);
    const [editingArtist, setEditingArtist] = useState<Artist | null>(null);
    const [artistForm, setArtistForm] = useState({
        name: "",
        email: "",
        phone_number: "",
        specialty: "",
        bio: "",
        is_active: true,
    });
    const [savingArtist, setSavingArtist] = useState(false);

    const actionLockRef = useRef(false);
    const artistsLoadedRef = useRef(false);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedAppointmentSearch(appointmentSearch.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [appointmentSearch]);

    const fetchData = useCallback(async () => {
        if (!canViewPage) return;

        try {
            setLoading(true);
            const [appointmentsData, artistsData] = await Promise.all([
                orderService.adminGetAppointments({
                    search: debouncedAppointmentSearch,
                    status: appointmentStatusFilter,
                    page: appointmentPage,
                    page_size: 10,
                }),
                artistsLoadedRef.current
                    ? Promise.resolve(null)
                    : orderService.adminGetArtists(),
            ]);
            setAppointments(appointmentsData.results);
            setAppointmentsCount(appointmentsData.count);
            if (artistsData) {
                setArtists(artistsData);
                artistsLoadedRef.current = true;
            }
            setError("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load artists and appointments."
            );
        } finally {
            setLoading(false);
        }
    }, [canViewPage, debouncedAppointmentSearch, appointmentStatusFilter, appointmentPage]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        await fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (permissionsLoading) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await fetchData();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [permissionsLoading, fetchData]);

    const stats = useMemo(() => {
        const totalAppointments = appointmentsCount;
        const pendingAssignment = appointments.filter(
            (a) => a.status === "pending_assignment"
        ).length;
        const assignedCount = appointments.filter(
            (a) => a.status === "assigned"
        ).length;
        const activeArtists = artists.filter((a) => a.is_active).length;

        return {
            totalAppointments,
            pendingAssignment,
            assignedCount,
            activeArtists,
        };
    }, [appointments, appointmentsCount, artists]);

    const filteredArtists = useMemo(() => {
        const term = artistSearch.trim().toLowerCase();
        if (!term) return artists;
        return artists.filter(
            (artist) =>
                artist.name.toLowerCase().includes(term) ||
                artist.email.toLowerCase().includes(term) ||
                (artist.specialty || "").toLowerCase().includes(term)
        );
    }, [artists, artistSearch]);

    const openAssignModal = (appointment: ArtistAppointment) => {
        if (!canAssignArtist) return;
        setSelectedAppointment(appointment);
        setAssignArtistId(
            appointment.assigned_artist
                ? String(appointment.assigned_artist)
                : ""
        );
        setAssignStatus(
            appointment.status === "pending_assignment"
                ? "assigned"
                : appointment.status
        );
        setAssignAdminNotes(appointment.admin_notes || "");
    };

    const handleAssignArtist = async (event: FormEvent) => {
        event.preventDefault();
        if (
            !canAssignArtist ||
            !selectedAppointment ||
            !assignArtistId ||
            actionLockRef.current ||
            savingAssignment
        ) {
            return;
        }

        actionLockRef.current = true;
        setSavingAssignment(true);
        setError("");
        setBannerMessage("");

        try {
            const res = await orderService.adminAssignArtist(
                selectedAppointment.id,
                {
                    artist_id: Number(assignArtistId),
                    status: assignStatus,
                    admin_notes: assignAdminNotes,
                }
            );
            setBannerMessage(res.message);
            showNotificationModal({
                tone: "success",
                title: "Artist Assigned",
                message: res.message,
            });
            setSelectedAppointment(null);
            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to assign artist."
            );
        } finally {
            actionLockRef.current = false;
            setSavingAssignment(false);
        }
    };

    const openCreateArtistModal = () => {
        if (!canAddArtist) return;
        setEditingArtist(null);
        setArtistForm({
            name: "",
            email: "",
            phone_number: "",
            specialty: "",
            bio: "",
            is_active: true,
        });
        setShowArtistModal(true);
    };

    const openEditArtistModal = (artist: Artist) => {
        if (!canEditArtist) return;
        setEditingArtist(artist);
        setArtistForm({
            name: artist.name,
            email: artist.email,
            phone_number: artist.phone_number || "",
            specialty: artist.specialty || "",
            bio: artist.bio || "",
            is_active: artist.is_active,
        });
        setShowArtistModal(true);
    };

    const handleSaveArtist = async (event: FormEvent) => {
        event.preventDefault();
        if (actionLockRef.current || savingArtist) return;
        if (editingArtist && !canEditArtist) return;
        if (!editingArtist && !canAddArtist) return;

        actionLockRef.current = true;
        setSavingArtist(true);
        setError("");
        setBannerMessage("");

        try {
            if (editingArtist) {
                await orderService.adminUpdateArtist(
                    editingArtist.id,
                    artistForm
                );
                const msg = `Updated artist ${artistForm.name}.`;
                setBannerMessage(msg);
                showNotificationModal({
                    tone: "success",
                    title: "Artist Updated",
                    message: msg,
                });
            } else {
                await orderService.adminCreateArtist(artistForm);
                const msg = `Added artist ${artistForm.name}.`;
                setBannerMessage(msg);
                showNotificationModal({
                    tone: "success",
                    title: "Artist Added",
                    message: msg,
                });
            }
            setShowArtistModal(false);
            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to save artist profile."
            );
        } finally {
            actionLockRef.current = false;
            setSavingArtist(false);
        }
    };

    const handleToggleArtistActive = async (artist: Artist) => {
        if (!canToggleArtist || actionLockRef.current) return;
        actionLockRef.current = true;
        setError("");
        setBannerMessage("");
        try {
            await orderService.adminUpdateArtist(artist.id, {
                is_active: !artist.is_active,
            });
            const toggleMsg = `${artist.name} is now ${!artist.is_active ? "active" : "inactive"}.`;
            setBannerMessage(toggleMsg);
            showNotificationModal({
                tone: "success",
                title: "Artist Status Updated",
                message: toggleMsg,
            });
            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to update artist status."
            );
        } finally {
            actionLockRef.current = false;
        }
    };

    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={4} rows={5} />;
    }

    if (!canViewPage) {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                    Access Denied
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                    You need the <code>appointments.view</code> or{" "}
                    <code>artists.view</code> permission to view this page.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Artist services</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Artists &amp; Appointments</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">Manage consultations, assign artists, and maintain your artist directory.</p>
                </div>
                <AdminPageActions>
                    {activeTab === "appointments" ? <ExportCsvButton filename={`artist-appointments-page-${appointmentPage}`} label="Export Page" rows={appointments} columns={[
                        { header: "Appointment ID", value: (appointment) => appointment.id },
                        { header: "Order", value: (appointment) => appointment.order_number },
                        { header: "Customer", value: (appointment) => appointment.customer_name },
                        { header: "Email", value: (appointment) => appointment.customer_email },
                        { header: "Project", value: (appointment) => appointment.project_title },
                        { header: "Date", value: (appointment) => appointment.preferred_date },
                        { header: "Time", value: (appointment) => appointment.preferred_time_slot },
                        { header: "Artist", value: (appointment) => appointment.artist_details?.name || "Unassigned" },
                        { header: "Status", value: (appointment) => appointment.status },
                        { header: "Notes", value: (appointment) => appointment.notes },
                    ]} /> : <ExportCsvButton filename="artists" rows={filteredArtists} columns={[
                        { header: "ID", value: (artist) => artist.id },
                        { header: "Name", value: (artist) => artist.name },
                        { header: "Email", value: (artist) => artist.email },
                        { header: "Phone", value: (artist) => artist.phone_number },
                        { header: "Specialty", value: (artist) => artist.specialty },
                        { header: "Active", value: (artist) => artist.is_active ? "Yes" : "No" },
                        { header: "Assigned appointments", value: (artist) => artist.assigned_count },
                    ]} />}
                    {canAddArtist && <Button type="button" onClick={openCreateArtistModal} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-2.5 text-sm font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">+ Add Artist</Button>}
                    <Button type="button" onClick={() => void loadData()} className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Refresh</Button>
                </AdminPageActions>
            </header>

            {/* KPI SUMMARY */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Total Appointments
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {stats.totalAppointments}
                    </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                        Pending Artist Assignment
                    </p>
                    <p className="mt-2 text-2xl font-bold text-amber-900">
                        {stats.pendingAssignment}
                    </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Assigned Consultations
                    </p>
                    <p className="mt-2 text-2xl font-bold text-emerald-900">
                        {stats.assignedCount}
                    </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                        Active Artists
                    </p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">
                        {stats.activeArtists} / {artists.length}
                    </p>
                </div>
            </div>

            {bannerMessage && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {bannerMessage}
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* TABS */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                <Button
                    type="button"
                    onClick={() => setActiveTab("appointments")}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                        activeTab === "appointments"
                            ? "bg-[#171717] text-white"
                            : "bg-white text-gray-600 hover:bg-gray-100"
                    }`}
                >
                    Artist Appointments ({appointments.length})
                </Button>
                <Button
                    type="button"
                    onClick={() => setActiveTab("artists")}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                        activeTab === "artists"
                            ? "bg-[#171717] text-white"
                            : "bg-white text-gray-600 hover:bg-gray-100"
                    }`}
                >
                    Artists Directory ({artists.length})
                </Button>
            </div>

            {/* TAB 1: APPOINTMENTS */}
            {activeTab === "appointments" && (
                <section className="space-y-4">
                    <div className="admin-filter-bar flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                        <input
                            type="text"
                            value={appointmentSearch}
                            onChange={(e) => { setAppointmentSearch(e.target.value); setAppointmentPage(1); }}
                            placeholder="Search project title, order #, customer, product..."
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37] sm:max-w-md"
                        />

                        <div className="flex flex-wrap gap-1.5">
                            {[
                                { value: "", label: "All" },
                                {
                                    value: "pending_assignment",
                                    label: "Pending",
                                },
                                { value: "assigned", label: "Assigned" },
                                { value: "completed", label: "Completed" },
                                { value: "cancelled", label: "Cancelled" },
                            ].map((opt) => (
                                <Button
                                    key={opt.value || "all"}
                                    type="button"
                                    onClick={() => { setAppointmentStatusFilter(opt.value); setAppointmentPage(1); }}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                        appointmentStatusFilter === opt.value
                                            ? "bg-[#171717] text-[#E6C77E]"
                                            : "border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100"
                                    }`}
                                >
                                    {opt.label}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="admin-data-table min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3.5">
                                            Project &amp; Product
                                        </th>
                                        <th className="px-4 py-3.5">Order</th>
                                        <th className="px-4 py-3.5">
                                            Customer
                                        </th>
                                        <th className="px-4 py-3.5">
                                            Online Schedule
                                        </th>
                                        <th className="px-4 py-3.5">
                                            Assigned Artist
                                        </th>
                                        <th className="px-4 py-3.5">Status</th>
                                        <th className="px-4 py-3.5 text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={7}>
                                                <TableSkeleton rows={5} columns={7} />
                                            </td>
                                        </tr>
                                    ) : appointments.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                className="px-4 py-10 text-center text-gray-500"
                                            >
                                                No artist appointments found.
                                            </td>
                                        </tr>
                                    ) : (
                                        appointments.map((appt) => (
                                            <tr
                                                key={appt.id}
                                                className="hover:bg-gray-50/80"
                                            >
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-gray-900">
                                                        {appt.project_title}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {appt.product_name}
                                                    </p>
                                                    {appt.notes && (
                                                        <p className="mt-1 max-w-xs truncate text-xs text-gray-400">
                                                            {appt.notes}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-medium text-gray-800">
                                                        {appt.order_number}
                                                    </p>
                                                    <Badge
                                                        label={
                                                            appt.order_payment_status
                                                        }
                                                        tone={
                                                            appt.order_payment_status ===
                                                            "completed"
                                                                ? "green"
                                                                : "amber"
                                                        }
                                                    />
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-medium text-gray-800">
                                                        {appt.customer_name}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {appt.customer_email}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 text-xs text-gray-700">
                                                    <p className="font-semibold">
                                                        {appt.preferred_date}
                                                    </p>
                                                    <p>
                                                        {
                                                            appt.preferred_time_slot
                                                        }
                                                    </p>
                                                    <span className="mt-1 inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                                                        Online Consultation
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    {appt.artist_details ? (
                                                        <div>
                                                            <p className="font-semibold text-emerald-700">
                                                                {
                                                                    appt
                                                                        .artist_details
                                                                        .name
                                                                }
                                                            </p>
                                                            <p className="text-xs text-gray-500">
                                                                {
                                                                    appt
                                                                        .artist_details
                                                                        .specialty
                                                                }
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs font-medium text-amber-600">
                                                            Unassigned
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <Badge
                                                        label={appt.status.replaceAll(
                                                            "_",
                                                            " "
                                                        )}
                                                        tone={
                                                            appt.status ===
                                                            "assigned"
                                                                ? "green"
                                                                : appt.status ===
                                                                    "completed"
                                                                  ? "blue"
                                                                  : appt.status ===
                                                                      "cancelled"
                                                                    ? "red"
                                                                    : "amber"
                                                        }
                                                    />
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    {canAssignArtist && (
                                                        <Button
                                                            type="button"
                                                            onClick={() =>
                                                                openAssignModal(
                                                                    appt
                                                                )
                                                            }
                                                            className="rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#D4AF37] hover:text-black"
                                                        >
                                                            {appt.assigned_artist
                                                                ? "Reassign Artist"
                                                                : "Assign Artist"}
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <AdminTablePagination
                            page={appointmentPage}
                            pageSize={10}
                            totalItems={appointmentsCount}
                            onPageChange={setAppointmentPage}
                        />
                    </div>
                </section>
            )}

            {/* TAB 2: ARTISTS DIRECTORY */}
            {activeTab === "artists" && (
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4">
                        <input
                            type="text"
                            value={artistSearch}
                            onChange={(e) => setArtistSearch(e.target.value)}
                            placeholder="Search artists by name, email, or specialty..."
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37] sm:max-w-md"
                        />
                        {canAddArtist && (
                            <Button
                                type="button"
                                onClick={openCreateArtistModal}
                                className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D4AF37] hover:text-black"
                            >
                                + Add Artist
                            </Button>
                        )}
                    </div>

                    {filteredArtists.length === 0 ? (
                        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
                            No artists match your search.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {filteredArtists.map((artist) => (
                                <div
                                    key={artist.id}
                                    className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-[#D4AF37]/60"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-[#E6C77E]">
                                                    {getInitials(artist.name)}
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-gray-900">
                                                        {artist.name}
                                                    </h3>
                                                    <p className="text-xs text-gray-500">
                                                        {artist.email}
                                                    </p>
                                                </div>
                                            </div>

                                            <Badge
                                                label={
                                                    artist.is_active
                                                        ? "Active"
                                                        : "Inactive"
                                                }
                                                tone={
                                                    artist.is_active
                                                        ? "green"
                                                        : "slate"
                                                }
                                            />
                                        </div>

                                        {artist.specialty && (
                                            <p className="mt-3 inline-block rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-[#9a7622]">
                                                {artist.specialty}
                                            </p>
                                        )}

                                        {artist.bio && (
                                            <p className="mt-2.5 text-xs leading-5 text-gray-600">
                                                {artist.bio}
                                            </p>
                                        )}

                                        <p className="mt-3 text-xs text-gray-500">
                                            Assigned Projects:{" "}
                                            <strong className="text-gray-900">
                                                {artist.assigned_count}
                                            </strong>
                                        </p>
                                    </div>

                                    {(canEditArtist || canToggleArtist) && (
                                        <div className="mt-4 flex gap-2 border-t border-gray-100 pt-3">
                                            {canEditArtist && (
                                                <Button
                                                    type="button"
                                                    onClick={() =>
                                                        openEditArtistModal(
                                                            artist
                                                        )
                                                    }
                                                    className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                                >
                                                    Edit
                                                </Button>
                                            )}
                                            {canToggleArtist && (
                                                <Button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleToggleArtistActive(
                                                            artist
                                                        )
                                                    }
                                                    className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                                >
                                                    {artist.is_active
                                                        ? "Deactivate"
                                                        : "Activate"}
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* ASSIGN ARTIST MODAL */}
            {selectedAppointment && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <form
                        onSubmit={handleAssignArtist}
                        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-start justify-between border-b border-gray-200 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">
                                    Assign Artist to Project
                                </h2>
                                <p className="mt-1 text-xs text-gray-500">
                                    {selectedAppointment.project_title} ·{" "}
                                    {selectedAppointment.order_number}
                                </p>
                            </div>
                            <Button
                                type="button"
                                onClick={() => setSelectedAppointment(null)}
                                className="rounded-lg px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
                            >
                                ✕
                            </Button>
                        </div>

                        <div className="mt-4 space-y-2.5 rounded-xl bg-gray-50 p-3.5 text-xs text-gray-700">
                            <p>
                                <strong>Customer:</strong>{" "}
                                {selectedAppointment.customer_name} (
                                {selectedAppointment.customer_email})
                            </p>
                            <p>
                                <strong>Product:</strong>{" "}
                                {selectedAppointment.product_name}
                            </p>
                            <p>
                                <strong>Schedule:</strong>{" "}
                                {selectedAppointment.preferred_date} ·{" "}
                                {selectedAppointment.preferred_time_slot}{" "}
                                (Online Consultation)
                            </p>
                            {selectedAppointment.notes && (
                                <p>
                                    <strong>Customer Brief:</strong>{" "}
                                    {selectedAppointment.notes}
                                </p>
                            )}
                        </div>

                        <div className="mt-4 space-y-4">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Select Artist
                                </label>
                                <select
                                    required
                                    value={assignArtistId}
                                    onChange={(e) =>
                                        setAssignArtistId(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#D4AF37]"
                                >
                                    <option value="">
                                        -- Choose an active artist --
                                    </option>
                                    {artists
                                        .filter((a) => a.is_active)
                                        .map((artist) => (
                                            <option
                                                key={artist.id}
                                                value={artist.id}
                                            >
                                                {artist.name}
                                                {artist.specialty
                                                    ? ` (${artist.specialty})`
                                                    : ""}{" "}
                                                — {artist.assigned_count}{" "}
                                                assigned
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Appointment Status
                                </label>
                                <select
                                    value={assignStatus}
                                    onChange={(e) =>
                                        setAssignStatus(
                                            e.target
                                                .value as ArtistAppointment["status"]
                                        )
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                                >
                                    <option value="assigned">
                                        Artist Assigned
                                    </option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Notes for Customer / Artist
                                </label>
                                <textarea
                                    rows={3}
                                    value={assignAdminNotes}
                                    onChange={(e) =>
                                        setAssignAdminNotes(e.target.value)
                                    }
                                    placeholder="e.g. Online meeting link will be emailed 30 minutes before schedule..."
                                    className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-[#D4AF37]"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <Button
                                type="button"
                                onClick={() => setSelectedAppointment(null)}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={savingAssignment || !assignArtistId}
                                className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D4AF37] hover:text-black disabled:opacity-50"
                            >
                                {savingAssignment
                                    ? "Assigning..."
                                    : "Save Assignment"}
                            </Button>
                        </div>
                    </form>
                </div>
            )}

            {/* ARTIST CREATE / EDIT MODAL */}
            {showArtistModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <form
                        onSubmit={handleSaveArtist}
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                {editingArtist ? "Edit Artist" : "Add Artist"}
                            </h2>
                            <Button
                                type="button"
                                onClick={() => setShowArtistModal(false)}
                                className="text-sm text-gray-500"
                            >
                                ✕
                            </Button>
                        </div>

                        <div className="mt-4 space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={artistForm.name}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            name: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={artistForm.email}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            email: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Phone Number
                                </label>
                                <input
                                    type="text"
                                    value={artistForm.phone_number}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            phone_number: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Specialty
                                </label>
                                <input
                                    type="text"
                                    value={artistForm.specialty}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            specialty: e.target.value,
                                        })
                                    }
                                    placeholder="e.g. 3D Crystal & Glass Engraving"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-gray-700">
                                    Bio
                                </label>
                                <textarea
                                    rows={3}
                                    value={artistForm.bio}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            bio: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
                                />
                            </div>

                            <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                                <input
                                    type="checkbox"
                                    checked={artistForm.is_active}
                                    onChange={(e) =>
                                        setArtistForm({
                                            ...artistForm,
                                            is_active: e.target.checked,
                                        })
                                    }
                                />
                                Active (available for project assignments)
                            </label>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <Button
                                type="button"
                                onClick={() => setShowArtistModal(false)}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={savingArtist}
                                className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D4AF37] hover:text-black disabled:opacity-50"
                            >
                                {savingArtist ? "Saving..." : "Save Artist"}
                            </Button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
