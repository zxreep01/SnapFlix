"use client";

import type { StreamProvider } from "@/config/streams";
import { cn } from "@/utils/helpers";
import { useEffect, useRef, useState } from "react";
import { IoCheckmark, IoChevronDown, IoChevronUp } from "react-icons/io5";

interface SourcePickerProps {
  providers: StreamProvider[];
  value: string;
  onChange: (id: string) => void;
  /**
   * `inline` — full list of pills, for the details sidebar.
   * `overlay` — compact trigger + menu, for the top-right of the player.
   */
  variant?: "inline" | "overlay";
  className?: string;
}

/**
 * Lets the viewer switch which embed provider is loaded in the iframe.
 * The choice is persisted by `useStreamSource`.
 */
const SourcePicker: React.FC<SourcePickerProps> = ({
  providers,
  value,
  onChange,
  variant = "inline",
  className,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const active = providers.find((provider) => provider.id === value) ?? providers[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (providers.length <= 1) return null;

  const select = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  if (variant === "overlay") {
    return (
      <div ref={containerRef} className={cn("relative z-40", className)}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Stream source: ${active?.label}. Change source`}
          className="sf-glass-strong flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white/90 transition-all hover:text-white active:scale-95"
        >
          <span className="text-white/50">Source</span>
          <span className="max-w-24 truncate">{active?.label}</span>
          {open ? <IoChevronUp size={13} /> : <IoChevronDown size={13} />}
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Stream sources"
            className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-xl border border-white/10 bg-[#0c0c0e]/95 p-1 shadow-2xl backdrop-blur-xl"
          >
            {providers.map((provider) => (
              <button
                key={provider.id}
                role="option"
                aria-selected={provider.id === value}
                type="button"
                onClick={() => select(provider.id)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                  provider.id === value ? "bg-white/10" : "hover:bg-white/5",
                )}
              >
                <span className="mt-0.5 w-3.5 shrink-0 text-primary">
                  {provider.id === value && <IoCheckmark size={13} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">
                      {provider.label}
                    </span>
                    {provider.ads && (
                      <span
                        title="May contain popup ads"
                        className="shrink-0 rounded-sm border border-amber-400/30 bg-amber-400/10 px-1 text-[9px] font-bold text-amber-300"
                      >
                        ADS
                      </span>
                    )}
                  </span>
                  {provider.hint && (
                    <span className="mt-0.5 block truncate text-[10px] text-gray-500">
                      {provider.hint}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-xs sm:text-sm font-bold text-gray-300">Source</h2>
        <span className="text-[10px] text-gray-500">
          {providers.length} player{providers.length > 1 ? "s" : ""}
        </span>
      </div>

      <div role="listbox" aria-label="Stream sources" className="flex flex-wrap gap-2">
        {providers.map((provider) => {
          const isActive = provider.id === value;

          return (
            <button
              key={provider.id}
              role="option"
              aria-selected={isActive}
              type="button"
              onClick={() => select(provider.id)}
              title={provider.hint}
              className={cn(
                "flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all active:scale-95",
                isActive
                  ? "border-primary bg-primary/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-white/25 hover:text-white",
              )}
            >
              {isActive && <IoCheckmark size={12} className="text-primary" />}
              <span className="truncate">{provider.label}</span>
              {provider.ads && (
                <span
                  title="May contain popup ads"
                  className="size-1.5 shrink-0 rounded-full bg-amber-400/80"
                />
              )}
            </button>
          );
        })}
      </div>

      {active?.hint && <p className="text-[10px] text-gray-500">{active.hint}</p>}
    </div>
  );
};

export default SourcePicker;
