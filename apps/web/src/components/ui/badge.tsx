import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em]",
  {
    variants: {
      variant: {
        default: "border-amber-400/30 bg-amber-400/10 text-amber-300",
        muted: "border-white/10 bg-white/[0.04] text-zinc-400",
        success: "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
        danger: "border-red-400/30 bg-red-500/10 text-red-300",
        live: "border-amber-400/40 bg-amber-400/15 text-amber-200",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
