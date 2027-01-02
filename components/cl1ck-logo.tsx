interface Cl1ckLogoProps {
  className?: string;
  /** Force dark wordmark when rendered on an always-ivory modal surface. */
  onLight?: boolean;
}

/**
 * Adaptive vector logo matching the original cl1ck shutter mark.
 * Inherits active theme colors automatically via CSS variables.
 */
export function Cl1ckLogo({ className = "h-10", onLight = false }: Cl1ckLogoProps) {
  const wordColor = onLight ? "var(--t-dark)" : "var(--t-text)";
  const badgeColor = onLight ? "var(--t-dark)" : "var(--t-secondary)";
  const ringColor = "#f8f3e9";
  const accentColor = "var(--t-gold)";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto shrink-0"
        aria-hidden="true"
      >
        {/* Rounded camera badge */}
        <rect x="4" y="10" width="48" height="48" rx="13" fill={badgeColor} />
        {/* Aperture shutter ring */}
        <circle cx="28" cy="34" r="18" stroke={ringColor} strokeWidth="2.4" />
        {/* Shutter blades */}
        <path
          d="M28 16L36 28M44 26L33 32M45 41L32 39M33 51L26 40M15 47L23 36M11 31L25 29M18 19L30 26"
          stroke={ringColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Inner aperture circle */}
        <circle cx="28" cy="34" r="9.5" fill={badgeColor} stroke={ringColor} strokeWidth="1.6" />
        {/* Gold "1" centered inside shutter */}
        <text
          x="28"
          y="39.5"
          textAnchor="middle"
          fill={accentColor}
          fontFamily="var(--font-fraunces), Georgia, serif"
          fontSize="16"
          fontWeight="700"
        >
          1
        </text>
        {/* Gold corner sparkles */}
        <path
          d="M46 13l1.6 4.4L52 19l-4.4 1.6L46 25l-1.6-4.4L40 19l4.4-1.6L46 13Z"
          fill={accentColor}
        />
        <path
          d="M56 3l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1L56 3Z"
          fill={accentColor}
        />
      </svg>
      <span
        className="font-display text-[1.85rem] font-bold leading-none tracking-[-0.04em]"
        style={{ color: wordColor }}
      >
        cl<span style={{ color: accentColor }}>1</span>ck
      </span>
    </span>
  );
}
