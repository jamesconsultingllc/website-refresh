import { createRoot } from "react-dom/client";
import { z } from "zod";
import App from "./App.tsx";
import "./index.css";
import "./i18n";

// Zod 4 probes `Function("")` to decide whether to JIT-compile schemas. Under
// the site's CSP (public/_headers) that probe is an eval violation, and it
// would need 'unsafe-eval' once the policy is enforced. Jitless validation is
// plenty fast for one small contact form.
z.config({ jitless: true });

createRoot(document.getElementById("root")!).render(<App />);
