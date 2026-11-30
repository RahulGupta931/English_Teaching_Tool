import { BrandWordmark } from "@/components/Brand";
import { LoaderCircle } from "lucide-react";

/** Full-page wait: shown while the sign-in is read and while a route's code loads. */
export function LoadingScreen() {
  return (
    <main role="status" aria-live="polite" className="page-enter flex min-h-[70dvh] flex-1 flex-col items-center justify-center gap-4">
      <BrandWordmark size={120} className="animate-[float-slow_3s_ease-in-out_infinite] motion-reduce:animate-none" />
      <LoaderCircle size={24} className="animate-spin text-accent-fg" aria-hidden />
      <p className="text-sm text-fg-2">Loading…</p>
    </main>
  );
}
