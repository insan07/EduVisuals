import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import CollectionModal from "@/components/CollectionModal";
import Toast from "@/components/Toast";
import GoogleAuthProvider from "@/components/GoogleAuthProvider";
import { GoogleAnalytics } from '@next/third-parties/google';
import { SITE_URL, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION, pageMetadata } from "@/lib/seo";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
  title: { default: `${SITE_TITLE} | ${SITE_NAME}`, template: `%s | ${SITE_NAME}` },
  metadataBase: new URL(SITE_URL),
  // Canonicals belong to individual pages; never make unknown routes canonical to home.
  alternates: undefined,
  robots: undefined,
  manifest: "/manifest.json",
  icons: { icon: "/logo-icon.png", apple: "/logo-icon.png" },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${jakarta.variable} scroll-smooth`}>
      <body className="min-h-screen bg-brand-surface text-brand flex flex-col font-sans antialiased pt-14 md:pt-16">
        <GoogleAuthProvider>
          <Navbar />
          <AuthModal />
          <CollectionModal />
          <Toast />
          <main className="flex-1 flex flex-col w-full">{children}</main>
          <Footer />
        </GoogleAuthProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(function(reg) {
                    console.log('SW registered:', reg.scope);
                  }).catch(function(err) {
                    console.log('SW reg failed:', err);
                  });
                });
              }
            `
          }}
        />
        {process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
      </body>
    </html>
  );
}
