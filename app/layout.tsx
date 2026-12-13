import type { Metadata } from "next";
import { Hind_Siliguri, Inter } from "next/font/google";
import Link from "next/link";
import { StoreProvider } from "@/lib/store";
import { Header } from "@/components/header";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind" });

export const metadata: Metadata = {
  title: "Wicketline — Live Cricket Scoring & Tournaments",
  description: "Ball-by-ball live scoring, tournament management, points table and knockout bracket for long pitch and short pitch cricket.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body className={`${inter.variable} ${hind.variable} min-h-screen antialiased`}>
        <script dangerouslySetInnerHTML={{ __html:
          `try{if(localStorage.getItem('wicketline:theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}` }} />
        <StoreProvider>
          <Header />
          <main className="pb-24 md:pb-10">{children}</main>
          <footer className="border-t border-line py-8">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-muted">
              <p><span className="font-bold text-ink">Wicketline</span> · Long pitch ও short pitch — দুই ধরনের cricket-এর live scoring আর tournament management।</p>
              <nav className="flex gap-4 font-semibold">
                <Link href="/rules" className="hover:text-brand">নিয়ম / Rules</Link>
                <Link href="/tournaments" className="hover:text-brand">Tournaments</Link>
                <Link href="/create" className="hover:text-brand">নতুন শুরু করুন</Link>
              </nav>
            </div>
          </footer>
        </StoreProvider>
      </body>
    </html>
  );
}
