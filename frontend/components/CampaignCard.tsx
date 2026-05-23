import Image from "next/image";
import Link from "next/link";
import {
  type Campaign,
  modeShort,
  composeId,
  decimalsFor,
  currencyLabel,
  currencySymbol,
} from "@/lib/contract";
import { categoryLabel } from "@/lib/categories";
import { cleanText, formatAmountCompact, timeUntil } from "@/lib/format";
import { ProgressBar } from "./ProgressBar";
import { StatusBadge } from "./StatusBadge";

export function CampaignCard({ c }: { c: Campaign }) {
  const dec = decimalsFor(c.source);
  const sym = currencySymbol(c.source);
  return (
    <Link
      href={`/c/${composeId(c.source, c.id)}`}
      className="group block border border-[var(--rule)] hover:border-[var(--slug)] transition-colors"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[var(--bg-soft)]">
        {c.imageURI ? (
          <Image
            src={c.imageURI}
            alt={c.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
            unoptimized
          />
        ) : (
          <div className="halftone w-full h-full" />
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <StatusBadge campaign={c} />
        </div>
        <div className="absolute right-3 top-3 flex gap-2">
          <span className="pill bg-[var(--bg)]/85 backdrop-blur">
            {currencyLabel(c.source)}
          </span>
          <span className="pill bg-[var(--bg)]/85 backdrop-blur">
            {modeShort(c.mode)}
          </span>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between">
          <span className="label-eyebrow">{categoryLabel(c.category)}</span>
          <span className="label-eyebrow opacity-70">
            ends {timeUntil(c.deadline)}
          </span>
        </div>

        <h3 className="mt-2 font-serif text-xl leading-tight text-balance">
          {cleanText(c.title)}
        </h3>

        <p className="mt-2 text-sm opacity-75 line-clamp-2">
          {cleanText(c.description)}
        </p>

        <div className="mt-4">
          <ProgressBar raised={c.raised} goal={c.goal} segments={24} />
        </div>

        <div className="mt-3 flex items-baseline justify-between text-sm">
          <span className="numeric">
            <span className="font-serif text-base">{sym}{formatAmountCompact(c.raised, dec)}</span>
            <span className="opacity-50"> / {sym}{formatAmountCompact(c.goal, dec)}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
