import { useState, cloneElement, isValidElement } from "react";
import { z } from "zod";
import { Shield, Code2, Layout, TrendingUp, CheckCircle2, Star, ArrowRight, Loader2, Facebook, Linkedin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import logo from "@/assets/jc-logo.png";

// Same-origin Pages Function endpoint. POST /api/lead.
const WORKER_URL = "/api/lead";

const leadSchema = z.object({
  firstname: z.string().trim().min(1, "First name is required").max(80),
  lastname: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email").max(200),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

const SERVICES = [
  { icon: Code2, title: "Custom Software", short: "Web apps, APIs, and integrations engineered from concept to deployment." },
  { icon: Shield, title: "Security & Audits", short: "OWASP-hardened code reviews, pen-testing, and remediation guidance." },
  { icon: Layout, title: "Design & UX", short: "Interfaces that are clean, accessible, and built around real users." },
  { icon: TrendingUp, title: "Strategy", short: "Roadmaps and technical advisory to grow without the headaches." },
];

const TRUST_POINTS = [
  "Owner-led, US-based team",
  "Fixed-scope or retainer",
  "Documented & maintainable code",
  "Security & accessibility by default",
];

const Index = () => {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-foreground focus:text-background focus:px-3 focus:py-2 focus:shadow-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Skip to main content
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <Services />
        <TrustBar />
        <Contact />
      </main>
      <Footer />
    </div>
  );
};

const Nav = () => (
  <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
    <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
      <a href="#top" className="flex items-center gap-3">
        <img src={logo} alt="James Consulting logo" className="h-9 w-9 object-contain" />
        <span className="font-semibold tracking-tight">James Consulting</span>
      </a>
      <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
        <a href="#services" className="hover:text-foreground transition-colors">Services</a>
        <a href="#trust" className="hover:text-foreground transition-colors">Why us</a>
        <a href="#contact" className="hover:text-foreground transition-colors">Contact</a>
        <Button asChild size="sm" className="rounded-full bg-foreground text-background hover:bg-foreground/85">
          <a href="#contact">Get a quote</a>
        </Button>
      </nav>
    </div>
  </header>
);

const Hero = () => (
  <section id="top" className="px-6 py-20 lg:py-28 max-w-6xl mx-auto grid grid-cols-12 gap-10 items-center">
    <div className="col-span-12 lg:col-span-7">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-medium mb-5">
        <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
        Local craft · Worldwide delivery
      </div>
      <h1 className="text-4xl md:text-6xl font-semibold tracking-tight leading-[1.05] text-balance">
        Software built <span className="text-primary">with you</span>, not just for you.
      </h1>
      <p className="mt-6 text-lg text-muted-foreground max-w-lg leading-relaxed">
        From concept to deployment, we collaborate at every milestone — delivering secure,
        well-documented software that grows with your business.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg" className="rounded-full bg-foreground text-background hover:bg-foreground/85">
          <a href="#contact">
            Start your project <ArrowRight className="ml-2 size-4" aria-hidden="true" />
          </a>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-full">
          <a href="#services">See our services</a>
        </Button>
      </div>
    </div>
    <div className="col-span-12 lg:col-span-5 flex items-center justify-center">
      <div className="relative aspect-square w-full max-w-sm rounded-3xl border border-border bg-gradient-soft flex items-center justify-center shadow-soft">
        <div className="absolute inset-0 bg-primary/5 blur-3xl rounded-full" />
        <img src={logo} alt="James Consulting" className="relative size-56 object-contain" />
      </div>
    </div>
  </section>
);

const Services = () => (
  <section id="services" className="px-6 pb-20 max-w-6xl mx-auto">
    <div className="mb-10">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">What we do</p>
      <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">A small team, a wide range.</h2>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {SERVICES.map((s) => {
        const Icon = s.icon;
        return (
          <article
            key={s.title}
            className="p-6 rounded-2xl border border-border hover:border-foreground/20 hover:shadow-soft transition-all bg-card"
          >
            <div className="size-10 rounded-xl bg-accent flex items-center justify-center mb-4">
              <Icon className="size-5 text-primary" />
            </div>
            <h3 className="font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{s.short}</p>
          </article>
        );
      })}
    </div>
  </section>
);

const TrustBar = () => (
  <section id="trust" className="px-6 py-16 bg-secondary/60 border-y border-border">
    <div className="max-w-6xl mx-auto grid grid-cols-12 gap-10 items-center">
      <div className="col-span-12 lg:col-span-5">
        <div className="flex items-center gap-2 mb-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} aria-hidden="true" className="size-4 fill-amber-400 text-amber-400" />
          ))}
          <span className="text-sm text-muted-foreground font-medium ml-1">Trusted since 2008</span>
        </div>
        <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Reliable software partners are hard to find. We aim to be yours.
        </h2>
      </div>
      <ul className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {TRUST_POINTS.map((point) => (
          <li key={point} className="flex items-start gap-3 p-4 rounded-xl bg-background border border-border">
            <CheckCircle2 aria-hidden="true" className="size-5 text-primary shrink-0 mt-0.5" />
            <span className="text-sm font-medium">{point}</span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

const Contact = () => {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
      const flat = parsed.error.flatten().fieldErrors;
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(flat)) if (v && v[0]) next[k] = v[0];
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      setDone(true);
      toast({ title: "Thanks!", description: "We'll be in touch within one business day." });
    } catch {
      // No PII in logs (form data may contain personal info). Toast handles the
      // user-facing message; transient errors are observable in network tab.
      toast({
        title: "Couldn't send your message",
        description: "Please try again, or email support@jamesconsulting.biz.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="px-6 py-20 max-w-6xl mx-auto">
      <div className="grid grid-cols-12 gap-10 items-start">
        <div className="col-span-12 lg:col-span-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">Get in touch</p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
            Tell us about your <span className="text-primary">project.</span>
          </h2>
          <p className="mt-4 text-muted-foreground leading-relaxed max-w-md">
            Share a few details and we'll follow up within one business day with next steps and a clear scope.
          </p>
        </div>

        <div className="col-span-12 lg:col-span-7">
          {done ? (
            <div className="p-8 rounded-2xl border border-border bg-accent/40 flex items-start gap-4" role="status" aria-live="polite">
              <CheckCircle2 aria-hidden="true" className="size-6 text-primary shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-lg">Message received.</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  We've added you to our queue and will be in touch within one business day.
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
                <Field id="firstname" label="First name" required error={errors.firstname}>
                  <Input id="firstname" name="firstname" required autoComplete="given-name" />
                </Field>
                <Field id="lastname" label="Last name" required error={errors.lastname}>
                  <Input id="lastname" name="lastname" required autoComplete="family-name" />
                </Field>
              </div>
              <Field id="email" label="Email" required error={errors.email}>
                <Input id="email" name="email" type="email" required autoComplete="email" inputMode="email" />
              </Field>
              <Field id="company" label="Company" optional error={errors.company}>
                <Input id="company" name="company" autoComplete="organization" />
              </Field>
              <Field id="message" label="What can we help with?" optional error={errors.message}>
                <Textarea id="message" name="message" rows={4} placeholder="A short summary of your project or problem." />
              </Field>
              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                aria-busy={submitting}
                className="w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {submitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin motion-reduce:animate-none" /> Sending…
                  </>
                ) : (
                  <>
                    Send message <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                By submitting you agree to be contacted about your inquiry.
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
        {optional && <span className="text-xs text-muted-foreground font-normal">(optional)</span>}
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

const SOCIAL_LINKS = [
  { name: "LinkedIn", href: "https://www.linkedin.com/company/james-consulting-llc", Icon: Linkedin, color: "#0A66C2" },
  { name: "Facebook", href: "https://www.facebook.com/jamesconsultingllc/", Icon: Facebook, color: "#1877F2" },
  { name: "X", href: "https://x.com/JamesConsultin2", Icon: XIcon, color: "#000000" },
];

const Footer = () => (
  <footer className="border-t border-border px-6 py-10">
    <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
      <div className="flex items-center gap-3">
        <img src={logo} alt="" className="h-6 w-6 object-contain" />
        <span>© {new Date().getFullYear()} James Consulting LLC</span>
      </div>
      <div className="flex items-center gap-6">
        <a href="#services" className="hover:text-foreground transition-colors">Services</a>
        <a href="#contact" className="hover:text-foreground transition-colors">Contact</a>
      </div>
      <ul className="flex items-center gap-2" aria-label="Social media">
        {SOCIAL_LINKS.map(({ name, href, Icon, color }) => (
          <li key={name}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`James Consulting on ${name}`}
              style={{ ["--c" as string]: color }}
              className="inline-flex size-9 items-center justify-center rounded-full border border-[var(--c)] bg-[var(--c)] text-white transition-colors hover:bg-white hover:text-[var(--c)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c)]"
            >
              <Icon aria-hidden="true" className="size-4" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  </footer>
);

export default Index;
