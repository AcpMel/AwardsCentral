"use client";
import Button from "@/components/ui/Button";

import { useState } from "react";

const questions = [
    {
        question: "Can I customize my awards?",
        answer:
            "Yes. Selected products support customization. You can explore the product details and customization options available for each item.",
    },
    {
        question: "Can I order awards in bulk?",
        answer:
            "Yes. Awards Central serves organizations and events that require multiple awards. Contact our team to discuss your requirements.",
    },
    {
        question: "Do you offer different types of awards?",
        answer:
            "Yes. Our collections include crystal, glass, acrylic, trophies, medals, and other recognition products.",
    },
    {
        question: "Where are your branches located?",
        answer:
            "Awards Central has branches in Manila, Cebu, and Cagayan de Oro.",
    },
    {
        question: "How can I inquire about a product?",
        answer:
            "You can browse our Products page and contact our team for questions about product availability, customization, and orders.",
    },
];

export default function FAQ() {
    const [activeIndex, setActiveIndex] = useState<number | null>(0);

    return (
        <section className="bg-[#FAF9F6] px-6 py-24 md:px-10">
            <div className="mx-auto max-w-4xl">
                <div className="text-center">
                    <div className="mb-4 inline-flex items-center gap-3">
                        <span className="h-px w-8 bg-[#C6A15B]" />
                        <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#987537]">
                            Need Assistance?
                        </p>
                        <span className="h-px w-8 bg-[#C6A15B]" />
                    </div>

                    <h2 className="font-serif text-4xl font-medium text-[#171717] md:text-5xl">
                        Frequently Asked Questions
                    </h2>

                    <p className="mt-5 text-[#6E6A61]">
                        Find answers to common questions about our awards,
                        customization, and artist consultations.
                    </p>
                </div>

                <div className="mt-12 space-y-3">
                    {questions.map((item, index) => {
                        const isOpen = activeIndex === index;
                        return (
                            <div
                                key={item.question}
                                className={`overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
                                    isOpen
                                        ? "border-[#D4AF37] shadow-[0_12px_30px_rgba(23,23,23,0.06)]"
                                        : "border-[#E6E1D6] hover:border-[#C6A15B]/60"
                                }`}
                            >
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setActiveIndex(isOpen ? null : index)
                                    }
                                    aria-expanded={isOpen}
                                    className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left"
                                >
                                    <div className="flex items-center gap-4">
                                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F1E7] text-xs font-bold text-[#987537]">
                                            {String(index + 1).padStart(2, "0")}
                                        </span>
                                        <span className="font-semibold text-[#171717]">
                                            {item.question}
                                        </span>
                                    </div>

                                    <span
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-base transition-colors ${
                                            isOpen
                                                ? "border-[#D4AF37] bg-[#171717] text-[#E6C77E]"
                                                : "border-[#E6E1D6] text-[#987537]"
                                        }`}
                                    >
                                        {isOpen ? "−" : "+"}
                                    </span>
                                </Button>

                                {isOpen && (
                                    <div className="border-t border-[#F1EDE4] px-6 pb-6 pt-4">
                                        <p className="max-w-3xl pl-11 text-sm leading-7 text-[#6E6A61]">
                                            {item.answer}
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}