"use client";

import { useEffect, useRef } from "react";
import jazzicon from "@metamask/jazzicon";

function seedFromAddress(addr: string): number {
  return parseInt(addr.slice(2, 10), 16);
}

export function Jazzicon({
  address,
  size = 24,
}: {
  address?: string;
  size?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current || !address) return;
    ref.current.innerHTML = "";
    const el = jazzicon(size, seedFromAddress(address));
    ref.current.appendChild(el);
  }, [address, size]);

  return (
    <span
      ref={ref}
      style={{
        width: size,
        height: size,
        display: "inline-block",
        borderRadius: "50%",
        overflow: "hidden",
        flexShrink: 0,
      }}
      aria-hidden
    />
  );
}
