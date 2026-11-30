import type { Metadata } from "next";
import { Cormorant_Garamond, Lora, Pinyon_Script } from "next/font/google";
import "./globals.css";

// The three fonts of the look (see globals.css for how they're used):
// Lora for body text, Cormorant Garamond for headings, Pinyon Script for the logo.
const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const pinyon = Pinyon_Script({
  variable: "--font-pinyon",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Armoire",
  description:
    "Photograph your clothes, keep them in a virtual closet, and plan outfits on a weekly calendar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${lora.variable} ${cormorant.variable} ${pinyon.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
