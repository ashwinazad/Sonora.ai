import type { LucideIcon } from "lucide-react";
import { EmptyState } from "../components/ui/EmptyState";

interface StudioPlaceholderPageProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  phaseBadge: string;
  description: string;
}

export function StudioPlaceholderPage({
  title,
  subtitle,
  icon,
  phaseBadge,
  description,
}: StudioPlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          {title}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>
      </div>

      <EmptyState
        icon={icon}
        badge={phaseBadge}
        title={`${title} Ready for Integration`}
        description={description}
      />
    </div>
  );
}
