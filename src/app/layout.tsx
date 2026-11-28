import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME } from "@/lib/constants";
import { ThemeScript } from "@/components/ThemeScript";

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Track servicing and check cycles, and discharge incidents, for mining machines.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme="light" is the default; ThemeScript switches it to the saved choice before paint.
    // suppressHydrationWarning: the attribute is changed by that script (and by browser
    // extensions) before React hydrates.
    <html lang="en" className="h-full antialiased" data-theme="light" suppressHydrationWarning>
      <body className="min-h-full" suppressHydrationWarning>
        <ThemeScript />
        {children}
      </body>
    </html>
  );
}
