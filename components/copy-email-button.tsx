
"use client";

import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import Hint from "./hint";

const EMAIL = "support@circuitverse.org";
const COPIED_TOOLTIP_DURATION = 1500;

export default function CopyEmailButton() {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (!navigator.clipboard) {
      console.error("Clipboard API not available");
      return;
    }

    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        setCopied(false);
        timeoutRef.current = null;
      }, COPIED_TOOLTIP_DURATION);
    } catch (error) {
      console.error("Failed to copy email:", error);
    }
  };

  return (
    <div className="relative">
      <Hint label="Copy support email">
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy support email address"
          className="flex items-center gap-2 rounded-full p-2 text-zinc-400 transition-all duration-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <Image
            src="/gmail.svg"
            alt=""
            width={20}
            height={20}
            className="h-5 w-5"
          />
          <span className="text-sm font-medium">
            Copy Email
          </span>
        </button>
      </Hint>

      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-semibold text-white shadow-md dark:bg-zinc-100 dark:text-green-900"
        >
          Email Copied!
        </div>
      )}
    </div>
  );
}
