import type { Metadata } from "next";
import { Menu } from "@/components/menu";
import { RefreshOnBack } from "@/components/refresh-on-back";
import "./globals.css";

export const metadata: Metadata = {
  title: "HR Agent",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-white text-gray-900">
        <RefreshOnBack />
        <Menu />
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
