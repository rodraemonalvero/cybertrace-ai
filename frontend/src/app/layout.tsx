
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import GlobalAccountNavigation from "@/components/GlobalAccountNavigation";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CyberTrace AI | AI Career & Job Matching Platform",
    template: "%s | CyberTrace AI",
  },
  description:
    "Discover career opportunities, match your qualifications, build your resume, and prepare for your next job with CyberTrace AI.",
  applicationName: "CyberTrace AI",
  keywords: [
    "CyberTrace AI",
    "AI Career Assistant",
    "Job Matching",
    "Resume Builder",
    "Career Development",
    "Students",
    "New Graduates",
    "Job Seekers",
    "Cybersecurity Careers",
  ],
  authors: [{ name: "CyberTrace AI" }],
  openGraph: {
    title: "CyberTrace AI",
    description:
      "Your skills. Your potential. Your next opportunity.",
    siteName: "CyberTrace AI",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <GlobalAccountNavigation />
        {children}
      </body>
    </html>
  );
}
