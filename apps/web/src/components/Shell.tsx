"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { useToken } from "@/lib/api";
import { AppNotice } from "./AppNotice";
import { Nav } from "./Nav";
import { CommandPalette } from "./CommandPalette";

/** App layout: rail on the left (1024px+), content on the right, straight on the page background (no frame around them). */
export function Shell({ children }: { children: ReactNode }) {
  const token = useToken();
  // Admin has its own sign-in and header: no learner rail or public site bar.
  if (usePathname()?.startsWith("/admin")) return <MotionConfig reducedMotion="user"><div id="main" tabIndex={-1} className="flex min-h-dvh flex-col outline-none">{children}</div></MotionConfig>;
  const signedOut = token === null;
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          signedOut
            ? "relative flex min-h-dvh flex-1 flex-col" // landing: top bar, full width
            : "relative flex min-h-dvh flex-1 flex-col lg:flex-row lg:items-start lg:gap-6 lg:p-6"
        }
      >
        <Nav />
        <div id="main" tabIndex={-1} className={signedOut ? "flex min-w-0 flex-1 flex-col outline-none" : "flex min-w-0 flex-1 flex-col self-stretch pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))] outline-none lg:pb-0"}>
          <AppNotice>{children}</AppNotice>
        </div>
      </div>
      <CommandPalette />
    </MotionConfig>
  );
}
