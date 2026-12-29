import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "PYRE — On-Chain Grid Mining on Ink",
  description:
    "Deploy ETH on a 5×5 mechanical board every 60 seconds. Win ETH + $PYRE, hit the Motherlode, and fuel automated buyback & burn on Ink.",
  metadataBase: new URL("https://pyreminer.com"),
  openGraph: {
    title: "PYRE — On-Chain Grid Mining on Ink",
    description:
      "5×5 Grid Mining & Deflationary Store of Value on Ink. Win ETH + $PYRE, hit the Motherlode, and fuel 90% Buyback & Burn.",
    url: "https://pyreminer.com",
    siteName: "PYRE Protocol",
    images: [{ url: "/brand/pyre-banner-clean.png", width: 1500, height: 500, alt: "PYRE Protocol" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PYRE — On-Chain Grid Mining on Ink",
    description:
      "5×5 Grid Mining & Deflationary Store of Value on Ink.",
    images: ["/brand/pyre-banner-clean.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Hanken+Grotesk:wght@400;500;600;700&family=Martian+Mono:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="min-h-screen text-[#f5f5f2] selection:bg-[#a8ff1a] selection:text-[#0b0b0c]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
