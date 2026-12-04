import { SITE } from "@/config/site";

/** The Billboard mark: a board (lime, two text lines cut out) on two posts (rose). Drawn on a 64 grid. */
export const BOARD = "M8 8h48a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4zM13 17v5h38v-5zM13 27v5h24v-5z";
export const POSTS = "M17 42h7v16h-7zM40 42h7v16h-7z";

export function LogoMark({ size = 32, glow = false }: { size?: number; glow?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" style={glow ? { filter: "drop-shadow(0 0 10px rgba(163,230,53,0.45))" } : undefined}>
      <path d={BOARD} fill="#A3E635" fillRule="evenodd" />
      <path d={POSTS} fill="#FB7185" />
    </svg>
  );
}

/** The brand name as a logo, in lime. */
export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-semibold tracking-tight text-gold ${className}`}>{SITE.brand.name}</span>;
}
