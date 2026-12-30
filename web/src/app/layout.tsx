import type { Metadata } from "next";
import { NavBar } from "@/components/NavBar";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Campus Clinic Booking", template: "%s | Campus Clinic Booking" },
  description: "Book an appointment at the campus medical centre.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <Providers>
          <NavBar />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
        </Providers>
        <footer className="border-t border-line bg-white">
          <p className="mx-auto max-w-5xl px-4 py-5 text-sm text-muted">
            Muhammad Abdullah, SP23-BAI-027. CSC337 Advanced Web Technologies, lab final.
          </p>
        </footer>
      </body>
    </html>
  );
}
