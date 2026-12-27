import type { Metadata, Viewport } from "next";
import { Manrope, Oswald } from "next/font/google";
import { Shell } from "@/v2/components/Shell";
import "./v2.css";

const title = Oswald({ subsets: ["latin", "cyrillic"], variable: "--font-v2-title" });
const text = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-v2-text" });

export const metadata: Metadata = { title: "Trackfolio" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/** The new version, next to the current one: https://…/v2 */
export default function NewVersionLayout({ children }: { children: React.ReactNode }) {
  return <Shell look={`v2 ${title.variable} ${text.variable}`}>{children}</Shell>;
}
