import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "KADPOLY | Attendance Management",
  description: "Department of Computer Science attendance management",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
