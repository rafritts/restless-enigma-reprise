import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-mono text-xs font-medium uppercase tracking-[0.1em] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090b] disabled:pointer-events-none disabled:opacity-40 active:translate-y-px cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-amber-400 text-[#110d05] hover:bg-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_-8px_rgba(245,166,35,0.55)] font-semibold",
        secondary:
          "bg-[#161920] text-[#ece8df] border border-white/12 hover:bg-[#1e222b] hover:border-white/20",
        ghost: "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100",
        outline:
          "border border-white/12 bg-transparent text-[#ece8df] hover:bg-white/[0.05] hover:border-white/25",
        danger:
          "bg-red-500/15 text-red-300 border border-red-500/35 hover:bg-red-500/25",
        success:
          "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25",
      },
      size: {
        default: "h-9 px-4",
        sm: "h-8 rounded-md px-2.5 text-[11px]",
        lg: "h-11 rounded-lg px-5 text-xs",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
