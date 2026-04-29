import { ArrowUpRight, Shield, Code2, Layout, TrendingUp, CheckCircle2, Star } from "lucide-react";
import logo from "@/assets/jc-logo.png";

/**
 * Refined comparison: Option 1 (Structural Precision) and Option 4 (Modern Trust)
 * Each shown in two variations so you can see range within each direction.
 */
const Index = () => {
  return (
    <div className="min-h-dvh bg-zinc-100 text-zinc-900" style={{ fontFamily: "'Inter Tight', system-ui, sans-serif" }}>
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logo} alt="James Consulting" className="h-7 w-7 object-contain" />
            <span className="text-sm font-semibold tracking-tight">Refining: Structural Precision &amp; Modern Trust</span>
          </div>
          <nav className="hidden md:flex items-center gap-1 text-xs font-medium">
            {DIRECTIONS.map((d, i) => (
              <a key={d.id} href={`#dir-${d.id}`} className="px-3 py-1.5 rounded-full hover:bg-zinc-100 transition-colors">
                <span className="text-zinc-400 mr-1.5">0{i + 1}</span>
                {d.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        <p className="text-xs uppercase tracking-[0.25em] text-zinc-500 mb-3">Round 2 · Deep dive</p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight max-w-3xl">
          Two variations each of <em className="not-italic text-[#C40000]">Structural Precision</em> and <em className="not-italic text-[#C40000]">Modern Trust</em>. Pick the one that feels most like James Consulting.
        </h1>
        <p className="mt-3 text-sm text-zinc-500 max-w-2xl">
          Same content, different execution — typography weight, density, color temperature, and how prominently your logo and brand red show up.
        </p>
      </div>

      {DIRECTIONS.map((d, i) => (
        <DirectionFrame key={d.id} index={i} direction={d}>
          {d.render()}
        </DirectionFrame>
      ))}

      <footer className="max-w-7xl mx-auto px-6 py-16 text-sm text-zinc-500">
        Reply with the option name (e.g. "go with Structural A" or "Modern Trust B") and I'll build the full site in that direction.
      </footer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Frame                                                                       */
/* -------------------------------------------------------------------------- */

type Direction = {
  id: string;
  label: string;
  tagline: string;
  render: () => JSX.Element;
};

const DirectionFrame = ({
  index,
  direction,
  children,
}: {
  index: number;
  direction: Direction;
  children: React.ReactNode;
}) => (
  <section id={`dir-${direction.id}`} className="max-w-7xl mx-auto px-6 mb-20">
    <div className="flex items-end justify-between mb-4 gap-6 flex-wrap">
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-zinc-400">Option 0{index + 1}</div>
        <h2 className="text-2xl font-semibold tracking-tight mt-1">{direction.label}</h2>
        <p className="text-sm text-zinc-500 max-w-md mt-1">{direction.tagline}</p>
      </div>
    </div>
    <div className="rounded-2xl overflow-hidden border border-zinc-200 shadow-2xl shadow-zinc-300/40 bg-white">
      {children}
    </div>
  </section>
);

/* -------------------------------------------------------------------------- */
/* 01 — Structural Precision A (original — dark, blueprint grid)               */
/* -------------------------------------------------------------------------- */

const StructuralA = () => (
  <div className="bg-[#080808] text-white" style={{ fontFamily: "'Inter Tight', sans-serif" }}>
    <div
      className="relative"
      style={{
        backgroundImage:
          "linear-gradient(to right, #1a1a1a 1px, transparent 1px), linear-gradient(to bottom, #1a1a1a 1px, transparent 1px)",
        backgroundSize: "4rem 4rem",
      }}
    >
      <nav className="border-b border-[#1a1a1a] bg-black/60 backdrop-blur-md flex items-stretch h-16">
        <div className="flex items-center gap-3 px-6 border-r border-[#1a1a1a]">
          <img src={logo} alt="" className="h-8 w-8 object-contain" />
          <span className="text-xs font-semibold tracking-tight flex items-center gap-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            <span className="size-1.5 bg-[#C40000]" />
            JAMES // CONSULTING
          </span>
        </div>
        <div className="flex-1 hidden md:flex items-center px-8 gap-8 text-[10px] uppercase tracking-widest text-zinc-500" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
          <span>01. Engineering</span>
          <span>02. Security</span>
          <span>03. Strategy</span>
        </div>
        <div className="flex items-center px-6 border-l border-[#1a1a1a]">
          <button className="bg-white text-black px-4 py-1.5 text-[10px] uppercase tracking-widest" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            Initialize
          </button>
        </div>
      </nav>
      <div className="grid grid-cols-12">
        <div className="col-span-12 lg:col-span-8 p-10 lg:p-16 border-r border-[#1a1a1a]">
          <div className="inline-block px-3 py-1 bg-[#0d0d0d] border border-[#1a1a1a] text-[10px] text-[#C40000] mb-6 uppercase tracking-widest" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            ● Status: Operational
          </div>
          <h1 className="text-5xl lg:text-6xl font-semibold leading-[0.95] tracking-tighter mb-6">
            Structural integrity for <span className="text-zinc-500">digital infrastructure.</span>
          </h1>
          <p className="max-w-md text-zinc-400 font-light leading-relaxed mb-8">
            We engineer high-stakes software through the lens of architectural blueprints — secure, documented, and built to last.
          </p>
          <button className="px-6 py-3 bg-[#C40000] text-white text-xs uppercase tracking-widest" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            Review Specifications
          </button>
        </div>
        <div className="col-span-12 lg:col-span-4 bg-[#0d0d0d]/60 flex items-center justify-center p-12 relative min-h-[280px]">
          <div className="absolute inset-6 border border-[#C40000]/30" />
          <div className="absolute -top-1 left-5 size-2 bg-[#C40000]" />
          <div className="absolute -bottom-1 right-5 size-2 bg-[#C40000]" />
          <div className="relative">
            <div className="absolute inset-0 bg-[#C40000]/20 blur-3xl rounded-full" />
            <img src={logo} alt="James Consulting" className="relative size-40 object-contain" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#1a1a1a]">
        {SERVICES.map((s, i) => (
          <div key={s.code} className={`p-6 ${i < 3 ? "lg:border-r border-[#1a1a1a]" : ""} ${i === 0 || i === 2 ? "border-r border-[#1a1a1a]" : ""} ${i < 2 ? "border-b lg:border-b-0 border-[#1a1a1a]" : ""}`}>
            <span className="text-[10px] text-[#C40000]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{s.code}</span>
            <h3 className="mt-4 text-base font-medium">{s.title}</h3>
            <p className="mt-2 text-xs text-zinc-500 leading-relaxed">{s.short}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 02 — Structural Precision B (lighter — graphite/cream, less aggressive)     */
/* -------------------------------------------------------------------------- */

const StructuralB = () => (
  <div className="bg-[#0f1419] text-zinc-100" style={{ fontFamily: "'Inter Tight', sans-serif" }}>
    <nav className="border-b border-white/10 h-16 flex items-center justify-between px-8">
      <div className="flex items-center gap-3">
        <div className="size-9 bg-[#C40000] flex items-center justify-center">
          <img src={logo} alt="" className="h-7 w-7 object-contain" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">James Consulting</span>
          <span className="text-[10px] text-zinc-500 tracking-widest uppercase" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            Software · Engineering · Security
          </span>
        </div>
      </div>
      <div className="hidden md:flex items-center gap-8 text-sm text-zinc-300">
        <span>Engineering</span>
        <span>Security</span>
        <span>About</span>
        <button className="px-5 py-2 bg-white text-[#0f1419] text-sm font-medium">Start a project</button>
      </div>
    </nav>

    <section className="px-8 lg:px-16 py-20 grid grid-cols-12 gap-10 items-center max-w-7xl mx-auto">
      <div className="col-span-12 lg:col-span-7">
        <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-zinc-500 mb-6" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
          <span className="w-8 h-px bg-[#C40000]" />
          Engineering Studio · Est. Arlington, TX
        </div>
        <h1 className="text-5xl lg:text-7xl font-semibold leading-[0.95] tracking-tight mb-8">
          Software that holds up <span className="text-[#ff5252]">under pressure.</span>
        </h1>
        <p className="max-w-lg text-zinc-400 leading-relaxed text-lg mb-10">
          We design, build, and secure mission-critical applications for businesses that can't afford for things to break.
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="px-7 py-3.5 bg-[#C40000] text-white font-medium hover:bg-[#a30000] transition-colors">
            Start a project →
          </button>
          <button className="px-7 py-3.5 border border-white/20 text-white font-medium hover:bg-white/5 transition-colors">
            View capabilities
          </button>
        </div>
      </div>
      <div className="col-span-12 lg:col-span-5 flex items-center justify-center">
        <div className="relative aspect-square w-full max-w-md">
          <div className="absolute inset-0 border border-white/10" />
          <div className="absolute inset-4 border border-[#C40000]/40" />
          <div className="absolute -top-2 -left-2 size-4 border-2 border-[#C40000] bg-[#0f1419]" />
          <div className="absolute -top-2 -right-2 size-4 border-2 border-[#C40000] bg-[#0f1419]" />
          <div className="absolute -bottom-2 -left-2 size-4 border-2 border-[#C40000] bg-[#0f1419]" />
          <div className="absolute -bottom-2 -right-2 size-4 border-2 border-[#C40000] bg-[#0f1419]" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="absolute inset-12 bg-[#C40000]/15 blur-3xl rounded-full" />
            <img src={logo} alt="James Consulting" className="relative size-48 object-contain" />
          </div>
        </div>
      </div>
    </section>

    <section className="px-8 lg:px-16 pb-20 max-w-7xl mx-auto">
      <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-zinc-500 mb-8" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
        <span className="w-8 h-px bg-[#C40000]" />
        Capabilities
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
        {SERVICES.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={s.code} className="bg-[#0f1419] p-7 group hover:bg-[#161d24] transition-colors">
              <div className="flex items-center justify-between mb-6">
                <span className="text-[10px] text-[#ff5252] tracking-widest" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  0{i + 1} / 04
                </span>
                <Icon className="size-4 text-zinc-500 group-hover:text-[#ff5252] transition-colors" />
              </div>
              <h3 className="text-lg font-medium mb-2">{s.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{s.short}</p>
            </div>
          );
        })}
      </div>
    </section>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 03 — Modern Trust A (original — light, friendly, rounded)                   */
/* -------------------------------------------------------------------------- */

const ModernTrustA = () => (
  <div className="bg-white text-slate-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
    <nav className="border-b border-slate-100 px-8 h-16 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <img src={logo} alt="" className="h-9 w-9 object-contain" />
        <span className="font-semibold text-slate-900">James Consulting</span>
      </div>
      <div className="hidden md:flex items-center gap-8 text-sm text-slate-600">
        <span>Services</span>
        <span>Work</span>
        <span>About</span>
        <button className="px-4 py-2 bg-slate-900 text-white rounded-full text-sm">Get a quote</button>
      </div>
    </nav>
    <section className="px-8 py-20 grid grid-cols-12 gap-10 items-center max-w-6xl mx-auto">
      <div className="col-span-12 lg:col-span-7">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 text-[#C40000] rounded-full text-xs font-medium mb-5">
          <span className="size-1.5 rounded-full bg-[#C40000]" />
          BBB Accredited · Arlington, TX
        </div>
        <h1 className="text-4xl md:text-6xl font-semibold tracking-tight leading-[1.05] text-slate-900">
          Software built <span className="text-[#C40000]">with you</span>, not just for you.
        </h1>
        <p className="mt-6 text-lg text-slate-600 max-w-lg leading-relaxed">
          From concept to deployment, we collaborate at every milestone — delivering secure, well-documented software that grows with your business.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="px-6 py-3 bg-slate-900 text-white rounded-full font-medium hover:bg-slate-700 transition-colors">Start your project →</button>
          <button className="px-6 py-3 border border-slate-200 text-slate-700 rounded-full font-medium">See our work</button>
        </div>
      </div>
      <div className="col-span-12 lg:col-span-5 flex items-center justify-center">
        <div className="relative aspect-square w-full max-w-sm bg-gradient-to-br from-red-50 via-white to-slate-100 rounded-3xl border border-slate-100 flex items-center justify-center">
          <div className="absolute inset-0 bg-[#C40000]/5 blur-3xl rounded-full" />
          <img src={logo} alt="James Consulting" className="relative size-56 object-contain" />
        </div>
      </div>
    </section>
    <section className="px-8 pb-20 max-w-6xl mx-auto">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {SERVICES.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.code} className="p-6 rounded-2xl border border-slate-100 hover:border-slate-200 hover:shadow-lg transition-all">
              <div className="size-10 rounded-xl bg-red-50 flex items-center justify-center mb-4">
                <Icon className="size-5 text-[#C40000]" />
              </div>
              <h3 className="font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.short}</p>
            </div>
          );
        })}
      </div>
    </section>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 04 — Modern Trust B (warmer — softer cream/red, more credibility cues)      */
/* -------------------------------------------------------------------------- */

const ModernTrustB = () => (
  <div className="bg-[#fdfaf6] text-slate-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
    <nav className="px-8 h-20 flex items-center justify-between max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <img src={logo} alt="" className="h-10 w-10 object-contain" />
        <div className="flex flex-col leading-tight">
          <span className="font-bold text-slate-900 text-base">James Consulting</span>
          <span className="text-[11px] text-slate-500">Software · Strategy · Security</span>
        </div>
      </div>
      <div className="hidden md:flex items-center gap-8 text-sm text-slate-600 font-medium">
        <span>Services</span>
        <span>Process</span>
        <span>About</span>
        <span>Contact</span>
        <button className="px-5 py-2.5 bg-[#C40000] text-white rounded-md text-sm font-semibold shadow-md shadow-[#C40000]/20 hover:bg-[#a30000] transition-colors">
          Free consultation
        </button>
      </div>
    </nav>

    <section className="px-8 pt-12 pb-20 grid grid-cols-12 gap-12 items-center max-w-7xl mx-auto">
      <div className="col-span-12 lg:col-span-7">
        <div className="flex items-center gap-2 mb-6">
          <div className="flex">
            {[1,2,3,4,5].map((n) => <Star key={n} className="size-4 fill-amber-400 text-amber-400" />)}
          </div>
          <span className="text-sm text-slate-600 font-medium">Trusted by businesses since 2008</span>
        </div>
        <h1 className="text-5xl md:text-6xl font-bold tracking-tight leading-[1.05] text-slate-900">
          Your software partner —<br />
          <span className="text-[#C40000]">from idea to launch.</span>
        </h1>
        <p className="mt-6 text-lg text-slate-600 max-w-xl leading-relaxed">
          Custom software development, security audits, and strategic consulting for businesses ready to grow without the technical headaches.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="px-7 py-3.5 bg-[#C40000] text-white rounded-md font-semibold shadow-lg shadow-[#C40000]/20 hover:bg-[#a30000] transition-colors">
            Get a free consultation →
          </button>
          <button className="px-7 py-3.5 bg-white border border-slate-200 text-slate-900 rounded-md font-semibold hover:border-slate-300 transition-colors">
            See our work
          </button>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <span>BBB Accredited</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <span>OWASP-aligned security</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <span>Lifetime support</span>
          </div>
        </div>
      </div>
      <div className="col-span-12 lg:col-span-5 flex items-center justify-center">
        <div className="relative w-full max-w-md">
          <div className="absolute -top-6 -left-6 w-32 h-32 bg-[#C40000]/10 rounded-full blur-2xl" />
          <div className="absolute -bottom-6 -right-6 w-40 h-40 bg-amber-200/40 rounded-full blur-2xl" />
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/60 p-10 flex flex-col items-center">
            <img src={logo} alt="James Consulting" className="size-44 object-contain" />
            <div className="mt-6 pt-6 border-t border-slate-100 w-full text-center">
              <div className="text-3xl font-bold text-slate-900">15+ years</div>
              <div className="text-sm text-slate-500 mt-1">Building software that lasts</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="px-8 pb-20 max-w-7xl mx-auto">
      <div className="text-center mb-12">
        <div className="text-xs font-semibold tracking-[0.2em] uppercase text-[#C40000] mb-3">What we do</div>
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900">Built around your business goals</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {SERVICES.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.code} className="p-7 bg-white rounded-2xl border border-slate-200 hover:border-[#C40000]/40 hover:shadow-xl hover:shadow-[#C40000]/5 hover:-translate-y-1 transition-all">
              <div className="size-12 rounded-xl bg-gradient-to-br from-[#C40000] to-[#8b0000] flex items-center justify-center mb-5 shadow-md shadow-[#C40000]/20">
                <Icon className="size-6 text-white" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.short}</p>
              <div className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#C40000]">
                Learn more <ArrowUpRight className="size-3.5" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Shared content                                                              */
/* -------------------------------------------------------------------------- */

const SERVICES = [
  { code: "S_01", title: "Creative Concept", short: "Outside-the-box ideas tailored to your needs.", icon: Layout },
  { code: "S_02", title: "Interface Design", short: "Immersive UX engineered for repeat engagement.", icon: Code2 },
  { code: "S_03", title: "Security", short: "OWASP-aligned secure code in every project.", icon: Shield },
  { code: "S_04", title: "Business Solutions", short: "Innovative, cost-effective software at scale.", icon: TrendingUp },
];

const DIRECTIONS: Direction[] = [
  {
    id: "structural-a",
    label: "Structural A — Blueprint",
    tagline: "Original: pitch-black, dense grid, monospaced labels. Most engineering-firm.",
    render: () => <StructuralA />,
  },
  {
    id: "structural-b",
    label: "Structural B — Graphite",
    tagline: "Same DNA, slightly warmer navy-black. Bigger headlines, more breathing room, less terminal-y.",
    render: () => <StructuralB />,
  },
  {
    id: "modern-trust-a",
    label: "Modern Trust A — Soft",
    tagline: "Original: white, rounded, friendly SMB look. BBB pill, slate buttons.",
    render: () => <ModernTrustA />,
  },
  {
    id: "modern-trust-b",
    label: "Modern Trust B — Confident",
    tagline: "Cream background, bolder typography, prominent red CTAs, trust badges, stars, '15+ years' card.",
    render: () => <ModernTrustB />,
  },
];

export default Index;