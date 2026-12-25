"use client";

import { useId, useState } from "react";
import { decimalToDuration, durationToDecimal } from "@/lib/duration";

const inputClass = "mt-2 w-full min-w-0 rounded-xl border border-zinc-700 bg-black px-3 py-3 text-white outline-none focus:border-cyan-400";

export default function MonthlyLogHoursInput({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [mode, setMode] = useState("decimal");
  const [parts, setParts] = useState(["", "", ""]);
  const invalid = mode === "duration" && durationToDecimal(parts) === "";

  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-bold text-zinc-400">{label}</legend>
      <label htmlFor={`${id}-format`} className="sr-only">{label} format</label>
      <select id={`${id}-format`} value={mode} className={inputClass}
        onChange={(event) => {
          if (event.target.value === "duration") setParts(decimalToDuration(value));
          setMode(event.target.value);
        }}>
        <option value="decimal">Decimal hours</option>
        <option value="duration">Hours, Minutes, Seconds</option>
      </select>
      {mode === "decimal" ? (
        <input aria-label={`${label} in decimal hours`} required type="number" min="0" step="any"
          value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {["Hours", "Minutes", "Seconds"].map((unit, index) => (
              <label key={unit} className="mt-2 min-w-0 text-xs font-bold text-zinc-400">
                {unit}
                <input aria-label={`${label} ${unit.toLowerCase()}`} type="number" min="0"
                  max={index === 0 ? undefined : 59} step="1" value={parts[index]}
                  className={inputClass} onChange={(event) => {
                    const next = parts.map((part, i) => i === index ? event.target.value : part);
                    setParts(next);
                    onChange(durationToDecimal(next));
                  }} />
              </label>
            ))}
          </div>
          <p aria-live="polite" className="mt-2 text-xs text-zinc-400">
            {invalid ? "Use whole, nonnegative hours and 0–59 minutes and seconds." : `Decimal hours: ${value || "0"}`}
          </p>
        </>
      )}
    </fieldset>
  );
}
