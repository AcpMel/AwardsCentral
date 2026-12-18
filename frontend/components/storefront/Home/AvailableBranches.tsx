
const branches = [
    {
        name: "Manila",
        location: "Quezon City, Metro Manila",
        address:
            "32 DM Building, Visayas Ave, Congressional Ave, Quezon City, 1104 Metro Manila",
        mapQuery:
            "1106, 30 Visayas Ave, Project 8, Quezon City, 1100 Metro Manila, Philippines",
        directionsUrl:
            "https://www.google.com/maps/dir/?api=1&destination=1106%2C%2030%20Visayas%20Ave%2C%20Project%208%2C%20Quezon%20City%2C%201100%20Metro%20Manila%2C%20Philippines",
        number: "01",
    },
    {
        name: "Cebu",
        location: "Mandaue City, Cebu",
        address:
            "Hi-way Central Building (former Royal Christian College) M.C. Briones Highway, Mandaue City, Cebu, Philippines",
        mapQuery:
            "Hi-Way Central, M. C. Briones St, Mandaue, Cebu, Philippines",
        directionsUrl:
            "https://www.google.com/maps/dir/?api=1&destination=Hi-Way%20Central%2C%20M.%20C.%20Briones%20St%2C%20Mandaue%2C%20Cebu%2C%20Philippines",
        number: "02",
    },
    {
        name: "Cagayan de Oro",
        location: "Lapasan, Cagayan de Oro City",
        address:
            "PS Agro Inc, Lapasan National Highway, Cagayan De Oro City",
        mapQuery:
            "FMM5+R4J, National Highway, Cagayan De Oro City, Misamis Oriental, Philippines",
        directionsUrl:
            "https://www.google.com/maps/dir/?api=1&destination=FMM5%2BR4J%2C%20National%20Highway%2C%20Cagayan%20De%20Oro%20City%2C%20Misamis%20Oriental%2C%20Philippines",
        number: "03",
    },
];

function LocationIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-5 w-5"
            aria-hidden="true"
        >
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0z" />
            <circle cx="12" cy="10" r="2.5" />
        </svg>
    );
}

function ArrowIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
            aria-hidden="true"
        >
            <path d="M5 12h14m-6-6l6 6-6 6" />
        </svg>
    );
}

function MapIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-4 w-4"
            aria-hidden="true"
        >
            <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z" />
            <path d="M9 3v15m6-12v15" />
        </svg>
    );
}

export default function AvailableBranches() {
    return (
        <section
            id="branches"
            className="relative overflow-hidden bg-[#F7F6F2] px-5 py-20 sm:px-8 sm:py-24 lg:px-10"
        >
            {/* SUBTLE BACKGROUND DECORATION */}
            <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-[#D4AF37]/10" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-[#D4AF37]/10" />

            <div className="relative mx-auto max-w-7xl">
                {/* SECTION HEADER */}
                <div className="mx-auto max-w-3xl text-center">
                    <div className="mb-5 inline-flex items-center gap-3">
                        <span className="h-px w-8 bg-[#C6A15B]" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#987537]">
                            Our Presence
                        </span>
                        <span className="h-px w-8 bg-[#C6A15B]" />
                    </div>

                    <h2 className="text-3xl font-semibold tracking-tight text-[#171717] sm:text-4xl md:text-5xl">
                        Serving Across the{" "}
                        <span className="font-serif text-[#A8843D]">
                            Philippines
                        </span>
                    </h2>

                    <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-[#77736B] sm:text-base">
                        Wherever recognition takes you, Awards Central is
                        within reach. Visit one of our branches for quality
                        awards and personalized assistance.
                    </p>
                </div>

                {/* BRANCH CARDS */}
                <div className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
                    {branches.map((branch) => (
                        <article
                            key={branch.name}
                            className="group overflow-hidden rounded-2xl border border-[#E4E0D7] bg-white shadow-[0_8px_30px_rgba(23,23,23,0.035)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C6A15B]/60 hover:shadow-[0_18px_45px_rgba(23,23,23,0.09)]"
                        >
                            {/* MAP PREVIEW */}
                            <div className="relative h-[220px] overflow-hidden bg-[#E9E6DF]">
                                <iframe
                                    title={`${branch.name} branch location map`}
                                    src={`https://www.google.com/maps?q=${encodeURIComponent(branch.mapQuery)}&output=embed`}
                                    width="100%"
                                    height="100%"
                                    style={{ border: 0 }}
                                    loading="lazy"
                                    allowFullScreen
                                    referrerPolicy="no-referrer-when-downgrade"
                                    className="h-full w-full"
                                />

                                {/* BRANCH NUMBER */}
                                <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/70 bg-white/95 px-3 py-2 shadow-sm backdrop-blur-sm">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#B38B3F]" />
                                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#29251D]">
                                        Branch {branch.number}
                                    </span>
                                </div>
                            </div>

                            {/* BRANCH DETAILS */}
                            <div className="p-6 sm:p-7">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A8843D]">
                                            Awards Central
                                        </p>

                                        <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">
                                            {branch.name}
                                        </h3>

                                        <div className="mt-3 flex items-center gap-2 text-sm text-[#77736B]">
                                            <span className="text-[#B38B3F]">
                                                <LocationIcon />
                                            </span>
                                            {branch.location}
                                        </div>
                                    </div>

                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E7] text-[#A8843D] transition-colors duration-300 group-hover:bg-[#EDE3CC]">
                                        <LocationIcon />
                                    </div>
                                </div>

                                <div className="my-5 h-px bg-[#ECE9E1]" />

                                <p className="min-h-[48px] text-[12px] leading-6 text-[#77736B]">
                                    {branch.address}
                                </p>

                                {/* DIRECTIONS BUTTON */}
                                <a
                                    href={branch.directionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Get directions to Awards Central ${branch.name}`}
                                    className="group/link mt-6 flex w-full items-center justify-between rounded-xl bg-[#171717] px-5 py-4 text-sm font-semibold text-[#E6C77E] transition-all duration-300 hover:bg-[#29251D] hover:shadow-[0_8px_20px_rgba(23,23,23,0.12)]"
                                >
                                    <span className="flex items-center gap-2">
                                        <MapIcon />
                                        Get Directions
                                    </span>

                                    <ArrowIcon />
                                </a>
                            </div>
                        </article>
                    ))}
                </div>

                {/* BOTTOM NOTE */}
                <div className="mt-12 flex flex-col items-center justify-center gap-3 border-t border-[#E3DED3] pt-8 text-center sm:flex-row">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDE5D4] text-[#A8843D]">
                        <LocationIcon />
                    </div>

                    <p className="text-sm leading-6 text-[#77736B]">
                        Visit our nearest branch and let us help you make
                        every achievement memorable.
                    </p>
                </div>
            </div>
        </section>
    );
}
