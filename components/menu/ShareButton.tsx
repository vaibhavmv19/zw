"use client";

import { useState } from "react";
import { ShareIcon } from "@/components/ui";

export function ShareButton() {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Spice Route Kitchen", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* user dismissed the share sheet */
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Share this menu"
      className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink shadow-md backdrop-blur transition active:scale-95"
    >
      {copied ? (
        <span className="text-[10px] font-extrabold text-good">✓</span>
      ) : (
        <ShareIcon className="h-4 w-4" />
      )}
    </button>
  );
}
