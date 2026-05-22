"use client";

import { ConnectButton as RKConnectButton } from "@rainbow-me/rainbowkit";
import { shortAddress } from "@/lib/format";
import { Jazzicon } from "./Jazzicon";

export function ConnectButton() {
  return (
    <RKConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        openConnectModal,
        mounted,
      }) => {
        const ready = mounted;
        const connected = ready && account && chain;

        return (
          <div
            {...(!ready && {
              "aria-hidden": true,
              style: { opacity: 0, pointerEvents: "none", userSelect: "none" },
            })}
          >
            {!connected ? (
              <button onClick={openConnectModal} className="btn-primary">
                Connect
              </button>
            ) : chain.unsupported ? (
              <button onClick={openChainModal} className="btn-ghost">
                Wrong network
              </button>
            ) : (
              <button
                onClick={openAccountModal}
                className="btn-ghost"
                style={{ paddingLeft: "0.5rem" }}
              >
                <Jazzicon address={account.address} size={20} />
                <span className="numeric">{shortAddress(account.address)}</span>
              </button>
            )}
          </div>
        );
      }}
    </RKConnectButton.Custom>
  );
}
