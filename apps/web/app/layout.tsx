import type { Metadata } from "next";
import { Inter, Pragati_Narrow } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const pragati = Pragati_Narrow({ variable: "--font-pragati", weight: "700", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Multiply Sales Dashboard",
  description: "Real-time sales analytics with a learning chat agent",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning
      className={`${inter.variable} ${pragati.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
