import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TravelBook Web",
  description: "TravelBook — міста, традиції, маршрути та бюджет подорожі.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
