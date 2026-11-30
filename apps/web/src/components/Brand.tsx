import Image from "next/image";

// Not the ui kit's cn(): that module is client-only, and these also render in server pages (404).
const cn = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");

/** The Rakkoon raccoon in a rounded tile: the logo mark used in every header, the footer and support. */
export function BrandMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <Image src="/brand/mark.png" alt="" width={size} height={size} priority
      className={cn("shrink-0 rounded-xl bg-[#FDF6EA] object-cover shadow-card ring-1 ring-black/5", className)}
      style={{ width: size, height: size }} />
  );
}

// Each pose's file and pixel size (transparent backgrounds).
const POSES = {
  wave: { src: "/brand/mascot.webp", w: 640, h: 593 }, // standing, waving
  sit: { src: "/brand/mascot-sit.webp", w: 560, h: 560 }, // sitting, waving
  run: { src: "/brand/mascot-run.webp", w: 560, h: 511 }, // running to the left
  point: { src: "/brand/mascot-point.webp", w: 560, h: 625 }, // pointing to the right
};

/** The Rakkoon mascot, purely decorative: pick a pose, size and place it with `className`. */
export function Mascot({ pose = "wave", className, priority }: { pose?: keyof typeof POSES; className?: string; priority?: boolean }) {
  const p = POSES[pose];
  return <Image src={p.src} alt="" aria-hidden width={p.w} height={p.h} priority={priority}
    className={cn("pointer-events-none h-auto select-none", className)} />;
}

/** Raccoon with the "Rakkoon" name under it, for big moments (loading, empty screens). */
export function BrandWordmark({ size = 120, className }: { size?: number; className?: string }) {
  return <Image src="/brand/wordmark.png" alt="Rakkoon" width={size} height={size} priority className={className} style={{ width: size, height: size }} />;
}
