
"use client";

import Script from "next/script";

export default function RespondIOWidget() {
    return (
        <Script
            id="respondio__widget"
            src="https://cdn.respond.io/webchat/widget/widget.js?cId=e0b20bb0c803f9a118ae3b6fa81086b"
            strategy="afterInteractive"
        />
    );
}
