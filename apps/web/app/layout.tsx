import type { Metadata } from "next";
import { Inter, Pragati_Narrow } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const pragati = Pragati_Narrow({
	variable: "--font-pragati",
	weight: "700",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "Multiply Sales Dashboard",
	description: "Live sales analytics with a chat agent that learns from corrections",
};

// Explicit type: Next's generated LayoutProps only exists after `next dev` runs,
// so a fresh clone's typecheck would fail without this.
export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html
			lang="en"
			suppressHydrationWarning
			className={`${inter.variable} ${pragati.variable} h-full antialiased`}
		>
			<body className="min-h-full">{children}</body>
		</html>
	);
}
