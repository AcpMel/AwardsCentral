
"use client";

import Link from "next/link";

const branches = [
    {
        name: "Manila",
        label: "Head Office",
        address:
            "32 DM Building, Visayas Ave, Congressional Ave, Quezon City, 1104 Metro Manila",
        phones: ["0954 183 1131", "0917 137 0586", "0956 062 9230"],
        email: "sales@awardscentral.com.ph",
    },
    {
        name: "Cebu",
        label: "Cebu Branch",
        address:
            "Hi-way Central Building, M.C. Briones Highway, Mandaue City, Cebu",
        phones: ["0928 590 9188", "0916 298 3941"],
        email: "cebu@awardscentral.com.ph",
    },
    {
        name: "Cagayan de Oro",
        label: "CDO Branch",
        address:
            "PS Agro Inc, Lapasan National Highway, Cagayan de Oro City",
        phones: ["0956 062 9238"],
        email: "cdo@awardscentral.com.ph",
    },
];

function ArrowIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4"
            aria-hidden="true"
        >
            <path
                d="M5 12h14M13 5l7 7-7 7"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function LocationIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            aria-hidden="true"
        >
            <path
                d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <circle
                cx="12"
                cy="10"
                r="2.3"
                stroke="currentColor"
                strokeWidth="1.5"
            />
        </svg>
    );
}

function PhoneIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            aria-hidden="true"
        >
            <path
                d="M7 3h3l2 5-2.2 1.5a14 14 0 0 0 4.7 4.7L16 12l5 2v3c0 1.1-.9 2-2 2C10.7 19 5 13.3 5 5c0-1.1.9-2 2-2Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function MailIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            aria-hidden="true"
        >
            <rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="2"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path
                d="m4 7 8 6 8-6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export default function ContactPage() {
    return (
        <main className="overflow-hidden bg-[#faf9f6] text-[#202020]">

            {/* HERO SECTION */}
            <section className="relative overflow-hidden bg-[#11110f] text-white">

                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_45%,rgba(190,155,83,0.16),transparent_42%)]" />

                <div className="absolute -right-48 -top-48 h-[600px] w-[600px] rounded-full border border-[#c6a66a]/10" />
                <div className="absolute -right-24 -top-24 h-[450px] w-[450px] rounded-full border border-[#c6a66a]/10" />

                <div className="relative mx-auto grid min-h-[590px] max-w-7xl items-center gap-16 px-6 py-24 md:px-10 lg:grid-cols-[1.2fr_0.8fr] lg:py-32">

                    {/* HERO CONTENT */}
                    <div className="relative z-10">

                        <div className="flex items-center gap-3">
                            <span className="h-px w-10 bg-[#c6a66a]" />
                            <span className="text-[10px] font-semibold uppercase tracking-[0.35em] text-[#c6a66a] sm:text-xs">
                                Awards Central Philippines
                            </span>
                        </div>

                        <h1 className="mt-8 text-5xl font-semibold leading-[1.08] tracking-[-0.04em] sm:text-6xl md:text-7xl lg:text-[82px]">
                            Let's make
                            <span className="block font-light italic text-[#c6a66a]">
                                something
                            </span>
                            <span className="block">remarkable.</span>
                        </h1>

                        <p className="mt-8 max-w-xl text-sm leading-8 text-white/55 sm:text-base">
                            Great recognition begins with the right
                            conversation. Connect with our team for
                            personalized awards, corporate recognition,
                            and assistance with your orders.
                        </p>

                        <div className="mt-10 flex flex-wrap gap-4">

                            <a
                                href="mailto:sales@awardscentral.com.ph"
                                className="group inline-flex min-h-14 items-center gap-5 bg-[#c6a66a] px-7 text-xs font-bold uppercase tracking-wider text-[#171612] transition duration-300 hover:bg-[#dfc28a]"
                            >
                                Contact Our Team
                                <ArrowIcon />
                            </a>

                            <a
                                href="#branches"
                                className="inline-flex min-h-14 items-center gap-4 border border-white/20 px-7 text-xs font-semibold uppercase tracking-wider text-white transition duration-300 hover:border-[#c6a66a] hover:text-[#c6a66a]"
                            >
                                Explore Our Branches
                            </a>

                        </div>

                        <div className="mt-16 flex items-center gap-5 border-t border-white/10 pt-7">

                            <div className="flex -space-x-2">
                                {["M", "C", "D"].map((letter) => (
                                    <div
                                        key={letter}
                                        className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#11110f] bg-[#29271f] text-xs font-semibold text-[#d6bc84]"
                                    >
                                        {letter}
                                    </div>
                                ))}
                            </div>

                            <div>
                                <p className="text-sm font-semibold text-white">
                                    We're here to assist.
                                </p>
                                <p className="mt-1 text-xs text-white/40">
                                    Manila · Cebu · Cagayan de Oro
                                </p>
                            </div>

                        </div>

                    </div>

                    {/* HERO CONTACT PANEL */}
                    <div className="relative z-10">

                        <div className="relative border border-white/10 bg-white/[0.045] p-7 backdrop-blur-md sm:p-9">

                            <div className="absolute left-0 top-0 h-16 w-px bg-[#c6a66a]" />

                            <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#c6a66a]">
                                Get in Touch
                            </p>

                            <h2 className="mt-5 text-2xl font-medium leading-snug text-white sm:text-3xl">
                                How can we
                                <span className="block text-white/45">
                                    help you today?
                                </span>
                            </h2>

                            <div className="mt-9 space-y-0">

                                <a
                                    href="mailto:sales@awardscentral.com.ph"
                                    className="group flex items-center gap-5 border-t border-white/10 py-6 transition hover:pl-2"
                                >
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-white/10 text-[#c6a66a] transition group-hover:border-[#c6a66a]/50 group-hover:bg-[#c6a66a]/10">
                                        <MailIcon />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
                                            Email Us
                                        </p>
                                        <p className="mt-2 break-all text-sm font-medium text-white">
                                            sales@awardscentral.com.ph
                                        </p>
                                    </div>

                                    <ArrowIcon />
                                </a>

                                <a
                                    href="tel:09541831131"
                                    className="group flex items-center gap-5 border-t border-white/10 py-6 transition hover:pl-2"
                                >
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-white/10 text-[#c6a66a] transition group-hover:border-[#c6a66a]/50 group-hover:bg-[#c6a66a]/10">
                                        <PhoneIcon />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
                                            Call Our Team
                                        </p>
                                        <p className="mt-2 text-sm font-medium text-white">
                                            0954 183 1131
                                        </p>
                                    </div>

                                    <ArrowIcon />
                                </a>

                                <a
                                    href="#branches"
                                    className="group flex items-center gap-5 border-y border-white/10 py-6 transition hover:pl-2"
                                >
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-white/10 text-[#c6a66a] transition group-hover:border-[#c6a66a]/50 group-hover:bg-[#c6a66a]/10">
                                        <LocationIcon />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
                                            Visit Our Branches
                                        </p>
                                        <p className="mt-2 text-sm font-medium text-white">
                                            Three locations nationwide
                                        </p>
                                    </div>

                                    <ArrowIcon />
                                </a>

                            </div>

                            <p className="mt-7 text-xs leading-6 text-white/35">
                                Your recognition journey matters to us.
                                Let our team help you make it memorable.
                            </p>

                        </div>

                        <div className="mt-4 flex items-center justify-between px-1">
                            <span className="text-[9px] uppercase tracking-[0.25em] text-white/30">
                                Excellence in Recognition
                            </span>
                            <span className="text-[9px] uppercase tracking-[0.25em] text-[#c6a66a]/70">
                                ACP Philippines
                            </span>
                        </div>

                    </div>

                </div>
            </section>

            {/* CONTACT INTRODUCTION */}
            <section className="px-6 py-20 md:px-10 md:py-28">

                <div className="mx-auto max-w-7xl">

                    <div className="grid gap-8 md:grid-cols-2 md:items-end">

                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a78325]">
                                We're Within Reach
                            </p>

                            <h2 className="mt-5 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl md:text-5xl">
                                Personal service.
                                <span className="block font-light text-[#a78325]">
                                    Meaningful recognition.
                                </span>
                            </h2>
                        </div>

                        <p className="max-w-lg text-sm leading-8 text-gray-500 md:justify-self-end md:text-base">
                            Whether you're celebrating an individual
                            achievement or recognizing an entire
                            organization, our team is ready to guide you
                            every step of the way.
                        </p>

                    </div>

                    <div className="mt-14 grid gap-px border border-[#e9e5dc] bg-[#e9e5dc] sm:grid-cols-3">

                        <div className="bg-[#faf9f6] p-7 sm:p-9">
                            <span className="text-xs font-semibold tracking-widest text-[#b18d47]">
                                01
                            </span>
                            <h3 className="mt-6 text-lg font-semibold">
                                Product Assistance
                            </h3>
                            <p className="mt-3 text-sm leading-7 text-gray-500">
                                Get help with product selections,
                                availability, and pricing.
                            </p>
                        </div>

                        <div className="bg-[#faf9f6] p-7 sm:p-9">
                            <span className="text-xs font-semibold tracking-widest text-[#b18d47]">
                                02
                            </span>
                            <h3 className="mt-6 text-lg font-semibold">
                                Custom Awards
                            </h3>
                            <p className="mt-3 text-sm leading-7 text-gray-500">
                                Discuss personalized designs,
                                engraving, and special requirements.
                            </p>
                        </div>

                        <div className="bg-[#faf9f6] p-7 sm:p-9">
                            <span className="text-xs font-semibold tracking-widest text-[#b18d47]">
                                03
                            </span>
                            <h3 className="mt-6 text-lg font-semibold">
                                Corporate Orders
                            </h3>
                            <p className="mt-3 text-sm leading-7 text-gray-500">
                                Connect with our team for events,
                                bulk orders, and corporate recognition.
                            </p>
                        </div>

                    </div>

                </div>
            </section>

            {/* BRANCH LOCATIONS */}
            <section
                id="branches"
                className="bg-[#f0eee8] px-6 py-20 md:px-10 md:py-28"
            >

                <div className="mx-auto max-w-7xl">

                    <div className="flex flex-col gap-7 md:flex-row md:items-end md:justify-between">

                        <div className="max-w-2xl">
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a78325]">
                                Our Locations
                            </p>

                            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
                                Visit us in person.
                            </h2>

                            <p className="mt-5 max-w-xl text-sm leading-8 text-gray-500 md:text-base">
                                Find the nearest Awards Central branch
                                and connect with our local team.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 border-l border-[#c6a66a] pl-5">
                            <span className="text-3xl font-light text-[#a78325]">
                                03
                            </span>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-widest">
                                    Branches
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Across the Philippines
                                </p>
                            </div>
                        </div>

                    </div>

                    <div className="mt-14 grid gap-6 lg:grid-cols-3">

                        {branches.map((branch, index) => {
                            const mapUrl =
                                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.address)}`;

                            return (
                                <article
                                    key={branch.name}
                                    className="group relative flex flex-col overflow-hidden border border-[#e4e0d7] bg-[#faf9f6] transition duration-500 hover:-translate-y-1 hover:border-[#c6a66a] hover:shadow-[0_20px_55px_rgba(40,35,20,0.08)]"
                                >

                                    <div className="h-1 w-full bg-gradient-to-r from-[#a78325] via-[#d4bd87] to-transparent" />

                                    <div className="flex flex-1 flex-col p-7 sm:p-9">

                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a78325]">
                                                {branch.label}
                                            </span>

                                            <span className="text-xs tracking-widest text-gray-300">
                                                0{index + 1}
                                            </span>
                                        </div>

                                        <h3 className="mt-5 text-3xl font-semibold tracking-tight">
                                            {branch.name}
                                        </h3>

                                        <div className="my-7 h-px bg-[#e9e5dc]" />

                                        {/* ADDRESS */}
                                        <div className="flex gap-4">
                                            <div className="mt-0.5 text-[#a78325]">
                                                <LocationIcon />
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                                                    Our Address
                                                </p>

                                                <p className="mt-3 text-sm leading-7 text-gray-600">
                                                    {branch.address}
                                                </p>

                                                <a
                                                    href={mapUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a78325] transition hover:text-black"
                                                >
                                                    Get Directions
                                                    <ArrowIcon />
                                                </a>
                                            </div>
                                        </div>

                                        {/* PHONE */}
                                        <div className="mt-8 flex gap-4">
                                            <div className="mt-0.5 text-[#a78325]">
                                                <PhoneIcon />
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                                                    Contact Numbers
                                                </p>

                                                <div className="mt-3 space-y-3">
                                                    {branch.phones.map((phone) => (
                                                        <a
                                                            key={phone}
                                                            href={`tel:${phone.replace(/\s/g, "")}`}
                                                            className="block w-fit text-sm font-medium text-gray-700 transition hover:text-[#a78325]"
                                                        >
                                                            {phone}
                                                        </a>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* EMAIL */}
                                        <div className="mt-8 border-t border-[#e9e5dc] pt-6">
                                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                                                Email Address
                                            </p>

                                            <a
                                                href={`mailto:${branch.email}`}
                                                className="mt-3 block break-all text-sm font-semibold text-[#a78325] transition hover:text-black"
                                            >
                                                {branch.email}
                                            </a>
                                        </div>

                                    </div>

                                    <a
                                        href={mapUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between border-t border-[#e9e5dc] px-7 py-5 text-xs font-bold uppercase tracking-wider text-gray-500 transition group-hover:bg-[#c6a66a] group-hover:text-[#171612] sm:px-9"
                                    >
                                        View Branch Location
                                        <ArrowIcon />
                                    </a>

                                </article>
                            );
                        })}

                    </div>

                </div>
            </section>

            {/* FINAL CTA */}
            <section className="relative overflow-hidden bg-[#11110f] px-6 py-24 text-center text-white md:px-10 md:py-32">

                <div className="absolute -left-40 -top-40 h-[400px] w-[400px] rounded-full border border-[#c6a66a]/10" />
                <div className="absolute -right-40 -bottom-40 h-[400px] w-[400px] rounded-full border border-[#c6a66a]/10" />

                <div className="relative z-10 mx-auto max-w-3xl">

                    <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-[#c6a66a]">
                        Awards Central Philippines
                    </p>

                    <h2 className="mt-7 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl md:text-6xl">
                        Celebrate achievements.
                        <span className="mt-2 block font-light italic text-[#c6a66a]">
                            Make them unforgettable.
                        </span>
                    </h2>

                    <p className="mx-auto mt-7 max-w-xl text-sm leading-8 text-white/50 md:text-base">
                        Discover meaningful awards and recognition
                        pieces designed to honor every milestone.
                    </p>

                    <Link
                        href="/products"
                        className="mt-10 inline-flex min-h-14 items-center gap-5 bg-[#c6a66a] px-8 text-xs font-bold uppercase tracking-wider text-[#171612] transition duration-300 hover:bg-[#dfc28a]"
                    >
                        Explore Our Collection
                        <ArrowIcon />
                    </Link>

                </div>
            </section>

        </main>
    );
}
