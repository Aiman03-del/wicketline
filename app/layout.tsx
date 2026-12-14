import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { StoreProvider } from "@/lib/store";
import { Header } from "@/components/header";
import { PwaRegister } from "@/components/pwa-register";
import { CloudErrorBanner, ImportPrompt } from "@/components/cloud-ui";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Wicketline — Live Cricket Scoring & Tournaments",
  description: "Ball-by-ball live scoring, tournament management, points table and knockout bracket for long pitch and short pitch cricket.",
  applicationName: "Wicketline",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Wicketline", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/192", apple: "/icons/180" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#5b1220",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} min-h-screen antialiased`}>
        <script dangerouslySetInnerHTML={{ __html:
          `try{if(localStorage.getItem('wicketline:theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}` }} />
        <PwaRegister />
        <StoreProvider>
          <Header />
          <CloudErrorBanner />
          <ImportPrompt />
          <main className="pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">{children}</main>
          <footer className="border-t border-line py-8">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-muted">
              <p><span className="font-bold text-ink">Wicketline</span> · Live scoring and tournament management for long pitch and short pitch cricket.</p>
              <nav className="flex flex-wrap gap-4 font-semibold">
                <Link href="/create?tab=team" className="hover:text-brand">Teams</Link>
                <Link href="/create?tab=player" className="hover:text-brand">Players</Link>
                <Link href="/create?tab=settings" className="hover:text-brand">Settings &amp; data</Link>
                <Link href="/rules" className="hover:text-brand">Rules</Link>
                <Link href="/tournaments" className="hover:text-brand">Tournaments</Link>
                <Link href="/create" className="hover:text-brand">Start new</Link>
              </nav>
            </div>
          </footer>
        </StoreProvider>
      </body>
    </html>
  );
}
