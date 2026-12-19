import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crystal People (Lite)",
  description: "Monthly performance check-ins for Crystal Group",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
