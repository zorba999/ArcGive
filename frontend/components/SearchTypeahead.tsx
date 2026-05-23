"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search } from "lucide-react";
import type { Campaign } from "@/lib/contract";
import { categoryLabel } from "@/lib/categories";
import { cleanText } from "@/lib/format";

/**
 * Fuzzy substring scorer. Higher = better match. Match on title weighted
 * heavily, then description, then category. Word-boundary matches score
 * higher than mid-word.
 */
function score(c: Campaign, q: string): number {
  if (!q) return 0;
  const ql = q.toLowerCase();
  const title = c.title.toLowerCase();
  const desc = c.description.toLowerCase();
  const cat = c.category.toLowerCase();

  let s = 0;
  if (title.startsWith(ql)) s += 100;
  else if (title.includes(ql)) s += 50;
  if (title.split(/\s+/).some((w) => w.startsWith(ql))) s += 30;
  if (desc.includes(ql)) s += 10;
  if (cat.includes(ql)) s += 20;
  return s;
}

export function SearchTypeahead({
  value,
  onChange,
  campaigns,
  placeholder = "Search titles, causes, beneficiaries…",
}: {
  value: string;
  onChange: (v: string) => void;
  campaigns: Campaign[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const q = value.trim();
    if (!q || q.length < 2) return [];
    return campaigns
      .map((c) => ({ c, s: score(c, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map((x) => x.c);
  }, [campaigns, value]);

  // Close when clicking outside
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Reset active index when results change
  useEffect(() => { setActive(0); }, [matches.length]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || matches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter") {
      const target = matches[active];
      if (target) {
        e.preventDefault();
        window.location.href = `/c/${target.id.toString()}`;
      }
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <Search
        size={16}
        className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"
      />
      <input
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="field pl-9"
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
      />

      {open && matches.length > 0 && (
        <div
          className="absolute left-0 right-0 mt-1 z-20 border border-[var(--rule)] bg-[var(--bg)] shadow-lg max-h-[420px] overflow-auto"
          role="listbox"
        >
          {matches.map((c, i) => (
            <Link
              key={c.id.toString()}
              href={`/c/${c.id.toString()}`}
              className="flex items-center gap-3 p-3 border-b border-[var(--rule-dim)] last:border-b-0 transition"
              style={{
                background: i === active ? "var(--bg-soft)" : "transparent",
              }}
              onMouseEnter={() => setActive(i)}
              onClick={() => setOpen(false)}
              role="option"
              aria-selected={i === active}
            >
              <div
                className="relative w-12 h-12 shrink-0 border border-[var(--rule-dim)] bg-[var(--bg-soft)] overflow-hidden"
              >
                {c.imageURI ? (
                  <Image
                    src={c.imageURI}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="halftone w-full h-full" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-serif text-sm leading-tight truncate">
                  {cleanText(c.title)}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-xs opacity-60">
                  <span>{categoryLabel(c.category)}</span>
                  <span>·</span>
                  <span className="numeric">#{c.id.toString()}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
