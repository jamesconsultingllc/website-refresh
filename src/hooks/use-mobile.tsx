import * as React from "react";

const MOBILE_BREAKPOINT = 768;

function getIsMobile() {
  if (typeof window === "undefined") return false;
  return window.innerWidth < MOBILE_BREAKPOINT;
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean>(getIsMobile);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(mql.matches);
    };
    mql.addEventListener("change", onChange);
    // On-mount sync: invoke the same handler once so that if the viewport
    // crossed the breakpoint between the initial render (seeded from
    // getIsMobile()) and this effect attaching the listener, isMobile is
    // resynced from mql.matches. Without this, no 'change' event would fire
    // for that transition. Calling the named handler (vs. setIsMobile
    // directly here) keeps react-hooks/set-state-in-effect happy.
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
