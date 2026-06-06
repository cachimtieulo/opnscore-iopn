"use client";

import { useAccount, useConnect, useDisconnect, useChainId } from "wagmi";

export function ConnectBar() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();

  if (isConnected && address) {
    return (
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <span className="pill">chain {chainId}</span>
        <span className="pill ok">
          <span className="dot" /> {address.slice(0, 6)}…{address.slice(-4)}
        </span>
        <button className="secondary" onClick={() => disconnect()}>
          Disconnect
        </button>
      </div>
    );
  }

  const injected = connectors[0];
  return (
    <button
      className="connect"
      disabled={isPending || !injected}
      onClick={() => injected && connect({ connector: injected })}
    >
      {isPending ? "Connecting…" : "Connect Wallet"}
    </button>
  );
}
