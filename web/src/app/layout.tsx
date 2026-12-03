import type { Metadata, Viewport } from "next";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/pixelify-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://senos-delta.vercel.app"),
  title: {
    default: "SENOSDEATH III — Doce entran. Uno queda.",
    template: "%s · SENOS",
  },
  description:
    "La web de SENOS: un servidor privado de Minecraft entre amigos. SENOSDEATH III: 12 jugadores, muerte permanente y un solo superviviente. Síguelo en directo.",
  openGraph: {
    title: "SENOSDEATH III — Doce entran. Uno queda.",
    description: "12 jugadores. Muerte permanente. El último en pie gana. Síguelo en directo.",
    locale: "es_ES",
    type: "website",
    images: ["/brand/senosdeath-iii.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#07060b",
  width: "device-width",
  initialScale: 1,
};

// Evita el parpadeo: si la intro ya se vio en esta sesión (o el usuario pide menos movimiento), no se pinta.
const introGuard = `try{if(sessionStorage.getItem('senos-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('intro-seen')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-era="iii" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introGuard }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
