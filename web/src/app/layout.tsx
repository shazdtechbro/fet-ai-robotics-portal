import type { Metadata, Viewport } from "next";
import { Google_Sans, Google_Sans_Flex, Google_Sans_Code } from "next/font/google";
import "./globals.css";
import { ToastHost } from "@/components/ui/toast";

const gsans = Google_Sans({ variable: "--font-gsans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const gsansFlex = Google_Sans_Flex({ variable: "--font-gsans-flex", subsets: ["latin"] });
const gsansCode = Google_Sans_Code({ variable: "--font-gsans-code", subsets: ["latin"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "AI & Robotics Bloc · FET UNILAG", template: "%s · AI & Robotics Bloc" },
  description: "Learn AI and robotics by building, in eight weeks. Weekly lessons, practical tasks, timed trivia and a certificate, from the Forum for Emerging Technology, University of Lagos.",
  applicationName: "AI & Robotics Bloc",
  openGraph: { type: "website", siteName: "AI & Robotics Bloc · FET UNILAG", locale: "en_NG" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#fbfaf7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${gsans.variable} ${gsansFlex.variable} ${gsansCode.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
