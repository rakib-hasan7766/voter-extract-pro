import type { Metadata } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "VoterExtract Pro | ভোটার লিস্ট PDF থেকে Excel কনভার্টার",
  description: "সম্পূর্ণ নিরাপদ ও ব্রাউজার-ভিত্তিক ভোটার তালিকা ডেটা এক্সট্রাক্টর",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn" className="dark">
      <body
        className={`${hindSiliguri.variable} ${jakarta.variable} font-bengali bg-[#070B14] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200`}
      >
        {children}
      </body>
    </html>
  );
}