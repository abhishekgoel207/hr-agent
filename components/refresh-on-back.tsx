"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Reads the page's data again when someone returns with the browser's Back or
 * Forward button. Without this, they would see a copy from their last visit.
 */
export function RefreshOnBack() {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => router.refresh();
    // After a visit to another website, browsers can bring back the old page as it was.
    const refreshOldPage = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };

    window.addEventListener("popstate", refresh);
    window.addEventListener("pageshow", refreshOldPage);
    return () => {
      window.removeEventListener("popstate", refresh);
      window.removeEventListener("pageshow", refreshOldPage);
    };
  }, [router]);

  return null;
}
