import { useState, useRef, useEffect, cloneElement, isValidElement } from "react";
import { Trans, useTranslation } from "react-i18next";
import { z } from "zod";
import { Shield, Code2, Layout, TrendingUp, Workflow, Sparkles, CheckCircle2, Star, ArrowRight, Loader2, Facebook, Linkedin, Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Turnstile, type TurnstileHandle } from "@/components/Turnstile";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile";
import logo from "@/assets/jc-logo.png";
import markMurrayPhoto from "@/assets/testimonials/mark_murray.jpg";
import christineJamesPhoto from "@/assets/testimonials/christine_james.jpg";
import antonioJesusPhoto from "@/assets/testimonials/antonio_jesus.jpg";

// Same-origin Pages Function endpoint. POST /api/lead.
const WORKER_URL = "/api/lead";

// Translation keys for service cards. The `i18n-key` constants are referenced
// in src/locales/en/common.json under services.items.<key>.{title,short}.
const SERVICE_KEYS = ["custom", "integrations", "security", "design", "ai", "strategy"] as const;
const SERVICE_ICONS: Record<(typeof SERVICE_KEYS)[number], LucideIcon> = {
  custom: Code2,
  integrations: Workflow,
  security: Shield,
  design: Layout,
  ai: Sparkles,
  strategy: TrendingUp,
};

const TRUST_POINT_KEYS = ["ownerLed", "fixedScope", "documented", "secureA11y"] as const;

// Testimonial photos paired with i18n keys. Photos are imported (not
// referenced as runtime URL strings) so Vite fingerprints them for cache-
// busting and so a missing asset is a build-time error.
const TESTIMONIAL_KEYS = ["murray", "james", "jesus"] as const;
const TESTIMONIAL_PHOTOS: Record<(typeof TESTIMONIAL_KEYS)[number], string> = {
  murray: markMurrayPhoto,
  james: christineJamesPhoto,
  jesus: antonioJesusPhoto,
};

const Index = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:rounded-md focus:bg-foreground focus:text-background focus:px-3 focus:py-2 focus:shadow-soft focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {t("skipLink")}
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <Services />
        <TrustBar />
        <Testimonials />
        <Contact />
      </main>
      <Footer />
    </div>
  );
};

// Section links shared by the desktop nav and the mobile menu, so the two
// can't drift apart.
const NAV_LINKS = [
  { href: "#services", key: "nav.services" },
  { href: "#trust", key: "nav.whyUs" },
  { href: "#testimonials", key: "nav.testimonials" },
  { href: "#contact", key: "nav.contact" },
] as const;

const Nav = () => {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the menu and returns focus to the toggle, so keyboard
  // users aren't left on a link that just disappeared.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-3">
          <img src={logo} alt={t("nav.logoAlt")} className="h-9 w-9 object-contain" />
          <span className="font-semibold tracking-tight">{t("nav.brand")}</span>
        </a>
        <nav aria-label={t("nav.label")} className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
          {NAV_LINKS.map(({ href, key }) => (
            <a key={href} href={href} className="hover:text-foreground transition-colors">{t(key)}</a>
          ))}
          <Button asChild size="sm" className="rounded-full bg-foreground text-background hover:bg-foreground/85">
            <a href="#contact">{t("nav.getQuote")}</a>
          </Button>
        </nav>
        <button
          ref={toggleRef}
          type="button"
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-md text-foreground hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
        </button>
      </div>
      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label={t("nav.label")}
          // Capped to the space under the 64px header and scrollable, so the
          // CTA stays reachable on short (e.g. landscape phone) screens.
          className="md:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-background px-6 pb-6 pt-2"
        >
          <ul className="flex flex-col">
            {NAV_LINKS.map(({ href, key }) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={closeMenu}
                  className="block py-3 text-base text-muted-foreground hover:text-foreground transition-colors"
                >
                  {t(key)}
                </a>
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className="mt-4 w-full rounded-full bg-foreground text-background hover:bg-foreground/85">
            <a href="#contact" onClick={closeMenu}>{t("nav.getQuote")}</a>
          </Button>
        </nav>
      )}
    </header>
  );
};

const Hero = () => {
  const { t } = useTranslation();
  return (
    <section id="top" className="px-6 py-20 lg:py-28 max-w-6xl mx-auto grid grid-cols-12 gap-y-10 lg:gap-x-10 items-center">
      <div className="col-span-12 lg:col-span-7">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-medium mb-5">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          {t("hero.tagline")}
        </div>
        <h1 className="text-4xl md:text-6xl font-semibold tracking-tight leading-[1.05] text-balance">
          <Trans i18nKey="hero.titleStart" />
          <span className="text-primary"><Trans i18nKey="hero.titleEmphasis" /></span>
          <Trans i18nKey="hero.titleEnd" />
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-lg leading-relaxed">
          {t("hero.subtitle")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-full bg-foreground text-background hover:bg-foreground/85">
            <a href="#contact">
              {t("hero.ctaStart")} <ArrowRight className="ml-2 size-4" aria-hidden="true" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full">
            <a href="#services">{t("hero.ctaServices")}</a>
          </Button>
        </div>
      </div>
      <div className="col-span-12 lg:col-span-5 flex items-center justify-center">
        <div className="relative aspect-square w-full max-w-sm rounded-3xl border border-border bg-gradient-soft flex items-center justify-center shadow-soft">
          <div className="absolute inset-0 bg-primary/5 blur-3xl rounded-full" />
          <img src={logo} alt={t("hero.imageAlt")} className="relative size-56 object-contain" />
        </div>
      </div>
    </section>
  );
};

const Services = () => {
  const { t } = useTranslation();
  return (
    <section id="services" className="px-6 pb-20 max-w-6xl mx-auto">
      <div className="mb-10">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">{t("services.eyebrow")}</p>
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">{t("services.title")}</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SERVICE_KEYS.map((key) => {
          const Icon = SERVICE_ICONS[key];
          return (
            <article
              key={key}
              className="p-6 rounded-2xl border border-border hover:border-foreground/20 hover:shadow-soft transition-all bg-card"
            >
              <div className="size-10 rounded-xl bg-accent flex items-center justify-center mb-4">
                <Icon aria-hidden="true" className="size-5 text-primary" />
              </div>
              <h3 className="font-semibold">{t(`services.items.${key}.title`)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{t(`services.items.${key}.short`)}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
};

const TrustBar = () => {
  const { t } = useTranslation();
  return (
    <section id="trust" className="px-6 py-16 bg-secondary/60 border-y border-border">
      <div className="max-w-6xl mx-auto grid grid-cols-12 gap-y-10 lg:gap-x-10 items-center">
        <div className="col-span-12 lg:col-span-5">
          <div className="flex items-center gap-2 mb-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} aria-hidden="true" className="size-4 fill-amber-400 text-amber-400" />
            ))}
            <span className="text-sm text-muted-foreground font-medium ml-1">{t("trust.since")}</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
            {t("trust.title")}
          </h2>
        </div>
        <ul className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TRUST_POINT_KEYS.map((key) => (
            <li key={key} className="flex items-start gap-3 p-4 rounded-xl bg-background border border-border">
              <CheckCircle2 aria-hidden="true" className="size-5 text-primary shrink-0 mt-0.5" />
              <span className="text-sm font-medium">{t(`trust.points.${key}`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

const Testimonials = () => {
  const { t } = useTranslation();
  return (
    <section id="testimonials" className="px-6 py-20 max-w-6xl mx-auto">
      <div className="mb-12">
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">
          {t("testimonials.eyebrow")}
        </p>
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
          {t("testimonials.title")}
        </h2>
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {TESTIMONIAL_KEYS.map((key) => {
          const name = t(`testimonials.items.${key}.name`);
          return (
            <li key={key}>
              <figure className="h-full flex flex-col gap-4 p-6 rounded-xl bg-background border border-border">
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} aria-hidden="true" className="size-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <blockquote className="text-sm text-foreground/90 leading-relaxed flex-1">
                  <p>{t(`testimonials.items.${key}.quote`)}</p>
                </blockquote>
                <figcaption className="flex items-center gap-3 pt-4 border-t border-border">
                  <img
                    src={TESTIMONIAL_PHOTOS[key]}
                    alt={t("testimonials.photoAlt", { name })}
                    loading="lazy"
                    width={48}
                    height={48}
                    className="size-12 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-semibold">{name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`testimonials.items.${key}.role`)}
                    </p>
                  </div>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const Contact = () => {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const turnstileRef = useRef<TurnstileHandle>(null);

  // Schema is built inside the component so error messages can be translated.
  // Zod messages are returned as keys; the UI translates them at render time.
  const leadSchema = z.object({
    firstname: z.string().trim().min(1, "contact.errors.firstnameRequired").max(80),
    lastname: z.string().trim().min(1, "contact.errors.lastnameRequired").max(80),
    email: z.string().trim().email("contact.errors.emailInvalid").max(200),
    company: z.string().trim().max(120).optional().or(z.literal("")),
    message: z.string().trim().max(1000).optional().or(z.literal("")),
  });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const raw = {
      firstname: String(fd.get("firstname") ?? ""),
      lastname: String(fd.get("lastname") ?? ""),
      email: String(fd.get("email") ?? ""),
      company: String(fd.get("company") ?? ""),
      message: String(fd.get("message") ?? ""),
    };

    const parsed = leadSchema.safeParse(raw);
    if (!parsed.success) {
      const flat = z.flattenError(parsed.error).fieldErrors;
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(flat)) if (v && v[0]) next[k] = t(v[0]);
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);

    // Turnstile writes its token into this hidden field. Sent as-is: the
    // server decides whether a token is required.
    const turnstileToken = String(fd.get("cf-turnstile-response") ?? "");

    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(turnstileToken ? { ...parsed.data, turnstileToken } : parsed.data),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      setDone(true);
      toast({ title: t("contact.toast.successTitle"), description: t("contact.toast.successBody") });
    } catch {
      // No PII in logs (form data may contain personal info). Toast handles the
      // user-facing message; transient errors are observable in network tab.
      toast({
        title: t("contact.toast.errorTitle"),
        description: t("contact.toast.errorBody"),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
      // Tokens are single-use; get a fresh one in case the visitor retries.
      turnstileRef.current?.reset();
    }
  };

  return (
    <section id="contact" className="px-6 py-20 max-w-6xl mx-auto">
      <div className="grid grid-cols-12 gap-y-10 lg:gap-x-10 items-start">
        <div className="col-span-12 lg:col-span-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">{t("contact.eyebrow")}</p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
            <Trans i18nKey="contact.titleStart" />
            <span className="text-primary"><Trans i18nKey="contact.titleEmphasis" /></span>
          </h2>
          <p className="mt-4 text-muted-foreground leading-relaxed max-w-md">
            {t("contact.subtitle")}
          </p>
        </div>

        <div className="col-span-12 lg:col-span-7">
          {done ? (
            <div className="p-8 rounded-2xl border border-border bg-accent/40 flex items-start gap-4" role="status" aria-live="polite">
              <CheckCircle2 aria-hidden="true" className="size-6 text-primary shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-lg">{t("contact.success.title")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("contact.success.body")}
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              className="p-6 md:p-8 rounded-2xl border border-border bg-card shadow-soft space-y-5"
              noValidate
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field id="firstname" label={t("contact.fields.firstname")} required error={errors.firstname}>
                  <Input id="firstname" name="firstname" required autoComplete="given-name" />
                </Field>
                <Field id="lastname" label={t("contact.fields.lastname")} required error={errors.lastname}>
                  <Input id="lastname" name="lastname" required autoComplete="family-name" />
                </Field>
              </div>
              <Field id="email" label={t("contact.fields.email")} required error={errors.email}>
                <Input id="email" name="email" type="email" required autoComplete="email" inputMode="email" />
              </Field>
              <Field id="company" label={t("contact.fields.company")} optional error={errors.company}>
                <Input id="company" name="company" autoComplete="organization" />
              </Field>
              <Field id="message" label={t("contact.fields.message")} optional error={errors.message}>
                <Textarea id="message" name="message" rows={4} placeholder={t("contact.fields.messagePlaceholder")} />
              </Field>
              {TURNSTILE_SITE_KEY && <Turnstile ref={turnstileRef} siteKey={TURNSTILE_SITE_KEY} />}
              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                aria-busy={submitting}
                className="w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {submitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin motion-reduce:animate-none" /> {t("contact.submit.sending")}
                  </>
                ) : (
                  <>
                    {t("contact.submit.send")} <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                {t("contact.consent")}
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

const Field = ({
  id,
  label,
  optional,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) => {
  const { t } = useTranslation();
  const errorId = `${id}-error`;
  // Inject aria attributes into the single input/textarea child without
  // requiring every call site to repeat them.
  const control = isValidElement(children)
    ? cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
        "aria-required": required ? true : undefined,
      })
    : children;
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex items-center gap-2">
        {label}
        {optional && <span className="text-xs text-muted-foreground font-normal">{t("contact.fields.optional")}</span>}
      </Label>
      {control}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};

const XIcon = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
    {...props}
  >
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

type SocialKey = "linkedin" | "facebook" | "x";
const SOCIAL_LINKS: Array<{ key: SocialKey; href: string; Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; color: string }> = [
  { key: "linkedin", href: "https://www.linkedin.com/company/james-consulting-llc", Icon: Linkedin, color: "#0A66C2" },
  { key: "facebook", href: "https://www.facebook.com/jamesconsultingllc/", Icon: Facebook, color: "#1877F2" },
  { key: "x", href: "https://x.com/JamesConsultin2", Icon: XIcon, color: "#000000" },
];

const Footer = () => {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-border px-6 py-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-3">
          <img src={logo} alt="" className="h-6 w-6 object-contain" />
          <span>{t("footer.copyright", { year: new Date().getFullYear() })}</span>
        </div>
        <div className="flex items-center gap-6">
          <a href="#services" className="hover:text-foreground transition-colors">{t("footer.services")}</a>
          <a href="#contact" className="hover:text-foreground transition-colors">{t("footer.contact")}</a>
        </div>
        <ul className="flex items-center gap-2" aria-label={t("footer.socialLabel")}>
          {SOCIAL_LINKS.map(({ key, href, Icon, color }) => {
            const name = t(`footer.social.${key}`);
            return (
              <li key={key}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("footer.socialLinkAria", { name })}
                  style={{ ["--c" as string]: color }}
                  className="inline-flex size-9 items-center justify-center rounded-full border border-(--c) bg-(--c) text-white transition-colors hover:bg-white hover:text-(--c) focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c)"
                >
                  <Icon aria-hidden="true" className="size-4" />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </footer>
  );
};

export default Index;
