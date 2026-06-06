"use client";

import { createContext, useCallback, useContext, useState, ReactNode } from "react";

type ToastKind = "pending" | "success" | "error";
type Toast = { id: number; kind: ToastKind; title: string; detail?: string };

const ToastCtx = createContext<{
  push: (t: Omit<Toast, "id">) => number;
  update: (id: number, t: Partial<Omit<Toast, "id">>) => void;
} | null>(null);

const ICONS: Record<ToastKind, string> = {
  pending: "◌",
  success: "✓",
  error: "✕",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { ...t, id }]);
      if (t.kind !== "pending") setTimeout(() => remove(id), 4500);
      return id;
    },
    [remove]
  );

  const update = useCallback(
    (id: number, patch: Partial<Omit<Toast, "id">>) => {
      setToasts((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      if (patch.kind && patch.kind !== "pending") setTimeout(() => remove(id), 4500);
    },
    [remove]
  );

  return (
    <ToastCtx.Provider value={{ push, update }}>
      {children}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <span className="ic">{ICONS[t.kind]}</span>
            <div className="body">
              <b>{t.title}</b>
              {t.detail && <span>{t.detail}</span>}
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
