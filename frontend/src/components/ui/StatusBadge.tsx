interface StatusBadgeProps {
  label: string;
  variant?: "neutral" | "primary" | "secondary" | "success" | "error";
}

const VARIANT_CLASSES: Record<NonNullable<StatusBadgeProps["variant"]>, string> = {
  neutral: "border-border-subtle bg-bg-secondary text-text-secondary",
  primary: "border-accent-primary/40 bg-accent-primary/15 text-accent-primary",
  secondary:
    "border-accent-secondary/40 bg-accent-secondary/15 text-accent-secondary",
  success: "border-status-success/40 bg-status-success/15 text-status-success",
  error: "border-status-error/40 bg-status-error/15 text-status-error",
};

export function StatusBadge({ label, variant = "neutral" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}
