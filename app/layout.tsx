import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trading Journal",
  description: "Track and analyze your trading journey",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <header className="header">
            <div>
              <h1>Trading Journal</h1>
              <p>Track your weekly progress and refine your edge</p>
            </div>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
