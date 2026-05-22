import Link from "next/link";
import { Logo } from "./Logo";
import { CONTRACT_ADDRESS } from "@/lib/contract";
import { shortAddress } from "@/lib/format";
import { ARC_FAUCET_URL, ARC_DOCS_URL } from "@/lib/arc";

export function Footer() {
  return (
    <footer className="border-t border-[var(--rule)] mt-24">
      <div className="container-edit py-10 grid md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <Logo size={22} />
            <span className="font-serif text-lg">ArcGive</span>
          </div>
          <p className="mt-3 text-sm opacity-75 max-w-prose">
            An onchain donation marketplace on ARC, Circle's stablecoin-native
            L1. Every transaction is denominated in USDC and verifiable on the
            public ledger.
          </p>
        </div>

        <div className="text-sm">
          <div className="label-eyebrow mb-3">Network</div>
          <ul className="space-y-1.5">
            <li>
              <a
                href={`https://testnet.arcscan.app/address/${CONTRACT_ADDRESS}`}
                target="_blank" rel="noreferrer"
                className="numeric hover:text-[var(--slug)]"
              >
                {shortAddress(CONTRACT_ADDRESS)}
              </a>
            </li>
            <li><a href={ARC_FAUCET_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--slug)]">Faucet</a></li>
            <li><a href={ARC_DOCS_URL}    target="_blank" rel="noreferrer" className="hover:text-[var(--slug)]">ARC Docs</a></li>
            <li><a href="https://testnet.arcscan.app" target="_blank" rel="noreferrer" className="hover:text-[var(--slug)]">Explorer</a></li>
          </ul>
        </div>

        <div className="text-sm">
          <div className="label-eyebrow mb-3">Site</div>
          <ul className="space-y-1.5">
            <li><Link href="/"     className="hover:text-[var(--slug)]">Browse</Link></li>
            <li><Link href="/new"  className="hover:text-[var(--slug)]">Publish</Link></li>
            <li><Link href="/me"   className="hover:text-[var(--slug)]">Dashboard</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--rule-dim)]">
        <div className="container-edit py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-xs opacity-60">
          <span>© {new Date().getFullYear()} ArcGive. MIT.</span>
          <span className="numeric">
            Donations, transparent by default · Onchain since {new Date().getFullYear()}
          </span>
        </div>
      </div>
    </footer>
  );
}
