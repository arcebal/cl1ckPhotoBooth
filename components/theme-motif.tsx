"use client";

import { useEffect, useState } from "react";
import { resolveThemeForTime, EVENT_THEMES, type EventThemeId } from "@/lib/theme";
import { Snowflake } from "@/components/icons";

interface ThemeMotifProps {
  className?: string;
  sizeClassName?: string;
}

/**
 * Renders the active event theme's decorative background motif
 * (snowflake for Christmas, heart for Valentine's, sparkle for Birthday, etc.).
 */
export function ThemeMotif({
  className = "",
  sizeClassName = "text-[7rem] sm:text-[9rem]",
}: ThemeMotifProps) {
  const [themeId, setThemeId] = useState<EventThemeId>("christmas");

  useEffect(() => {
    const read = () => {
      const attr = document.documentElement.dataset.theme as EventThemeId | undefined;
      if (attr && EVENT_THEMES[attr]) setThemeId(attr);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  if (themeId === "christmas") {
    return <Snowflake className={className} />;
  }

  return (
    <span
      aria-hidden="true"
      className={`flex select-none items-center justify-center font-bold leading-none ${className}`}
    >
      <span className={sizeClassName}>{resolveThemeForTime(themeId).motif}</span>
    </span>
  );
}
