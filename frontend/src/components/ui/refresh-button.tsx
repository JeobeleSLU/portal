import { RefreshCw } from "lucide-react";
import { Button, type ButtonProps } from "./button";

export interface RefreshButtonProps
  extends Omit<ButtonProps, "children" | "leftIcon" | "rightIcon" | "loading"> {
  onRefresh: () => void;
  loading?: boolean;
  label?: string;
}

/**
 * Re-fetch trigger for the module pages (`reload` from `useApi`).
 */
export function RefreshButton({
  onRefresh,
  loading = false,
  label = "Refresh",
  variant = "secondary",
  size = "sm",
  ...props
}: RefreshButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      loading={loading}
      onClick={onRefresh}
      leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
      {...props}
    >
      {label}
    </Button>
  );
}
