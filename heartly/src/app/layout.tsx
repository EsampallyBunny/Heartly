import type { Metadata } from "next";

import "./globals.css";
import "./auth.css";

import { CallProvider } from "@/components/call-provider";

export const metadata: Metadata = {
  title: "Heartly — Find your kind of connection",
  description:
    "Meet people who make your world feel a little brighter.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var theme = localStorage.getItem("heartly-theme");
                  document.documentElement.dataset.theme =
                    theme === "dark" ? "dark" : "light";
                } catch (e) {
                  document.documentElement.dataset.theme = "light";
                }
              })();
            `,
          }}
        />
      </head>

      <body>
        <CallProvider>
          {children}
        </CallProvider>
      </body>
    </html>
  );
}