import { DEFAULT_LANGUAGE, languageDirection, useLanguage, t } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useCatalog } from "@/lib/catalog";
import { useSession } from "@/lib/auth";
import { useAnalytics } from "@/lib/analytics";
import { useSiteTheme, THEME_BOOT_SCRIPT } from "@/lib/theme";
import { initInstallCapture } from "@/lib/push";
import { PullToRefresh } from "@/components/PullToRefresh";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-primary price">404</h1>
        <h2 className="mt-4 text-xl font-semibold">الصفحة غير موجودة</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          الصفحة التي تبحث عنها لم يتم العثور عليها.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground btn-glow"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">حدث خطأ في تحميل الصفحة</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          حاول تحديث الصفحة أو العودة للرئيسية.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            حاول مجدداً
          </button>
          <a href="/" className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium">
            الرئيسية
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "FPI STOR | متجر اف بي اي - متجر رقمي عراقي" },
      { name: "description", content: "متجر FPI STOR (متجر اف بي اي) لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق." },
      { name: "author", content: "FPI STOR" },
      { name: "theme-color", content: "#050505" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "FPI STORE" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { property: "og:title", content: "FPI STOR | متجر اف بي اي - متجر رقمي عراقي" },
      { property: "og:description", content: "متجر FPI STOR (متجر اف بي اي) لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "FPI STOR | متجر اف بي اي - متجر رقمي عراقي" },
      { name: "twitter:description", content: "متجر FPI STOR (متجر اف بي اي) لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق." },
      { property: "og:site_name", content: "FPI STOR" },
      { property: "og:locale", content: "ar_IQ" },
      { name: "robots", content: "index, follow" },
      { name: "keywords", content: "fpistor, fpistor.com, FPI STOR, متجر اف بي اي, اف بي اي ستور, FPI ستور, اشتراكات رقمية, متجر رقمي عراقي, ألعاب, كفت كارد, العراق, دينار عراقي" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" },
    ],
    scripts: [
      { children: THEME_BOOT_SCRIPT },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "OnlineStore",
          name: "FPI STOR",
          alternateName: "متجر اف بي اي",
          url: "https://fpistor.com",
          logo: "https://fpistor.com/logo.svg",
          image: "https://fpistor.com/logo.svg",
          description: "متجر FPI STOR لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق",
          areaServed: "IQ",
          currenciesAccepted: "IQD",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://fpistor.com/search?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }),
      },
    ],

  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent as any,
});

function RootShell({ children }: { children: ReactNode }) {
  const language = useLanguage((s) => s.language);
  return (
    <html lang={language} dir={languageDirection(language)} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const language = useLanguage((s) => s.language);
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => {
    useLanguage.getState().setLanguage(DEFAULT_LANGUAGE);
    setLanguageReady(true);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = languageDirection(language);
  }, [language]);
  const { queryClient } = Route.useRouteContext();
  const refreshCatalog = useCatalog((s) => s.refresh);
  useEffect(() => { refreshCatalog(); }, [refreshCatalog]);
  useEffect(() => { useSession.getState().init(); }, []);
  useEffect(() => { initInstallCapture(); }, []);
  useAnalytics();
  useSiteTheme();
  return (
    <QueryClientProvider client={queryClient}>
      {languageReady ? <Outlet /> : <div className="min-h-screen bg-background" />}
      <PullToRefresh />
      <Toaster position="top-center" theme="dark" richColors dir={languageDirection(language)} duration={3000} />
    </QueryClientProvider>
  );
}
