import { ArrowUpRight, Shield, Code2, Layout, TrendingUp, Mail, Phone, MapPin } from "lucide-react";
import logo from "@/assets/jc-logo.png";

const services = [
  {
    code: "SERVICE_01",
    icon: Layout,
    title: "Creative Concept",
    body: "We translate complex business requirements into high-fidelity blueprints. Outside-the-box thinking, tailored to your problem.",
  },
  {
    code: "SERVICE_02",
    icon: Code2,
    title: "Interface Design",
    body: "Immersive, high-performance user experiences engineered for clarity, speed, and repeat engagement.",
  },
  {
    code: "SERVICE_03",
    icon: Shield,
    title: "Security",
    body: "OWASP-aligned secure code practices baked into every layer of every project we ship.",
  },
  {
    code: "SERVICE_04",
    icon: TrendingUp,
    title: "Business Solutions",
    body: "Innovative, cost-effective software architecture designed to scale your business — not your overhead.",
  },
];

const Index = () => {
  return (
    <div className="min-h-dvh bg-background text-foreground selection:bg-technical-red selection:text-white">
      {/* Grid backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 grid-overlay opacity-40" />
      <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top,hsl(var(--technical-red)/0.08),transparent_60%)]" />

      {/* Nav */}
      <nav className="relative z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto flex items-stretch h-20">
          <a href="#top" className="flex items-center gap-3 px-6 lg:px-8 border-r border-border">
            <img src={logo} alt="James Consulting logo" className="h-10 w-10 object-contain" />
            <span className="font-mono text-sm tracking-tight font-semibold flex items-center gap-2">
              <span className="size-2 bg-technical-red" />
              JAMES <span className="text-muted-foreground">// CONSULTING</span>
            </span>
          </a>
          <div className="flex-1 hidden md:flex items-center px-12 gap-10">
            <a href="#services" className="text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">01. Services</a>
            <a href="#about" className="text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">02. About</a>
            <a href="#contact" className="text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">03. Contact</a>
          </div>
          <div className="flex items-center px-6 lg:px-8 border-l border-border">
            <a
              href="#contact"
              className="font-mono text-xs uppercase tracking-widest bg-foreground text-background px-5 py-2.5 hover:bg-technical-red hover:text-primary-foreground transition-colors cursor-pointer"
            >
              Start a Project
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <main id="top" className="relative z-10">
        <section className="max-w-[1440px] mx-auto">
          <div className="grid grid-cols-12">
            <div className="col-span-12 lg:col-span-8 p-8 md:p-16 lg:p-24 border-b lg:border-b-0 lg:border-r border-border">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-card border border-border text-[10px] font-mono text-technical-red mb-8 uppercase tracking-widest">
                <span className="size-1.5 rounded-full bg-technical-red animate-pulse" />
                Status: Available for Q2 Engagements
              </div>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-semibold leading-[0.95] tracking-tighter mb-10 text-balance">
                Structural integrity for{" "}
                <span className="text-muted-foreground">your digital infrastructure.</span>
              </h1>
              <p className="max-w-[55ch] text-lg text-muted-foreground font-light leading-relaxed mb-12">
                From inception to implementation, we engineer secure, well-documented software alongside our clients — ensuring what ships is exactly what was envisioned.
              </p>
              <div className="flex flex-wrap gap-4 items-center">
                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 px-7 py-4 bg-technical-red text-primary-foreground font-mono text-sm uppercase tracking-widest hover:brightness-110 transition-all shadow-red"
                >
                  Initialize Project <ArrowUpRight className="size-4" />
                </a>
                <a
                  href="#services"
                  className="inline-flex items-center gap-2 px-7 py-4 border border-border text-foreground font-mono text-sm uppercase tracking-widest hover:bg-card transition-all"
                >
                  Review Services
                </a>
              </div>
            </div>

            {/* Right: Logo emblem */}
            <div className="col-span-12 lg:col-span-4 bg-card/50 flex flex-col">
              <div className="flex-1 flex items-center justify-center p-12 relative">
                <div className="absolute inset-8 border border-border/60" />
                <div className="absolute -top-1 left-7 size-2 bg-technical-red" />
                <div className="absolute -bottom-1 right-7 size-2 bg-technical-red" />
                <div className="relative">
                  <div className="absolute inset-0 bg-technical-red/20 blur-3xl rounded-full" />
                  <img src={logo} alt="James Consulting" className="relative size-56 object-contain drop-shadow-2xl" />
                </div>
              </div>
              <div className="p-8 border-t border-border">
                <div className="font-mono text-[10px] text-muted-foreground uppercase mb-4 tracking-widest">
                  System Diagnostics
                </div>
                <div className="space-y-3">
                  <Diag label="Code Quality" value="A+" />
                  <Diag label="OWASP Compliance" value="VERIFIED" />
                  <Diag label="Documentation" value="FULL" />
                </div>
              </div>
            </div>
          </div>

          {/* Services strip */}
          <div id="services" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-border">
            {services.map((s, i) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.code}
                  className={`group p-8 lg:p-10 hover:bg-card transition-colors ${
                    i < services.length - 1 ? "lg:border-r border-border" : ""
                  } ${i < 2 ? "md:border-b lg:border-b-0 border-border" : ""} ${
                    i === 0 ? "md:border-r lg:border-r border-border" : ""
                  } ${i === 2 ? "md:border-r lg:border-r border-border" : ""}`}
                >
                  <div className="flex items-start justify-between mb-8">
                    <span className="font-mono text-xs text-technical-red">{s.code}</span>
                    <Icon className="size-5 text-muted-foreground group-hover:text-technical-red transition-colors" />
                  </div>
                  <h3 className="text-xl font-medium mb-3">{s.title}</h3>
                  <p className="text-sm text-muted-foreground font-light leading-relaxed">{s.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* About */}
        <section id="about" className="border-t border-border">
          <div className="max-w-[1440px] mx-auto grid grid-cols-12 gap-0">
            <div className="col-span-12 lg:col-span-5 p-8 md:p-16 lg:p-24 lg:border-r border-border">
              <span className="font-mono text-xs text-technical-red uppercase tracking-widest">[ Section_02 ]</span>
              <h2 className="mt-6 text-4xl lg:text-5xl font-semibold tracking-tighter leading-tight text-balance">
                Quality code. Full documentation. Lifelong support.
              </h2>
            </div>
            <div className="col-span-12 lg:col-span-7 p-8 md:p-16 lg:p-24 space-y-6 text-muted-foreground font-light leading-relaxed">
              <p className="text-lg">
                Our goal is to provide excellent service and solutions designed to meet your specific needs. Your satisfaction is our main priority.
              </p>
              <p>
                It doesn't stop on delivery — we provide technical support and bug fixes through the life of every application. Rest easy knowing any issue that may arise will be handled swiftly and efficiently.
              </p>
              <div className="grid grid-cols-3 gap-6 pt-8 border-t border-border">
                <Stat value="100%" label="Documented" />
                <Stat value="24/7" label="Support" />
                <Stat value="A+" label="BBB Accredited" />
              </div>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="border-t border-border bg-card/30">
          <div className="max-w-[1440px] mx-auto p-8 md:p-16 lg:p-24">
            <div className="grid grid-cols-12 gap-12">
              <div className="col-span-12 lg:col-span-7">
                <span className="font-mono text-xs text-technical-red uppercase tracking-widest">[ Section_03 ]</span>
                <h2 className="mt-6 text-5xl lg:text-7xl font-semibold tracking-tighter leading-[0.95] text-balance">
                  Your trusted, all-inclusive software solution provider.
                </h2>
                <a
                  href="mailto:contact@jamesconsulting.biz"
                  className="mt-10 inline-flex items-center gap-3 px-8 py-5 bg-technical-red text-primary-foreground font-mono text-sm uppercase tracking-widest hover:brightness-110 transition-all shadow-red"
                >
                  Start the Conversation <ArrowUpRight className="size-4" />
                </a>
              </div>
              <div className="col-span-12 lg:col-span-5 space-y-px bg-border">
                <ContactRow icon={Mail} label="Email" value="contact@jamesconsulting.biz" href="mailto:contact@jamesconsulting.biz" />
                <ContactRow icon={Phone} label="Phone" value="By appointment" />
                <ContactRow icon={MapPin} label="Location" value="Arlington, Texas" />
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border bg-background py-8">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
            <div className="flex items-center gap-3">
              <img src={logo} alt="" className="h-6 w-6 object-contain" aria-hidden />
              <span>© {new Date().getFullYear()} James Consulting LLC</span>
            </div>
            <div>BBB Accredited · Arlington, TX</div>
          </div>
        </footer>
      </main>
    </div>
  );
};

const Diag = ({ label, value }: { label: string; value: string }) => (
  <div className="space-y-1.5">
    <div className="flex justify-between items-center">
      <span className="text-xs text-foreground/80">{label}</span>
      <span className="text-[10px] font-mono text-technical-red">{value}</span>
    </div>
    <div className="w-full h-px bg-border">
      <div className="h-full w-full bg-technical-red" />
    </div>
  </div>
);

const Stat = ({ value, label }: { value: string; label: string }) => (
  <div>
    <div className="text-3xl font-semibold text-foreground tracking-tighter">{value}</div>
    <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
  </div>
);

const ContactRow = ({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  href?: string;
}) => {
  const Wrap: any = href ? "a" : "div";
  return (
    <Wrap
      href={href}
      className="flex items-center gap-4 p-6 bg-background hover:bg-card transition-colors group"
    >
      <Icon className="size-5 text-technical-red shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="text-sm text-foreground truncate">{value}</div>
      </div>
      {href && <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-technical-red transition-colors" />}
    </Wrap>
  );
};

export default Index;