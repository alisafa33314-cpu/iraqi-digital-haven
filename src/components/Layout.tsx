import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ShoppingBag, Search, Menu, X, MessageCircle, Send, LogOut, Package, Globe, User, LayoutDashboard, Home, Store, Receipt, Pause, Play, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { useSession, signOutCustomer, useIsAdmin } from "@/lib/auth";
import { GoogleIcon } from "@/components/GoogleIcon";
import { NotificationBell } from "@/components/NotificationBell";
import { WelcomeSheet } from "@/components/WelcomeSheet";
export function Layout({ children, filter, tabBar = true }: {
    children: ReactNode;
    /** False on pages that pin their own bar to the bottom of the phone screen. */
    tabBar?: boolean;
    /** On a page that lists products itself, the category strip filters that page instead of leaving it. */
    filter?: { active: string; onChange: (slug: string) => void };
}) {
    useLanguage();
    const [open, setOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const count = useCart((s) => s.items.reduce((a, i) => a + i.qty, 0));
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const categories = useCatalog((s) => s.categories);
    const isAdmin = useIsAdmin();
    const nav = [
        { to: "/", label: "الرئيسية" },
        { to: "/categories", label: "الأقسام" },
        { to: "/how-to-buy", label: "دليل الشراء" },
        { to: "/orders", label: "طلباتي" },
        ...(isAdmin ? [{ to: "/admin", label: "الإدارة" }] : []),
    ];
    return (<div className={`min-h-screen flex flex-col ${tabBar ? "pb-[calc(4.25rem+env(safe-area-inset-bottom))] sm:pb-0" : ""}`}>
      {/* Utility bar: announcements */}
      <TopBar />

      {/* Header: menu + search, centred logo, notifications + cart + account */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="relative container mx-auto flex h-14 items-center justify-between px-3 sm:px-6">
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => setOpen(true)} className={iconBtn} aria-label={t("القائمة")}>
              <Menu className="w-[19px] h-[19px]"/>
            </button>
            <button type="button" onClick={() => setSearching((v) => !v)} aria-expanded={searching} className={iconBtn} aria-label={t("بحث")}>
              <Search className="w-[19px] h-[19px]"/>
            </button>
          </div>
          <Link to="/" onClick={scrollHomeToTop} resetScroll aria-label="FPI STORE" dir="ltr" className="absolute inset-x-0 mx-auto w-fit rounded-md text-[17px] font-extrabold tracking-[0.04em]">
            FPI<span className="text-primary"> STORE</span>
          </Link>
          <div className="relative flex items-center gap-0.5">
            <Link to="/cart" data-testid="header-cart" className={`${iconBtn} ${tabBar ? "hidden sm:flex" : ""}`} aria-label={t("السلة")}>
              <ShoppingBag className="w-[19px] h-[19px]"/>
              {count > 0 && <span className={badge}>{count}</span>}
            </Link>
            <span className={tabBar ? "hidden sm:block" : ""}><AuthMenu isAdmin={isAdmin}/></span>
            <NotificationBell />
            <LanguageSwitch />
          </div>
        </div>
        {searching && <HeaderSearch onDone={() => setSearching(false)}/>}
      </header>

      {/* Category filters */}
      {categories.length > 0 && (<nav aria-label={t("الأقسام")} className="sticky top-14 z-20 border-b border-border bg-background/85 backdrop-blur-xl">
          <div className="container mx-auto px-4 sm:px-6 h-14 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {filter ? (<button type="button" onClick={() => filter.onChange("all")} aria-pressed={filter.active === "all"} className={`${chip} ${filter.active === "all" ? chipOn : chipOff}`}>{t("الكل")}</button>) : (<Link to="/categories" className={`${chip} ${pathname === "/categories" ? chipOn : chipOff}`}>{t("الكل")}</Link>)}
            {categories.map((c) => {
                const active = filter ? filter.active === c.slug : pathname === `/category/${c.slug}`;
                const label = (<span className="truncate max-w-[11rem]">{t(c.name ?? "")}</span>);
                return filter ? (<button key={c.slug} type="button" onClick={() => filter.onChange(c.slug)} aria-pressed={active} className={`${chip} ${active ? chipOn : chipOff}`}>{label}</button>) : (<Link key={c.slug} to="/category/$slug" params={{ slug: c.slug }} className={`${chip} ${active ? chipOn : chipOff}`}>{label}</Link>);
            })}
          </div>
        </nav>)}

      {/* Mobile drawer */}
      {open && (<div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)}/>
          <div className="absolute end-0 top-0 bottom-0 w-80 max-w-[85%] bg-background border-s border-border p-5 overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="font-bold text-base">FPI STORE</div>
              <button onClick={() => setOpen(false)} className={iconBtn} aria-label={t("إغلاق")}>
                <X className="w-5 h-5"/>
              </button>
            </div>
            <div className="space-y-0.5">
              {nav.map((n) => (<Link key={n.to} to={n.to} onClick={() => { setOpen(false); if (n.to === "/") scrollHomeToTop(); }} resetScroll className={`block px-3 py-2.5 rounded-lg text-[15px] transition-colors duration-150 hover:bg-surface-2 ${pathname === n.to ? "text-foreground font-semibold bg-surface" : "text-muted-foreground"}`}>
                  {t(n.label ?? "")}
                </Link>))}
            </div>
            <DrawerAuthRow onNavigate={() => setOpen(false)}/>
            <div className="mt-5 pt-5 border-t border-border">
              <div className="text-xs text-muted-foreground mb-2 px-3">{t("\u0627\u0644\u0623\u0642\u0633\u0627\u0645")}</div>
              <div className="space-y-0.5">
                {categories.map((c) => (<Link key={c.slug} to="/category/$slug" params={{ slug: c.slug }} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-2 text-sm transition-colors duration-150">
                    {c.image_url ? <img src={c.image_url} alt="" loading="lazy" className="w-6 h-6 rounded-md object-cover shrink-0"/> : <span className="text-lg">{c.icon}</span>}
                    <span className="truncate">{t(c.name ?? "")}</span>
                  </Link>))}
              </div>
            </div>
          </div>
        </div>)}

      <main className="flex-1">{children}</main>
      <WelcomeSheet />

      {/* Footer */}
      <footer className="mt-16 border-t border-border">
        <div className="container mx-auto px-4 py-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="font-bold text-base mb-3">FPI STORE</div>
            <p className="text-sm text-muted-foreground">{t(" \u0645\u062A\u062C\u0631\u0643 \u0627\u0644\u0639\u0631\u0627\u0642\u064A \u0627\u0644\u0623\u0648\u0644 \u0644\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0627\u0644\u0631\u0642\u0645\u064A\u0629 \u0648\u0627\u0644\u0623\u0644\u0639\u0627\u0628 \u0648\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0647\u062F\u0627\u064A\u0627. \u062A\u0633\u0644\u064A\u0645 \u0641\u0648\u0631\u064A \u0648\u0623\u0633\u0639\u0627\u0631 \u0645\u0646\u0627\u0641\u0633\u0629. ")}</p>
          </div>
          <div>
            <div className="text-sm font-semibold mb-3">{t("\u0631\u0648\u0627\u0628\u0637 \u0633\u0631\u064A\u0639\u0629")}</div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link to="/" onClick={scrollHomeToTop} resetScroll className="block hover:text-foreground transition-colors duration-150">{t("\u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629")}</Link>
              <Link to="/categories" className="block hover:text-foreground transition-colors duration-150">{t("\u0627\u0644\u0623\u0642\u0633\u0627\u0645")}</Link>
              <Link to="/orders" className="block hover:text-foreground transition-colors duration-150">{t("\u0637\u0644\u0628\u0627\u062A\u064A")}</Link>
              <Link to="/how-to-buy" className="block hover:text-foreground transition-colors duration-150">{t("دليل الشراء")}</Link>
              <Link to="/cart" className="block hover:text-foreground transition-colors duration-150">{t("\u0627\u0644\u0633\u0644\u0629")}</Link>
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold mb-3">{t("\u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0641\u0646\u064A")}</div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <a href="https://wa.me/9647770586502" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-border-strong text-foreground font-medium hover:bg-surface-2 transition-colors duration-150">
                <MessageCircle className="w-4 h-4 text-primary"/>{t(" \u062A\u0648\u0627\u0635\u0644 \u0639\u0628\u0631 \u0648\u0627\u062A\u0633\u0627\u0628 ")}</a>
              <div className="text-xs">{t("\u0648\u0627\u062A\u0633\u0627\u0628: 07770586502")}</div>
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold mb-3">{t("\u062A\u0627\u0628\u0639\u0646\u0627")}</div>
            <SocialsFooter />
          </div>

        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()}{t(" FPI STOR \u2014 \u062C\u0645\u064A\u0639 \u0627\u0644\u062D\u0642\u0648\u0642 \u0645\u062D\u0641\u0648\u0638\u0629 ")}</div>
      </footer>

      {/* Floating action buttons: dynamic socials */}
      <SocialsFloating raised={tabBar}/>

      {tabBar && <TabBar count={count} pathname={pathname} isAdmin={isAdmin}/>}

    </div>);
}
const iconBtn = "relative w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors duration-150";
const badge = "price absolute -top-0.5 -end-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground";
const chip = "shrink-0 h-9 px-4 rounded-full border text-sm inline-flex items-center transition-colors duration-150";
const chipOn = "border-primary bg-primary/15 font-semibold text-foreground";
const chipOff = "border-border text-muted-foreground hover:text-foreground";
function scrollHomeToTop() {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}
function TopBar() {
    useLanguage();
    const [paused, setPaused] = useState(true);
    useEffect(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const syncMotion = () => setPaused(motion.matches);
        syncMotion();
        motion.addEventListener("change", syncMotion);
        return () => motion.removeEventListener("change", syncMotion);
    }, []);
    const settings = useCatalog((s) => s.settings);
    const enabled = settings["marquee_enabled"] !== "false";
    let items: string[] = [];
    try {
        items = JSON.parse(settings["marquee_items"] || "[]");
        items = Array.isArray(items) ? items.filter((item) => typeof item === "string" && item.trim().length > 0) : [];
    }
    catch {
        items = [];
    }
    const showItems = enabled && items.length > 0;
    if (!showItems) return null;
    return (<div className="border-b border-primary/20 bg-primary/10 text-xs font-semibold text-primary">
      <div className="container mx-auto px-4 h-8 flex items-center gap-3">
        <div className="flex-1 min-w-0 overflow-hidden" dir="ltr">
          <div data-testid="store-marquee" className="flex w-max min-w-[200%] whitespace-nowrap animate-marquee" style={{ animationPlayState: paused ? "paused" : "running" }}>
              {Array.from({ length: 2 }).map((_, i) => (<div key={i} aria-hidden={i === 1 ? true : undefined} className="flex flex-1 items-center justify-around gap-8 px-4 shrink-0">
                  {items.map((item, j) => <span key={j} dir="auto">{t(item)}</span>)}
                </div>))}
            </div>
        </div>
        <button type="button" onClick={() => setPaused((value) => !value)} aria-label={t(paused ? "تشغيل الشريط المتحرك" : "إيقاف الشريط المتحرك")} className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-surface-2">
          {paused ? <Play className="h-3.5 w-3.5"/> : <Pause className="h-3.5 w-3.5"/>}
        </button>
      </div>
    </div>);
}
function LanguageSwitch() {
    const { language, setLanguage } = useLanguage();
    const label = language === "ar" ? "التبديل إلى الإنجليزية" : "التبديل إلى العربية";
    return (<button type="button" onClick={() => setLanguage(language === "ar" ? "en" : "ar")} aria-label={label} title={label} className={iconBtn}>
      <Globe className="w-[19px] h-[19px]" aria-hidden="true"/>
    </button>);
}
function SocialsFooter() {
    useLanguage();
    const socials = useCatalog((s) => s.socials);
    if (socials.length === 0) {
        return (<div className="text-sm text-muted-foreground space-y-2">
        <div>{t("\u0648\u0627\u062A\u0633\u0627\u0628: 07770586502")}</div>
        <div>{t("\u062A\u0644\u064A\u062C\u0631\u0627\u0645: @FPI101")}</div>
      </div>);
    }
    return (<div className="flex flex-wrap gap-2">
      {socials.map((s) => (<a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-border hover:border-border-strong text-xs transition-colors duration-150">
          {s.image_url ? (<img loading="lazy" decoding="async" src={s.image_url} alt="" className="w-5 h-5 rounded object-cover"/>) : (<MessageCircle className="w-4 h-4"/>)}
          {t(s.name ?? "")}
        </a>))}
    </div>);
}
function SocialsFloating({ raised }: { raised: boolean }) {
    useLanguage();
    const socials = useCatalog((s) => s.socials);
    const list = socials.length > 0 ? socials : [
        { id: "wa", name: "واتساب", url: "https://wa.me/9647770586502", image_url: null as string | null },
        { id: "tg", name: "تليجرام", url: "https://t.me/FPI101", image_url: null as string | null },
    ];
    return (<div className={`fixed left-2 md:left-4 z-30 flex flex-col gap-2 ${raised ? "bottom-[calc(5rem+env(safe-area-inset-bottom))] sm:bottom-4" : "bottom-4"}`}>
      {list.map((s) => (<a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={t(s.name ?? "")} className="w-11 h-11 rounded-full bg-primary shadow-lg flex items-center justify-center overflow-hidden border-2 border-foreground/20">
          {s.image_url ? (<img loading="lazy" decoding="async" src={s.image_url} alt={t(s.name ?? "")} className="w-full h-full object-cover"/>) : s.name.includes(t("تليجرام")) || /telegram/i.test(s.url) ? (<Send className="w-6 h-6 text-white"/>) : (<MessageCircle className="w-6 h-6 text-white"/>)}
        </a>))}
    </div>);
}
// Session-aware auth control: sign-in with Google when signed out,
// avatar + account menu when signed in.
function AuthMenu({ isAdmin }: { isAdmin: boolean }) {
    useLanguage();
    const user = useSession((s) => s.user);
    const ready = useSession((s) => s.ready);
    const [open, setOpen] = useState(false);
    const navigate = useNavigate();
    if (!ready) {
        return <div className="w-10 h-10 rounded-lg skeleton" aria-hidden="true"/>;
    }
    if (!user) {
        return (<Link to="/auth" className={iconBtn} aria-label={t("تسجيل الدخول")}>
        <User className="w-[19px] h-[19px]"/></Link>);
    }
    const logout = async () => {
        setOpen(false);
        await signOutCustomer();
        toast.success(t("تم تسجيل الخروج"));
        navigate({ to: "/" });
    };
    return (<div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className={iconBtn} aria-label={t("حسابي")}>
        {user.avatarUrl ? (<img loading="lazy" decoding="async" src={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" referrerPolicy="no-referrer"/>) : (<span className="w-7 h-7 rounded-full bg-surface-2 border border-border-strong flex items-center justify-center font-semibold text-xs">{(user.name || user.email || t("؟")).charAt(0)}</span>)}
      </button>
      {open && (<>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}/>
          <div className="absolute end-0 top-12 z-50 w-56 bg-surface border border-border-strong rounded-xl p-2 shadow-lg">
            <AccountPanel isAdmin={isAdmin} onClose={() => setOpen(false)} onLogout={logout}/>
          </div>
        </>)}
    </div>);
}
// Signed-in account actions, shown from the header avatar and from the phone tab bar.
function AccountPanel({ isAdmin, onClose, onLogout }: { isAdmin: boolean; onClose: () => void; onLogout: () => void }) {
    useLanguage();
    const user = useSession((s) => s.user);
    if (!user) return null;
    return (<div className="space-y-0.5">
      <div className="px-2 pb-2 border-b border-border mb-1">
        <div className="font-bold text-sm truncate">{user.name || t("مستخدم")}</div>
        <div className="text-[11px] text-muted-foreground truncate" dir="ltr">{user.email}</div>
      </div>
      <Link to="/account" onClick={onClose} className="flex items-center gap-2 px-2 py-2.5 rounded-lg text-sm hover:bg-surface-2 font-medium">
        <UserRound className="w-4 h-4"/>{t("معلوماتي")}</Link>
      <Link to="/orders" onClick={onClose} className="flex items-center gap-2 px-2 py-2.5 rounded-lg text-sm hover:bg-surface-2 font-medium">
        <Package className="w-4 h-4"/>{t(" \u0637\u0644\u0628\u0627\u062A\u064A ")}</Link>
      {isAdmin && (<Link to="/admin" onClick={onClose} className="flex items-center gap-2 px-2 py-2.5 rounded-lg text-sm hover:bg-surface-2 font-medium">
          <LayoutDashboard className="w-4 h-4"/>{t("لوحة الإدارة")}</Link>)}
      <button type="button" onClick={onLogout} className="w-full flex items-center gap-2 px-2 py-2.5 rounded-lg text-sm hover:bg-surface-2 text-destructive font-medium">
        <LogOut className="w-4 h-4"/>{t(" \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C ")}</button>
    </div>);
}
// Phone-only bottom navigation: home, store, cart, orders, account.
function TabBar({ count, pathname, isAdmin }: { count: number; pathname: string; isAdmin: boolean }) {
    useLanguage();
    const user = useSession((s) => s.user);
    const navigate = useNavigate();
    const [account, setAccount] = useState(false);
    const on = (id: string) => id === "home" ? pathname === "/"
        : id === "store" ? /^\/(categor|product|search)/.test(pathname)
        : id === "cart" ? /^\/(cart|checkout)/.test(pathname)
        : id === "orders" ? pathname.startsWith("/orders")
        : pathname.startsWith("/auth") || account;
    const item = (active: boolean) => `relative mx-auto flex h-14 w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] transition-colors duration-150 ${active ? "bg-primary/15 font-semibold text-neon" : "text-muted-foreground"}`;
    const logout = async () => {
        setAccount(false);
        await signOutCustomer();
        toast.success(t("تم تسجيل الخروج"));
        navigate({ to: "/" });
    };
    return (<>
      {account && user && (<div className="fixed inset-0 z-40 sm:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setAccount(false)}/>
          <div role="dialog" aria-label={t("حسابي")} className="absolute inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] rounded-2xl border border-primary/20 bg-surface p-3">
            <AccountPanel isAdmin={isAdmin} onClose={() => setAccount(false)} onLogout={logout}/>
          </div>
        </div>)}
      <nav aria-label={t("التنقل")} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
        <ul className="grid grid-cols-5 px-2 py-1.5">
          <li><Link to="/" onClick={scrollHomeToTop} resetScroll className={item(on("home"))}><Home className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("الرئيسية")}</Link></li>
          <li><Link to="/categories" className={item(on("store"))}><Store className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("المتجر")}</Link></li>
          <li><Link to="/cart" className={item(on("cart"))}><ShoppingBag className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("السلة")}
              {count > 0 && <span data-testid="tab-cart-count" className="price absolute end-[22%] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{count}</span>}
            </Link></li>
          <li><Link to="/orders" className={item(on("orders"))}><Receipt className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("طلباتي")}</Link></li>
          <li>{user ? (<button type="button" onClick={() => setAccount((v) => !v)} aria-expanded={account} className={item(on("me"))}><User className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("حسابي")}</button>) : (<Link to="/auth" className={item(on("me"))}><User className="h-[21px] w-[21px]" strokeWidth={1.7}/>{t("حسابي")}</Link>)}</li>
        </ul>
      </nav>
    </>);
}
function DrawerAuthRow({ onNavigate }: {
    onNavigate: () => void;
}) {
    useLanguage();
    const user = useSession((s) => s.user);
    if (user) {
        return (<Link to="/orders" onClick={onNavigate} className="flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-surface font-medium">
        {user.avatarUrl ? (<img loading="lazy" decoding="async" src={user.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" referrerPolicy="no-referrer"/>) : (<span className="w-8 h-8 rounded-full bg-surface-2 border border-border-strong flex items-center justify-center text-sm font-semibold">
            {(user.name || user.email || t("؟")).charAt(0)}
          </span>)}
        <span className="truncate">{user.name || user.email}</span>
      </Link>);
    }
    return (<Link to="/auth" onClick={onNavigate} className="mt-3 inline-flex items-center gap-2 w-full h-11 px-3 rounded-lg border border-border-strong font-medium justify-center hover:bg-surface-2 transition-colors duration-150">
      <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0"><GoogleIcon className="w-4 h-4"/></span>{t("الدخول بحساب جوجل")}</Link>);
}
export function Container({ children, className = "" }: {
    children: ReactNode;
    className?: string;
}) {
    useLanguage();
    return <div className={`container mx-auto px-4 ${className}`}>{children}</div>;
}

// Search row that opens under the header; submitting goes to the search page.
function HeaderSearch({ onDone }: { onDone: () => void }) {
    useLanguage();
    const navigate = useNavigate();
    const [q, setQ] = useState("");
    return (<form role="search" onSubmit={(e) => { e.preventDefault(); onDone(); navigate({ to: "/search", search: q.trim() ? { q: q.trim() } : {} }); }} className="container mx-auto px-4 pb-3 sm:px-6">
      <label className="flex h-11 items-center gap-2 rounded-full border border-primary/20 bg-surface px-4 focus-within:border-primary/50 transition-colors duration-150">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground"/>
        <input autoFocus type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ابحث عن اشتراك، لعبة، بطاقة…")} className="w-full min-w-0 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"/>
        {q && (<button type="button" aria-label={t("مسح")} onClick={() => setQ("")} className="shrink-0 text-muted-foreground hover:text-foreground"><X className="h-4 w-4"/></button>)}
      </label>
    </form>);
}
