
import Image from "next/image";
import Link from "next/link";
import CredibilitySection from "@/components/storefront/Home/CredibilitySection";

const materials = ["Crystal", "Glass", "Acrylic", "Resin", "Metal"];

const events = [
    "Corporate Recognition",
    "Employee Milestones",
    "Graduation & Moving Up",
    "Beauty Pageants",
    "Sports Competitions",
    "Golf Tournaments",
    "E-Sports Competitions",
];

const branches = [
    {
        name: "Manila",
        subtitle: "Headquarters",
        address:
            "32 DM Building, Visayas Ave, Congressional Ave, Quezon City, 1104 Metro Manila",
        mapQuery:
            "32 DM Building, Visayas Ave, Congressional Ave, Quezon City, 1104 Metro Manila, Philippines",
        phones: ["0954 183 1131", "0917 137 0586", "0956 062 9230"],
        email: "sales@awardscentral.com.ph",
    },
    {
        name: "Cebu",
        subtitle: "Cebu Branch",
        address:
            "Hi-way Central Building, M.C. Briones Highway, Mandaue City, Cebu, Philippines",
        mapQuery:
            "Hi-way Central Building, M.C. Briones Highway, Mandaue City, Cebu, Philippines",
        phones: ["0928 590 9188", "0916 298 3941"],
        email: "cebu@awardscentral.com.ph",
    },
    {
        name: "Cagayan de Oro",
        subtitle: "CDO Branch",
        address:
            "PS Agro Inc, Lapasan National Highway, Cagayan de Oro City, Philippines",
        mapQuery:
            "PS Agro Inc, Lapasan National Highway, Cagayan de Oro City, Philippines",
        phones: ["0956 062 9238"],
        email: "cdo@awardscentral.com.ph",
    },
];

const sectionLabel =
    "text-[10px] font-semibold uppercase tracking-[0.28em] text-[#A9874D] sm:text-[11px]";

const goldButton =
    "group inline-flex min-h-[52px] items-center justify-center gap-3 bg-[#D6B574] px-7 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#17140E] transition-all duration-300 hover:bg-[#E8CC91] hover:shadow-[0_12px_30px_rgba(198,161,91,0.18)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6B574]";

const outlineButton =
    "group inline-flex min-h-[52px] items-center justify-center gap-3 border border-white/30 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-all duration-300 hover:border-[#D6B574] hover:bg-white/[0.04] hover:text-[#E6C77E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6B574]";

function ArrowIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <path
                d="M5 12h14m-6-6 6 6-6 6"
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
            className="h-4 w-4 shrink-0"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <path
                d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle cx="12" cy="10" r="2.5" />
        </svg>
    );
}

function PhoneIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 shrink-0"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z"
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
            className="h-4 w-4 shrink-0"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path
                d="m3 7 9 6 9-6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function MapIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
        >
            <path
                d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path d="M9 3v15M15 6v15" strokeLinecap="round" />
        </svg>
    );
}

function SectionHeading({
    eyebrow,
    title,
    accent,
    description,
}: {
    eyebrow: string;
    title: string;
    accent?: string;
    description?: string;
}) {
    return (
        <div>
            <p className={sectionLabel}>{eyebrow}</p>
            <h2 className="mt-5 text-3xl font-semibold leading-[1.15] tracking-[-0.045em] text-[#201F1B] sm:text-4xl lg:text-[52px]">
                {title}
                {accent && (
                    <span className="block font-normal italic text-[#A9874D]">
                        {accent}
                    </span>
                )}
            </h2>
            {description && (
                <p className="mt-6 max-w-xl text-sm leading-8 text-[#77746C] sm:text-base">
                    {description}
                </p>
            )}
        </div>
    );
}

export default function AboutUsPage() {
    return (
        <main className="overflow-hidden bg-[#F8F7F3] text-[#201F1B]">
            {/* HERO */}
            <section className="relative isolate flex min-h-[620px] items-center bg-[#111110] sm:min-h-[700px] lg:min-h-[760px]">
                <Image
                    src="/images/about-us.jpg"
                    alt="Awards Central awards and recognition"
                    fill
                    priority
                    sizes="100vw"
                    className="object-cover object-center opacity-40"
                />

                <div className="absolute inset-0 bg-gradient-to-r from-[#111110] via-[#111110]/85 to-[#111110]/30" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111110]/75 via-transparent to-[#111110]/25" />

                <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-28 sm:px-8 lg:px-12">
                    <div className="max-w-4xl">
                        <div className="mb-8 flex items-center gap-4">
                            <span className="h-px w-10 bg-[#D6B574]" />
                            <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[#D6B574] sm:text-xs">
                                About Awards Central
                            </p>
                        </div>

                        <h1 className="text-[clamp(2.8rem,7vw,6.5rem)] font-semibold leading-[1.04] tracking-[-0.06em] text-white">
                            Celebrating
                            <br />
                            Excellence.
                            <span className="mt-3 block font-normal italic text-[#D6B574]">
                                Honoring Every Achievement.
                            </span>
                        </h1>

                        <p className="mt-8 max-w-xl text-sm leading-8 text-white/65 sm:text-base">
                            Every achievement deserves to be remembered.
                            We create meaningful awards that recognize
                            dedication, celebrate milestones, and honor
                            exceptional accomplishments.
                        </p>

                        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                            <Link href="/products" className={goldButton}>
                                Explore Our Collection
                                <ArrowIcon />
                            </Link>
                            <Link href="/contact" className={outlineButton}>
                                Get In Touch
                            </Link>
                        </div>
                    </div>
                </div>

                <div className="absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-[#D6B574] to-transparent" />
                <div className="pointer-events-none absolute bottom-8 right-8 hidden text-right lg:block">
                    <p className="text-[9px] uppercase tracking-[0.3em] text-white/35">
                        Recognition with meaning
                    </p>
                    <p className="mt-2 text-xs tracking-[0.12em] text-[#D6B574]/70">
                        EST. 2018
                    </p>
                </div>
            </section>

            {/* CREDIBILITY / AS FEATURED ON */}
            <CredibilitySection />

            {/* STORY */}
            <section className="px-5 py-24 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
                <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2 lg:gap-24">
                    <div className="relative mx-auto w-full max-w-[540px] lg:mx-0">
                        <div className="absolute -left-4 -top-4 h-24 w-24 border-l border-t border-[#C5A46A] sm:-left-6 sm:-top-6 sm:h-32 sm:w-32" />

                        <div className="relative aspect-[4/5] overflow-hidden bg-[#E9E5DA]">
                            <Image
                                src="/images/about-us.jpg"
                                alt="Awards Central craftsmanship and awards"
                                fill
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-cover transition-transform duration-1000 hover:scale-[1.04]"
                            />
                        </div>

                        <div className="absolute -bottom-7 -right-2 bg-[#171717] px-7 py-6 text-white shadow-2xl sm:-right-7 sm:px-10 sm:py-8">
                            <p className="text-4xl font-semibold tracking-tight text-[#D6B574] sm:text-5xl">
                                2018
                            </p>
                            <p className="mt-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-white/55">
                                The Beginning
                            </p>
                        </div>

                        <div className="absolute -bottom-4 -left-4 -z-10 h-full w-full border border-[#DED8CA] sm:-bottom-6 sm:-left-6" />
                    </div>

                    <div className="lg:py-8">
                        <SectionHeading
                            eyebrow="Who We Are"
                            title="Our Story"
                            accent="Built Around Recognition."
                        />

                        <div className="mt-8 space-y-5 text-sm leading-8 text-[#77746C] sm:text-base">
                            <p>
                                Founded in 2018, Awards Central was built
                                around a simple belief: every achievement
                                deserves meaningful recognition.
                            </p>
                            <p>
                                We specialize in creating awards, trophies,
                                plaques, medals, and customized recognition
                                pieces that give lasting value to every
                                celebration.
                            </p>
                            <p>
                                Through thoughtful design, quality materials,
                                and attention to detail, we help organizations,
                                institutions, and individuals turn important
                                milestones into lasting memories.
                            </p>
                        </div>

                        <div className="mt-10 border-l-2 border-[#C5A46A] py-2 pl-6">
                            <p className="max-w-lg text-lg font-medium italic leading-8 text-[#39362F] sm:text-xl">
                                “Every award tells a story of hard work,
                                dedication, and achievement.”
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* MATERIALS */}
            <section className="relative overflow-hidden bg-[#171715] px-5 py-24 text-white sm:px-8 sm:py-28 lg:px-12 lg:py-32">
                <div className="pointer-events-none absolute -right-40 -top-40 h-[500px] w-[500px] rounded-full border border-white/[0.05]" />
                <div className="pointer-events-none absolute -right-24 -top-24 h-[350px] w-[350px] rounded-full border border-[#D6B574]/10" />

                <div className="relative mx-auto max-w-7xl">
                    <div className="mx-auto max-w-2xl text-center">
                        <p className={sectionLabel}>Craftsmanship</p>
                        <h2 className="mt-5 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl lg:text-[52px]">
                            Quality Materials.
                            <span className="block font-normal italic text-[#D6B574]">
                                Exceptional Results.
                            </span>
                        </h2>
                        <p className="mx-auto mt-6 max-w-xl text-sm leading-8 text-white/55 sm:text-base">
                            We work with carefully selected materials to
                            create awards that reflect the importance of
                            every achievement.
                        </p>
                    </div>

                    <div className="mt-16 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {materials.map((material, index) => (
                            <div
                                key={material}
                                className="group relative flex min-h-[155px] flex-col items-center justify-center border border-white/[0.09] bg-white/[0.025] px-4 py-8 transition-all duration-500 hover:border-[#D6B574]/50 hover:bg-[#D6B574]/[0.06] sm:min-h-[190px]"
                            >
                                <span className="mb-5 text-[10px] tracking-[0.25em] text-[#D6B574]/55">
                                    0{index + 1}
                                </span>
                                <h3 className="text-lg font-medium tracking-wide text-white transition-colors group-hover:text-[#D6B574] sm:text-xl">
                                    {material}
                                </h3>
                                <span className="mt-6 h-px w-7 bg-[#D6B574]/60 transition-all duration-500 group-hover:w-14" />
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* VISION AND MISSION */}
            <section className="px-5 py-24 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
                <div className="mx-auto max-w-7xl">
                    <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                        <SectionHeading
                            eyebrow="Our Purpose"
                            title="What Drives Us"
                            accent="Forward."
                        />
                        <p className="max-w-sm text-sm leading-8 text-[#77746C]">
                            Our vision and mission guide every design,
                            every detail, and every relationship we build.
                        </p>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <article className="group relative min-h-[430px] overflow-hidden bg-[#171717] sm:min-h-[530px]">
                            <Image
                                src="/images/vision.png"
                                alt="Awards Central vision"
                                fill
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-cover transition-transform duration-1000 group-hover:scale-[1.04]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#111110] via-[#111110]/50 to-transparent" />
                            <div className="absolute left-8 top-8 flex items-center gap-3 sm:left-10 sm:top-10">
                                <span className="h-px w-8 bg-[#D6B574]" />
                                <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D6B574]">
                                    01 / Looking Ahead
                                </span>
                            </div>
                            <div className="absolute inset-x-0 bottom-0 p-8 sm:p-10">
                                <h3 className="mb-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                                    Our Vision
                                </h3>
                                <p className="max-w-md text-sm leading-8 text-white/75 sm:text-base">
                                    To become a trusted leader in the awards
                                    and recognition industry, known for
                                    exceptional craftsmanship, innovation,
                                    and meaningful recognition experiences.
                                </p>
                            </div>
                        </article>

                        <article className="group relative min-h-[430px] overflow-hidden bg-[#171717] sm:min-h-[530px]">
                            <Image
                                src="/images/mission.png"
                                alt="Awards Central mission"
                                fill
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-cover transition-transform duration-1000 group-hover:scale-[1.04]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#111110] via-[#111110]/50 to-transparent" />
                            <div className="absolute left-8 top-8 flex items-center gap-3 sm:left-10 sm:top-10">
                                <span className="h-px w-8 bg-[#D6B574]" />
                                <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D6B574]">
                                    02 / What We Do
                                </span>
                            </div>
                            <div className="absolute inset-x-0 bottom-0 p-8 sm:p-10">
                                <h3 className="mb-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                                    Our Mission
                                </h3>
                                <p className="max-w-md text-sm leading-8 text-white/75 sm:text-base">
                                    To create high-quality, personalized
                                    awards that celebrate achievements,
                                    strengthen relationships, and preserve
                                    meaningful memories through excellent
                                    service and craftsmanship.
                                </p>
                            </div>
                        </article>
                    </div>
                </div>
            </section>

            {/* EVENTS */}
            <section className="bg-[#EF ECE4] px-5 py-24 sm:px-8 sm:py-28 lg:px-12 lg:py-32" style={{ backgroundColor: "#EF ECE4".replace(" ", "") }}>
                <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20">
                    <div>
                        <SectionHeading
                            eyebrow="Every Milestone Matters"
                            title="What We"
                            accent="Celebrate."
                            description="From personal milestones to prestigious competitions, we create recognition pieces that make every occasion more memorable."
                        />
                        <Link
                            href="/products"
                            className={`${goldButton} mt-9`}
                        >
                            Discover Our Products
                            <ArrowIcon />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
                        {events.map((event, index) => (
                            <div
                                key={event}
                                className="group flex items-center gap-5 border-b border-[#D8D3C8] py-6 transition-colors hover:border-[#B9975B]"
                            >
                                <span className="text-[10px] font-semibold tracking-[0.2em] text-[#B9975B]">
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <p className="text-sm font-medium text-[#39362F] transition-colors group-hover:text-[#9C7C43]">
                                    {event}
                                </p>
                                <span className="ml-auto text-[#B9975B] opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
                                    →
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* BRANCHES */}
            <section
                id="branches"
                className="bg-[#F8F7F3] px-5 py-24 sm:px-8 sm:py-28 lg:px-12 lg:py-36"
            >
                <div className="mx-auto max-w-7xl">
                    <div className="mb-14 flex flex-col justify-between gap-6 md:mb-16 md:flex-row md:items-end">
                        <div className="max-w-2xl">
                            <SectionHeading
                                eyebrow="Find Us"
                                title="Visit Our"
                                accent="Branches."
                                description="Connect with our team and discover how we can help you celebrate achievements with meaningful, beautifully crafted awards."
                            />
                        </div>
                        <p className="max-w-xs text-xs leading-7 text-[#77746C] md:text-right">
                            Three locations across the Philippines, ready
                            to serve your recognition and awarding needs.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
                        {branches.map((branch, index) => (
                            <article
                                key={branch.name}
                                className="group flex h-full flex-col overflow-hidden border border-[#E8E5DD] bg-white transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_22px_60px_rgba(30,25,15,0.08)]"
                            >
                                <div className="relative h-[230px] shrink-0 overflow-hidden bg-[#EAE8E1] sm:h-[250px]">
                                    <iframe
                                        title={`${branch.name} branch location map`}
                                        src={`https://www.google.com/maps?q=${encodeURIComponent(
                                            branch.mapQuery
                                        )}&output=embed`}
                                        width="100%"
                                        height="100%"
                                        style={{ border: 0 }}
                                        loading="lazy"
                                        allowFullScreen
                                        referrerPolicy="no-referrer-when-downgrade"
                                        className="h-full w-full grayscale-[35%] transition-all duration-700 group-hover:grayscale-0"
                                    />
                                    <div className="pointer-events-none absolute left-5 top-5">
                                        <span className="inline-flex items-center gap-2 bg-[#171717]/90 px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#D6B574] backdrop-blur-sm">
                                            <span className="h-1.5 w-1.5 rounded-full bg-[#D6B574]" />
                                            Branch {String(index + 1).padStart(2, "0")}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-1 flex-col p-6 sm:p-7">
                                    <div className="mb-6 border-b border-[#EEECE6] pb-5">
                                        <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.25em] text-[#B9975B]">
                                            {branch.subtitle}
                                        </p>
                                        <h3 className="text-2xl font-semibold tracking-[-0.035em] text-[#171717]">
                                            {branch.name}
                                        </h3>
                                    </div>

                                    <div className="mb-5 flex items-start gap-3">
                                        <span className="mt-1 text-[#B9975B]">
                                            <LocationIcon />
                                        </span>
                                        <div>
                                            <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#A09B90]">
                                                Address
                                            </p>
                                            <p className="text-xs leading-6 text-[#625F58]">
                                                {branch.address}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mb-5 flex items-start gap-3">
                                        <span className="mt-1 text-[#B9975B]">
                                            <PhoneIcon />
                                        </span>
                                        <div>
                                            <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#A09B90]">
                                                Contact Numbers
                                            </p>
                                            <div className="flex flex-col gap-2">
                                                {branch.phones.map((phone) => (
                                                    <a
                                                        key={phone}
                                                        href={`tel:${phone.replace(/\s/g, "")}`}
                                                        className="w-fit text-xs text-[#625F58] transition-colors hover:text-[#A9874D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A9874D]"
                                                    >
                                                        {phone}
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mb-7 flex items-start gap-3">
                                        <span className="mt-1 text-[#B9975B]">
                                            <MailIcon />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#A09B90]">
                                                Email Address
                                            </p>
                                            <a
                                                href={`mailto:${branch.email}`}
                                                className="break-all text-xs text-[#625F58] transition-colors hover:text-[#A9874D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A9874D]"
                                            >
                                                {branch.email}
                                            </a>
                                        </div>
                                    </div>

                                    <a
                                        href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                                            branch.mapQuery
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Get directions to Awards Central ${branch.name}`}
                                        className="group/directions mt-auto flex min-h-[50px] w-full items-center justify-between bg-[#171717] px-5 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#D6B574] transition-all duration-300 hover:bg-[#30291D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9874D]"
                                    >
                                        <span className="flex items-center gap-3">
                                            <MapIcon />
                                            Get Directions
                                        </span>
                                        <ArrowIcon />
                                    </a>
                                </div>
                            </article>
                        ))}
                    </div>

                    <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#E5E1D8] pt-7 sm:flex-row sm:items-center">
                        <p className="text-xs leading-6 text-[#77746C]">
                            We look forward to welcoming you to any of our
                            branches.
                        </p>
                        <a
                            href="mailto:sales@awardscentral.com.ph"
                            className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9C7C43] transition-colors hover:text-[#171717]"
                        >
                            Contact Our Team →
                        </a>
                    </div>
                </div>
            </section>

            {/* FINAL CTA */}
            <section className="relative overflow-hidden bg-[#111110] px-5 py-24 text-center sm:px-8 sm:py-32 lg:px-12">
                <div className="pointer-events-none absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#D6B574]/60 to-transparent" />
                <div className="pointer-events-none absolute -left-32 bottom-[-180px] h-[400px] w-[400px] rounded-full border border-white/[0.05]" />
                <div className="pointer-events-none absolute -right-32 top-[-180px] h-[400px] w-[400px] rounded-full border border-[#D6B574]/10" />

                <div className="relative mx-auto max-w-3xl">
                    <p className={sectionLabel}>Make Every Achievement Count</p>
                    <h2 className="mt-6 text-3xl font-semibold leading-[1.15] tracking-[-0.045em] text-white sm:text-4xl lg:text-[54px]">
                        Every Achievement
                        <span className="mt-2 block font-normal italic text-[#D6B574]">
                            Deserves Recognition.
                        </span>
                    </h2>
                    <p className="mx-auto mt-6 max-w-xl text-sm leading-8 text-white/55 sm:text-base">
                        Let us help you create something meaningful.
                        Explore our collection or get in touch with our
                        team to bring your recognition ideas to life.
                    </p>
                    <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
                        <Link href="/products" className={goldButton}>
                            Explore Products
                            <ArrowIcon />
                        </Link>
                        <Link href="/contact" className={outlineButton}>
                            Contact Us
                        </Link>
                    </div>
                </div>
            </section>
        </main>
    );
}
