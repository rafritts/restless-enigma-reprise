import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      "flex h-10 w-full rounded-lg border border-white/10 bg-[#060709] px-3 py-2 font-mono text-sm text-[#ece8df] shadow-[inset_0_2px_6px_rgba(0,0,0,0.7)] placeholder:text-zinc-600 transition-colors focus-visible:outline-none focus-visible:border-amber-400/50 focus-visible:ring-1 focus-visible:ring-amber-400/25 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";
