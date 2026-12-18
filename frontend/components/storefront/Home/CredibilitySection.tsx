const featuredMedia = [
    {
        name: "GMA",
        image: "/images/GMA.png",
    },
    {
        name: "Frontline Pilipinas",
        image: "/images/FRONTLINE.png",
    },
    {
        name: "Pera Paraan",
        image: "/images/Pera_paraan.png",
    },
    {
        name: "Dapat Alam Mo!",
        image: "/images/DAM.png",
    },
];

export default function CredibilitySection() {
    return (
        <section
            aria-labelledby="credibility-heading"
            className="relative isolate overflow-hidden border-y border-[#D4AF37]/15 bg-[#090909] px-5 py-20 text-white sm:px-8 md:py-28 lg:px-16"
        >
            {/* BACKGROUND EFFECTS */}
            <div className="pointer-events-none absolute inset-0 -z-10">
                <div className="absolute left-1/2 top-0 h-[400px] w-[700px] -translate-x-1/2 rounded-full bg-[#D4AF37]/[0.06] blur-[120px]" />
                <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-[#D4AF37]/[0.025] blur-[100px]" />
                <div className="absolute inset-0 opacity-[0.025] [background-image:linear-gradient(rgba(255,255,255,0.15)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.15)_1px,transparent_1px)] [background-size:60px_60px]" />
            </div>

            <div className="relative mx-auto max-w-7xl">
                {/* SECTION HEADING */}
                <div className="mx-auto max-w-3xl text-center">
                    <div className="mb-6 inline-flex items-center gap-3">
                        <span className="h-px w-8 bg-[#D4AF37]/70" />
                        <span className="text-[10px] font-semibold uppercase tracking-[0.35em] text-[#D4AF37] sm:text-xs">
                            Trusted Excellence
                        </span>
                        <span className="h-px w-8 bg-[#D4AF37]/70" />
                    </div>

                    <h2
                        id="credibility-heading"
                        className="font-serif text-4xl font-medium leading-tight tracking-tight text-white sm:text-5xl md:text-6xl"
                    >
                        The Philippines&apos; Premier
                        <span className="mt-2 block text-[#D4AF37]">
                            Awards Manufacturer
                        </span>
                    </h2>

                    <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-white/55 sm:text-base">
                        Recognized by leading names in Philippine media.
                        Our commitment to quality and craftsmanship speaks
                        through every award we create.
                    </p>
                </div>

                {/* FEATURED ON DIVIDER */}
                <div className="mt-16 flex items-center justify-center gap-5">
                    <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#D4AF37]/50 sm:w-24" />

                    <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.35em] text-[#C6A15B] sm:text-xs">
                        As Featured On
                    </span>

                    <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#D4AF37]/50 sm:w-24" />
                </div>

                {/* MEDIA LOGO CARDS */}
                <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                    {featuredMedia.map((media) => (
                        <div
                            key={media.name}
                            className="group relative flex min-h-[160px] flex-col items-center justify-center overflow-hidden rounded-xl border border-white/[0.09] bg-[#111110] px-5 py-8 transition-all duration-500 hover:-translate-y-1 hover:border-[#D4AF37]/40 hover:bg-[#151410] hover:shadow-[0_15px_45px_rgba(212,175,55,0.08)] sm:min-h-[190px] sm:px-7"
                        >
                            {/* TOP GOLD ACCENT */}
                            <div className="absolute left-1/2 top-0 h-px w-0 -translate-x-1/2 bg-[#D4AF37] transition-all duration-500 group-hover:w-1/2" />

                            {/* SUBTLE CARD GLOW */}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#D4AF37]/[0.035] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                            {/* LOGO IMAGE */}
                            <div className="relative flex h-16 w-full items-center justify-center sm:h-20">
                                <img
                                    src={media.image}
                                    alt={`${media.name} logo`}
                                    className="h-full w-full max-w-[190px] object-contain opacity-75 grayscale transition-all duration-500 group-hover:scale-105 group-hover:opacity-100 group-hover:grayscale-0"
                                    loading="lazy"
                                />
                            </div>

                            {/* MEDIA DETAILS */}
                            <div className="relative mt-5 text-center">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70 transition-colors duration-300 group-hover:text-[#E6C77E] sm:text-xs">
                                    {media.name}
                                </p>

                            </div>
                        </div>
                    ))}
                </div>

                {/* BOTTOM ACCENT */}
                <div className="mt-14 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="h-px w-12 bg-[#D4AF37]/50" />

                    <p className="text-[9px] font-medium uppercase tracking-[0.3em] text-white/35 sm:text-[10px]">
                        Excellence Worthy of Recognition
                    </p>
                </div>
            </div>
        </section>
    );
}
