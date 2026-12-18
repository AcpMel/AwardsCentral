"use client";

import type { ReactNode } from "react";

interface Props {
    children: ReactNode;
    className?: string;
}

export default function AdminPageActions({ children, className = "" }: Props) {
    return (
        <div
            className={`admin-page-actions flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end [&>a]:inline-flex [&>a]:items-center [&>a]:justify-center [&>a]:whitespace-nowrap [&>a]:focus-visible:outline-none [&>a]:focus-visible:ring-2 [&>a]:focus-visible:ring-[#D4AF37] [&>button]:whitespace-nowrap [&>button]:focus-visible:outline-none [&>button]:focus-visible:ring-2 [&>button]:focus-visible:ring-[#D4AF37] ${className}`}
        >
            {children}
        </div>
    );
}
