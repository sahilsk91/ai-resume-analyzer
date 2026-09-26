"use client";

import { useSearchParams } from "next/navigation";
import { ShareGate } from "./share-view";

/**
 * Decides whether to render the shared-report view (read-only) or the normal
 * landing+analyzer shell, based on the `?share=TOKEN` query param.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const shareToken = searchParams.get("share");

  if (shareToken) {
    // Render only the share view (which includes its own header/footer).
    return <ShareGate />;
  }
  return <>{children}</>;
}
