const advantages = [
    {
        number: "01",
        title: "Recognition Experts",
        description:
            "We understand the importance of recognizing achievements and creating awards that represent meaningful milestones.",
    },
    {
        number: "02",
        title: "Consistent Quality",
        description:
            "We focus on craftsmanship, durable materials, and attention to detail in every recognition piece.",
    },
    {
        number: "03",
        title: "Nationwide Presence",
        description:
            "With branches in key locations, we serve customers and organizations across the Philippines.",
    },
    {
        number: "04",
        title: "Seamless Operations",
        description:
            "From product selection to customization, we aim to make the recognition process convenient and straightforward.",
    },
];

export default function WhyChooseUs() {
    return (
        <section className="relative overflow-hidden bg-[#121210] px-6 py-24 text-white md:px-10">
            <div className="pointer-events-none absolute -right-28 top-0 h-80 w-80 rounded-full bg-[#d4af37]/[0.06] blur-3xl" />

            <div className="relative mx-auto max-w-7xl">
                <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                    <div className="max-w-2xl">
                        <div className="mb-4 flex items-center gap-3">
                            <span className="h-px w-8 bg-[#d4af37]" />
                            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#d4af37]">
                                The Awards Central Difference
                            </p>
                        </div>

                        <h2 className="font-serif text-4xl font-medium md:text-5xl">
                            Why Choose Awards Central?
                        </h2>

                        <p className="mt-5 leading-8 text-white/65">
                            We believe every achievement deserves recognition.
                            Our commitment is to deliver quality awards that
                            make every milestone memorable.
                        </p>
                    </div>

                    <div className="grid grid-cols-3 gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-4 backdrop-blur-sm">
                        <div>
                            <p className="font-serif text-2xl font-semibold text-[#e6c77e]">
                                3
                            </p>
                            <p className="text-[11px] uppercase tracking-wider text-white/55">
                                PH Branches
                            </p>
                        </div>
                        <div className="border-l border-white/10 pl-4">
                            <p className="font-serif text-2xl font-semibold text-[#e6c77e]">
                                3D
                            </p>
                            <p className="text-[11px] uppercase tracking-wider text-white/55">
                                Customizer
                            </p>
                        </div>
                        <div className="border-l border-white/10 pl-4">
                            <p className="font-serif text-2xl font-semibold text-[#e6c77e]">
                                1:1
                            </p>
                            <p className="text-[11px] uppercase tracking-wider text-white/55">
                                Artist Consult
                            </p>
                        </div>
                    </div>
                </div>

                <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {advantages.map((item) => (
                        <div
                            key={item.number}
                            className="group rounded-2xl border border-white/10 bg-[#191916] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#d4af37]/50 hover:bg-[#1e1d19]"
                        >
                            <div className="flex items-center justify-between">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-xs font-bold tracking-widest text-[#e6c77e]">
                                    {item.number}
                                </span>
                                <span className="h-px w-10 bg-white/15 transition-colors group-hover:bg-[#d4af37]/60" />
                            </div>

                            <h3 className="mt-6 font-serif text-xl font-medium text-white transition-colors group-hover:text-[#e6c77e]">
                                {item.title}
                            </h3>

                            <p className="mt-3 text-sm leading-7 text-white/65">
                                {item.description}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}