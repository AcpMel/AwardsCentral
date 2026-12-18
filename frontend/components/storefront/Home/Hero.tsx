import Link from "next/link";

const announcementItems = Array.from({ length: 2 });

export default function Hero() {
  return (
    <>
      {/* ANNOUNCEMENT BAR */}
      <div className="relative z-10 w-full overflow-hidden bg-gradient-to-r from-[#c6a04c] via-[#e5c77d] to-[#c6a04c] py-2.5">
        <div className="announcement-marquee flex w-max">
          {announcementItems.map((_, index) => (
            <div
              key={index}
              className="flex shrink-0 items-center"
              aria-hidden={index === 1}
            >
              {Array.from({ length: 8 }).map((_, itemIndex) => (
                <div
                  key={itemIndex}
                  className="flex shrink-0 items-center gap-8 px-5 text-[10px] font-bold tracking-[0.18em] text-[#17130b] sm:text-xs"
                >
                  <span>5% DISCOUNT ON ALL PRODUCTS</span>
                  <span aria-hidden="true">✦</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* HERO SECTION */}
      <section className="relative isolate flex min-h-[650px] items-center overflow-hidden bg-[#080808] sm:min-h-[720px] lg:min-h-[790px]">
        {/* BACKGROUND VIDEO */}
        <video
          src="/images/Best Selling.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 -z-30 h-full w-full scale-[1.02] object-cover object-center"
        >
        </video>

        {/* CINEMATIC OVERLAYS */}
        <div className="absolute inset-0 -z-20 bg-black/30" />

        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/65 to-black/25" />

        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-transparent to-black/35" />

        {/* SUBTLE GOLD LIGHT */}
        <div className="pointer-events-none absolute -left-40 top-1/4 -z-10 h-[450px] w-[450px] rounded-full bg-[#d8b45c]/10 blur-[130px]" />

        {/* CONTENT */}
        <div className="mx-auto w-full max-w-[1600px] px-6 py-28 sm:px-10 lg:px-16 lg:py-36">
          <div className="max-w-4xl">
            {/* EYEBROW */}
            <div className="mb-7 flex items-center gap-4">
              <span className="h-px w-10 bg-gradient-to-r from-[#e5c77d] to-[#d8b45c]/30" />

              <p className="text-[10px] font-bold uppercase tracking-[0.38em] text-[#e5c77d] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-xs">
                Awards Central Philippines
              </p>
            </div>

            {/* HEADLINE */}
            <h1 className="max-w-4xl text-[43px] font-light leading-[1.08] tracking-[-0.045em] text-white drop-shadow-[0_5px_18px_rgba(0,0,0,0.85)] sm:text-6xl md:text-7xl lg:text-[88px]">
              Every achievement
              <br />
              deserves to be{" "}
              <span className="font-serif italic text-[#efd28e] drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                remembered.
              </span>
            </h1>

            {/* GOLD DIVIDER */}
            <div className="mt-8 flex items-center gap-3">
              <span className="h-[2px] w-12 bg-[#d8b45c]" />
              <span className="h-1.5 w-1.5 rotate-45 bg-[#e5c77d]" />
              <span className="h-px w-8 bg-white/30" />
            </div>

            {/* DESCRIPTION */}
            <p className="mt-7 max-w-xl text-sm font-normal leading-7 text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] sm:text-base sm:leading-8">
              Celebrate excellence with thoughtfully crafted trophies, plaques,
              medals, and personalized awards made for moments worth
              remembering.
            </p>

            {/* CALL TO ACTION */}
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* PRIMARY BUTTON */}
              <Link
                href="/products"
                className="group relative inline-flex min-h-[58px] items-center justify-center gap-8 overflow-hidden border border-[#e5c77d] bg-[#d8b45c] px-9 text-[11px] font-bold uppercase tracking-[0.18em] text-[#17130b] shadow-[0_8px_25px_rgba(0,0,0,0.35)] transition-all duration-500 hover:-translate-y-1 hover:border-[#f4dda5] hover:bg-[#edcf83] hover:shadow-[0_12px_35px_rgba(216,180,92,0.25)]"
              >
                <span className="relative z-10">Explore Our Collection</span>

                <span
                  className="relative z-10 text-lg font-light transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  →
                </span>

                <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-700 group-hover:translate-x-0" />
              </Link>

              {/* SECONDARY BUTTON */}
              <Link
                href="/about-us"
                className="group inline-flex min-h-[58px] items-center justify-center gap-8 border border-white/40 bg-black/30 px-9 text-[11px] font-semibold uppercase tracking-[0.18em] text-white shadow-[0_6px_20px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-500 hover:-translate-y-1 hover:border-[#d8b45c] hover:bg-white/[0.08] hover:text-[#e5c77d] hover:shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
              >
                <span>Discover Our Story</span>

                <span
                  className="text-lg font-light text-white/80 transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#e5c77d]"
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            </div>

            {/* TRUST / BRAND DETAILS */}
            <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/15 pt-6 text-[9px] font-medium uppercase tracking-[0.22em] text-white/65 sm:text-[10px]">
              <span>Crafted with Excellence</span>

              <span className="hidden h-1 w-1 rotate-45 bg-[#d8b45c] sm:block" />

              <span>Made for Recognition</span>

              <span className="hidden h-1 w-1 rotate-45 bg-[#d8b45c] sm:block" />

              <span>Moments Worth Remembering</span>
            </div>
          </div>
        </div>

        {/* BOTTOM RIGHT BRAND SIGNATURE */}
        <div className="absolute bottom-9 right-10 hidden text-right md:block">
          <div className="mb-3 ml-auto h-px w-16 bg-gradient-to-l from-[#d8b45c] to-transparent" />

          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/70 drop-shadow-lg">
            Recognition
            <span className="mx-2 text-[#d8b45c]">/</span>
            Excellence
            <span className="mx-2 text-[#d8b45c]">/</span>
            Achievement
          </p>
        </div>

        {/* BOTTOM FADE */}
        <div className="pointer-events-none absolute bottom-0 left-0 h-16 w-full bg-gradient-to-t from-black/40 to-transparent" />
      </section>
    </>
  );
}
