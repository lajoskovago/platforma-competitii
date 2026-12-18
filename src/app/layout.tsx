import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics";
import { NavigationProgress } from "@/components/navigation-progress";
import "./globals.css";
import { APP_DESCRIPTION, APP_NAME, APP_TITLE, THEME_COLOR } from "@/lib/brand";
import { siteOrigin } from "@/lib/site-url";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
});

export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();
  return {
    metadataBase: new URL(origin),
    title: { default: APP_TITLE, template: `%s — ${APP_NAME}` },
    description: APP_DESCRIPTION,
    applicationName: APP_NAME,
    // link previews (WhatsApp, Facebook): pages without their own card use the site's
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      locale: "ro_RO",
      // no title here: each page's own title is used
      images: [{ url: "/imagine", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", images: ["/imagine"] },
    icons: {
      icon: [
        { url: "/brand/favicon.ico", sizes: "any" },
        { url: "/brand/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: { url: "/brand/icons/apple-icon.png", sizes: "180x180" },
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: THEME_COLOR,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-page text-ink">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
