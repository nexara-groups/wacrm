"use client";

import { useState } from "react";
import { IconAppearance } from "@/shared/ui/animated-icons";

type Material = "glass" | "frost" | "neu";
type Tone = "light" | "dark";

function readMaterial(): Material {
  if (typeof window === "undefined") return "glass";
  const value = localStorage.getItem("nx-material");
  return value === "frost" || value === "neu" ? value : "glass";
}

function readTone(): Tone {
  if (typeof window === "undefined") return "light";
  return localStorage.getItem("nx-tone") === "dark" ? "dark" : "light";
}

function applyTheme(material: Material, tone: Tone) {
  document.documentElement.setAttribute("data-material", material);
  document.documentElement.setAttribute("data-tone", tone);
  document.body.setAttribute("data-material", material);
  document.body.setAttribute("data-tone", tone);
  localStorage.setItem("nx-material", material);
  localStorage.setItem("nx-tone", tone);
}

export function AppearancePicker() {
  const [open, setOpen] = useState(false);
  const [material, setMaterial] = useState<Material>(readMaterial);
  const [tone, setTone] = useState<Tone>(readTone);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Appearance"
        className="nx-appear-btn inline-flex size-11 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--m-card)]"
        onClick={() => setOpen((value) => !value)}
      >
        <IconAppearance />
      </button>
      {open ? (
        <div className="nx-popover absolute right-0 z-50 mt-2 w-64 rounded-2xl p-3">
          <p className="mb-2 text-xs tracking-[0.16em] text-[var(--t-3)] uppercase">Mode</p>
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-full border border-[var(--hairline)] p-1">
            {(["light", "dark"] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={`rounded-full px-3 py-2 text-sm capitalize ${tone === item ? "bg-[var(--fill-subtle)]" : ""}`}
                onClick={() => {
                  setTone(item);
                  applyTheme(material, item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
          <p className="mb-2 text-xs tracking-[0.16em] text-[var(--t-3)] uppercase">Material</p>
          <div className="grid grid-cols-3 gap-1 rounded-full border border-[var(--hairline)] p-1">
            {(["glass", "frost", "neu"] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={`rounded-full px-2 py-2 text-sm capitalize ${material === item ? "bg-[var(--fill-subtle)]" : ""}`}
                onClick={() => {
                  setMaterial(item);
                  applyTheme(item, tone);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
