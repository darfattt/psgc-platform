"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";

export function Toast() {
  const msg = useStore((s) => s.toastMsg);
  const clear = useStore((s) => s.clearToast);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(clear, 2200);
    return () => clearTimeout(h);
  }, [msg, clear]);
  if (!msg) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-canvas text-sm font-medium px-5 py-2.5 rounded-pill">
      {msg}
    </div>
  );
}
