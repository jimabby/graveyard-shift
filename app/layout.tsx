import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Graveyard Shift — Learn from Every Rejection",
  description:
    "A local-first app that turns rejected job applications into tombstones. An AI coroner performs autopsies so you can rise from the ashes.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🪦</text></svg>",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-grave-bg min-h-screen font-body antialiased">
        {children}
      </body>
    </html>
  );
}
