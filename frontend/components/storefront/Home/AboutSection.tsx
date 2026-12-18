
import Image from "next/image";

export default function AboutSection() {
    return (
        <section className="about-hero relative isolate min-h-[680px] overflow-hidden bg-black px-5 py-20 sm:min-h-[740px] sm:px-8 sm:py-24">

            {/* BACKGROUND VIDEO */}
            <video
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster="/images/about-us.jpg"
                className="about-video absolute inset-0 -z-20 h-full w-full object-cover"
            >
                <source
                    src="/images/About.mp4"
                    type="video/mp4"
                />
            </video>

            {/* CINEMATIC OVERLAYS */}
            <div className="absolute inset-0 -z-10 bg-black/65" />

            <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/65 via-black/55 to-black/90" />

            <div className="about-light absolute inset-0 -z-10" />

            {/* MAIN CONTENT */}
            <div className="relative mx-auto flex min-h-[540px] max-w-6xl flex-col items-center justify-center text-center sm:min-h-[590px]">

                {/* EYEBROW */}
                <div className="about-eyebrow mb-7 flex items-center gap-4">
                    <span className="h-px w-8 bg-[#D6B574]/70 sm:w-12" />

                    <p className="text-[9px] font-semibold uppercase tracking-[0.4em] text-[#D6B574] sm:text-[10px]">
                        Awards Central Philippines
                    </p>

                    <span className="h-px w-8 bg-[#D6B574]/70 sm:w-12" />
                </div>

                {/* HEADLINE */}
                <div className="w-full">
                    <p className="about-title text-3xl font-light italic leading-tight tracking-[-0.045em] text-white sm:text-4xl md:text-5xl lg:text-6xl">
                        This is the new era of
                    </p>

                    <div className="about-awards-wrap mt-3 overflow-hidden py-2">
                        <h2 className="awards-premium text-6xl font-extrabold uppercase leading-none tracking-[-0.055em] sm:text-7xl md:text-8xl lg:text-[108px]">
                            AWARDS
                        </h2>
                    </div>
                </div>

                {/* GOLD DIVIDER */}
                <div className="about-divider my-9 flex items-center gap-3 sm:my-11">
                    <span className="h-px w-10 bg-[#D6B574]/30" />
                    <span className="h-1 w-1 rotate-45 bg-[#D6B574]" />
                    <span className="h-px w-10 bg-[#D6B574]/30" />
                </div>

                {/* DESCRIPTION */}
                <div className="max-w-4xl px-2">
                    <p className="about-description text-sm leading-7 text-white/80 sm:text-base md:text-lg">
                        Awards Central Philippines, Inc. manufactures awards
                        that celebrate dedication and mirror the worth of
                        every winner&apos;s achievement. Made for you, and
                        made for those who earned it.
                    </p>

                    <p className="about-spotlight mt-7 text-sm leading-7 text-white/80 sm:text-base">
                        At Awards Central, we truly put the{" "}
                        <span className="font-medium text-[#D6B574]">
                            spotlight
                        </span>{" "}
                        on you.
                    </p>
                </div>

                {/* FOR THE WIN ARTWORK */}
                <div className="about-artwork relative mt-8 h-[105px] w-[280px] sm:mt-10 sm:h-[125px] sm:w-[370px] md:h-[145px] md:w-[440px]">
                    <Image
                        src="/images/ftw.png"
                        alt="For The Win"
                        fill
                        priority
                        sizes="(max-width: 640px) 280px, (max-width: 768px) 370px, 440px"
                        className="object-contain"
                    />
                </div>
            </div>

            {/* BOTTOM ACCENT */}
            <div className="absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-[#D6B574]/60 to-transparent" />
        </section>
    );
}
