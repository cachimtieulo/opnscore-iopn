"use client";

import { useCallback } from "react";
import { useWriteContract, usePublicClient } from "wagmi";
import { useToast } from "@/components/Toast";

/**
 * Wraps a contract write with pending/success/error toasts and receipt waiting.
 * Keeps every action card consistent and "demo-ready".
 */
export function useTx() {
  const { writeContractAsync, isPending } = useWriteContract();
  const publicClient = usePublicClient();
  const { push, update } = useToast();

  const run = useCallback(
    async (label: string, config: any) => {
      const id = push({ kind: "pending", title: label, detail: "Confirm in wallet…" });
      try {
        const hash = await writeContractAsync(config);
        update(id, { detail: "Pending confirmation…" });
        if (publicClient) {
          await publicClient.waitForTransactionReceipt({ hash });
        }
        update(id, { kind: "success", title: label, detail: "Confirmed on-chain" });
        return true;
      } catch (e: any) {
        const msg =
          e?.shortMessage || e?.details || e?.message || "Transaction failed";
        update(id, { kind: "error", title: label, detail: msg.slice(0, 90) });
        return false;
      }
    },
    [writeContractAsync, publicClient, push, update]
  );

  return { run, isPending };
}
