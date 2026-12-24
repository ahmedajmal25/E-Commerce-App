import "./globals.css";

// Fonts, colors and navigation belong to app/(shop)/layout.tsx and
// app/platform/layout.tsx, because the two look nothing alike.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="w-full">{children}</body>
    </html>
  );
}
