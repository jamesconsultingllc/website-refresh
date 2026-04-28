import { ArrowUpRight, Shield, Code2, Layout, TrendingUp } from "lucide-react";
import logo from "@/assets/jc-logo.png";

/**
 * Design Direction Comparison Page
 * Each <section> is a self-contained, scoped design — colors and fonts live inline
 * so the directions don't fight each other. Pick the one you want and we'll build
 * out the full site in that direction.
 */
const Index = () => {
  return (
    <div className="min-h-dvh bg-zinc-100 text-zinc-900" style={{ fontFamily: "'Inter Tight', system-ui, sans-serif" }}>
      {/* Sticky comparison nav */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logo} alt="James Consulting" className="h-7 w-7 object-contain" />
            <span className="text-sm font-semibold tracking-tight">Design Direction Comparison</span>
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
        <p className="text-xs uppercase tracking-[0.25em] text-zinc-500 mb-3">Step 1 of 2</p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight max-w-2xl">
          Five directions for the new James Consulting site. Scroll, compare, and tell me which one to build.
        </h1>
      </div>

      {DIRECTIONS.map((d, i) => (
        <DirectionFrame key={d.id} index={i} direction={d}>
          {d.render()}
        </DirectionFrame>
      ))}

      <footer className="max-w-7xl mx-auto px-6 py-16 text-sm text-zinc-500">
        Reply with the option name (e.g. "go with Mission Control") and I'll build out the full site.
      </footer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Frame + meta                                                                */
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
/* 01 — Structural Precision                                                   */
/* -------------------------------------------------------------------------- */

const StructuralPrecision = () => (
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
          <div key={s.code} className={`p-6 ${i < 3 ? "lg:border-r border-[#1a1a1a]" : ""} ${i < 2 ? "border-b lg:border-b-0 border-[#1a1a1a]" : ""} ${i === 0 ? "border-r border-[#1a1a1a]" : ""} ${i === 2 ? "border-r lg:border-r border-[#1a1a1a]" : ""}`}>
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
/* 02 — Prism Editorial                                                        */
/* -------------------------------------------------------------------------- */

const PrismEditorial = () => (
  <div className="bg-[#080808] text-zinc-100 relative overflow-hidden" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
    <div className="absolute top-[-20%] left-[-10%] size-[500px] bg-[#E63946]/10 rounded-full blur-[120px] pointer-events-none" />
    <div className="absolute bottom-[-20%] right-[-10%] size-[400px] bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
    <nav className="relative z-10 flex items-center justify-between px-8 py-6 border-b border-white/5">
      <div className="flex items-center gap-3">
        <img src={logo} alt="" className="h-9 w-9 object-contain" />
        <span className="text-lg tracking-widest uppercase" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
          James <span className="text-[#E63946] font-light">/</span> Advisory
        </span>
      </div>
      <div className="hidden md:flex items-center gap-8 text-[11px] tracking-[0.25em] uppercase font-light text-zinc-400">
        <span>Studio</span>
        <span>Intelligence</span>
        <span>Security</span>
        <span className="text-[#E63946]">Contact</span>
      </div>
    </nav>
    <main className="relative z-10 px-8 py-16">
      <div className="grid grid-cols-12 gap-8 items-start">
        <div className="col-span-12 lg:col-span-8">
          <h1 className="text-5xl md:text-7xl leading-[0.95] tracking-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Distilling <span className="italic font-light opacity-80">chaos</span> into a single <span className="text-[#E63946]">vision.</span>
          </h1>
          <p className="mt-8 text-lg text-zinc-400 font-light max-w-md leading-relaxed">
            A creative consultancy bridging high-stakes engineering and evocative design.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <button className="px-8 py-4 bg-[#E63946] text-white text-xs tracking-widest uppercase">Start a Project</button>
            <button className="px-8 py-4 border border-white/15 text-white text-xs tracking-widest uppercase">View Portfolio</button>
          </div>
        </div>
        <div className="hidden lg:flex col-span-4 items-center justify-center relative">
          <div className="absolute inset-4 bg-gradient-to-br from-[#E63946]/30 to-transparent blur-3xl" />
          <img src={logo} alt="James Consulting" className="relative size-48 object-contain drop-shadow-[0_0_40px_rgba(230,57,70,0.4)]" />
        </div>
      </div>
      <div className="mt-20">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-px bg-[#E63946]" />
          <span className="text-[10px] tracking-[0.3em] uppercase text-zinc-500">Capabilities</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 border border-white/10">
          {SERVICES.map((s, i) => (
            <div key={s.code} className="bg-[#080808] p-6">
              <span className="text-[#E63946] text-xl italic" style={{ fontFamily: "'Cormorant Garamond', serif" }}>0{i + 1}</span>
              <h3 className="mt-5 text-lg tracking-wide" style={{ fontFamily: "'Cormorant Garamond', serif" }}>{s.title}</h3>
              <p className="mt-2 text-xs text-zinc-500 font-light leading-relaxed">{s.short}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 03 — Mission Control                                                        */
/* -------------------------------------------------------------------------- */

const MissionControl = () => (
  <div
    className="bg-[#050505] text-zinc-400 relative"
    style={{
      fontFamily: "'JetBrains Mono', monospace",
      backgroundImage:
        "linear-gradient(to right, rgba(255,62,62,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,62,62,0.04) 1px, transparent 1px)",
      backgroundSize: "40px 40px",
    }}
  >
    <nav className="border-b border-[#27272a] bg-black/60 backdrop-blur-md h-14 flex items-center justify-between px-6">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <img src={logo} alt="" className="h-7 w-7 object-contain" />
          <span className="text-white font-bold tracking-tight text-sm">JC_CONSULTING_V3.0</span>
        </div>
        <div className="hidden md:flex items-center gap-4 text-[10px] tracking-widest text-zinc-500">
          <div className="flex items-center gap-1.5">
            <div className="size-1.5 rounded-full bg-emerald-500" />
            SYSTEM_ACTIVE
          </div>
          <span>SECURE_SHELL_AES256</span>
        </div>
      </div>
      <a className="px-3 py-1 border border-[#ff3e3e] text-[#ff3e3e] text-[10px] tracking-widest">INITIALIZE_PROJECT</a>
    </nav>
    <main className="px-6 py-12">
      <section className="grid grid-cols-12 gap-8 items-start mb-12">
        <div className="col-span-12 lg:col-span-8">
          <div className="inline-block px-2 py-1 bg-[#450a0a] text-[#ff3e3e] text-[9px] font-bold tracking-[0.2em] mb-5">
            ENGINEERING_EXCELLENCE_UNIT
          </div>
          <h1 className="text-4xl lg:text-6xl font-bold text-white leading-[0.9] tracking-tighter mb-6">
            ARCHITECTURE<br />FOR <span className="text-[#ff3e3e]">HIGH-STAKES</span><br />SYSTEMS.
          </h1>
          <p className="max-w-lg text-sm text-zinc-500 leading-relaxed mb-6">
            James Consulting designs, audits, and deploys mission-critical software with OWASP-hardened security.
          </p>
          <div className="flex flex-wrap gap-3">
            <button className="px-6 py-3 bg-[#ff3e3e] text-white font-bold text-[11px] tracking-widest shadow-[0_0_20px_rgba(255,62,62,0.25)]">REQUEST_AUDIT</button>
            <button className="px-6 py-3 border border-zinc-700 text-zinc-300 font-bold text-[11px] tracking-widest">VIEW_INFRASTRUCTURE</button>
          </div>
        </div>
        <div className="col-span-12 lg:col-span-4 border border-[#27272a] bg-[#0d0d0d] p-5">
          <div className="flex justify-between items-center mb-4">
            <span className="text-[10px] text-zinc-500">NODE_LATENCY</span>
            <span className="text-[10px] text-[#ff3e3e]">LIVE_FEED</span>
          </div>
          <div className="flex items-center justify-center mb-4 relative">
            <div className="absolute inset-0 bg-[#ff3e3e]/10 blur-2xl" />
            <img src={logo} alt="James Consulting" className="relative size-24 object-contain" />
          </div>
          <div className="h-20 bg-zinc-900/50 border border-zinc-800 flex items-end px-2 gap-1">
            {[30, 50, 80, 45, 60, 95, 40, 55].map((h, i) => (
              <div key={i} className="w-full bg-[#ff3e3e]/30" style={{ height: `${h}%` }} />
            ))}
          </div>
          <div className="text-[10px] mt-3 flex justify-between border-b border-zinc-800 pb-1">
            <span className="text-zinc-500">UPTIME:</span>
            <span className="text-white">99.998%</span>
          </div>
        </div>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#27272a] border border-[#27272a]">
        {SERVICES.map((s, i) => (
          <div key={s.code} className="bg-[#050505] p-6">
            <div className="text-[#ff3e3e] text-[10px] mb-5">[0{i + 1}_{s.short.split(" ")[0].toUpperCase()}]</div>
            <h3 className="text-white text-base font-bold mb-2">{s.title.toUpperCase()}</h3>
            <p className="text-zinc-500 text-xs">{s.short}</p>
          </div>
        ))}
      </div>
    </main>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 04 — Modern Trust (light, professional, BBB-friendly)                       */
/* -------------------------------------------------------------------------- */

const ModernTrust = () => (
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
/* 05 — Bold Brutalist (red + black, confident, distinctive)                   */
/* -------------------------------------------------------------------------- */

const BoldBrutalist = () => (
  <div className="bg-[#fff8f0] text-black" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
    <nav className="border-b-2 border-black px-6 h-16 flex items-center justify-between bg-[#fff8f0]">
      <div className="flex items-center gap-3">
        <div className="border-2 border-black p-1 bg-white">
          <img src={logo} alt="" className="h-7 w-7 object-contain" />
        </div>
        <span className="font-bold text-lg tracking-tight">JAMES CONSULTING®</span>
      </div>
      <div className="hidden md:flex items-center gap-1 text-sm font-bold">
        <span className="px-3 py-1.5 hover:bg-black hover:text-white">Work</span>
        <span className="px-3 py-1.5 hover:bg-black hover:text-white">Services</span>
        <span className="px-3 py-1.5 hover:bg-black hover:text-white">About</span>
        <button className="px-4 py-2 bg-[#C40000] text-white border-2 border-black ml-2 shadow-[4px_4px_0_0_#000]">
          GET STARTED →
        </button>
      </div>
    </nav>
    <section className="px-6 py-16 grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <div className="inline-block px-3 py-1 bg-black text-white text-xs font-bold tracking-widest mb-6">
          ★ EST. SOFTWARE STUDIO
        </div>
        <h1 className="text-6xl md:text-8xl font-bold leading-[0.9] tracking-tighter">
          WE BUILD<br />
          <span style={{ fontFamily: "'Instrument Serif', serif" }} className="italic font-normal">software that</span><br />
          <span className="bg-[#C40000] text-white px-3">ACTUALLY SHIPS.</span>
        </h1>
        <p className="mt-8 max-w-md text-lg leading-snug">
          Inception → implementation. Secure code, full docs, lifetime support. No hand-waving.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="px-6 py-4 bg-black text-white font-bold border-2 border-black shadow-[6px_6px_0_0_#C40000]">
            START A PROJECT →
          </button>
          <button className="px-6 py-4 bg-white text-black font-bold border-2 border-black shadow-[6px_6px_0_0_#000]">
            SEE THE WORK
          </button>
        </div>
      </div>
      <div className="col-span-12 lg:col-span-4 flex items-center justify-center">
        <div className="relative bg-[#C40000] border-2 border-black p-8 shadow-[8px_8px_0_0_#000] rotate-2 hover:rotate-0 transition-transform">
          <img src={logo} alt="James Consulting" className="size-44 object-contain" />
          <div className="absolute -bottom-3 -right-3 bg-black text-white text-[10px] font-bold px-2 py-1 -rotate-3">
            SINCE DAY 1
          </div>
        </div>
      </div>
    </section>
    <section className="px-6 pb-16 grid grid-cols-2 lg:grid-cols-4 gap-4">
      {SERVICES.map((s, i) => {
        const Icon = s.icon;
        const colors = ["bg-white", "bg-black text-white", "bg-[#C40000] text-white", "bg-white"];
        return (
          <div key={s.code} className={`p-5 border-2 border-black ${colors[i]} shadow-[4px_4px_0_0_#000]`}>
            <div className="flex items-start justify-between mb-6">
              <span className="text-3xl font-bold">0{i + 1}</span>
              <Icon className="size-6" />
            </div>
            <h3 className="font-bold text-lg leading-tight">{s.title.toUpperCase()}</h3>
            <p className="mt-2 text-xs leading-snug opacity-80">{s.short}</p>
          </div>
        );
      })}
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
    id: "structural",
    label: "Structural Precision",
    tagline: "Dark, technical, blueprint-grid — feels like an engineering firm.",
    render: () => <StructuralPrecision />,
  },
  {
    id: "prism",
    label: "Prism Editorial",
    tagline: "Dark with serif headlines and soft glow — premium creative consultancy.",
    render: () => <PrismEditorial />,
  },
  {
    id: "mission",
    label: "Mission Control",
    tagline: "Terminal aesthetic with monospaced type — heavy on security cred.",
    render: () => <MissionControl />,
  },
  {
    id: "modern-trust",
    label: "Modern Trust",
    tagline: "Light, friendly, professional — broad appeal for SMB clients.",
    render: () => <ModernTrust />,
  },
  {
    id: "brutalist",
    label: "Bold Brutalist",
    tagline: "Cream + red + black with hard shadows — confident and memorable.",
    render: () => <BoldBrutalist />,
  },
];

export default Index;