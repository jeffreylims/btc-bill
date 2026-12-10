import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  // Whitespace-nowrap: Badges should never wrap.
  // hover-elevate: adds subtle dark overlay on hover for interactive feedback
  "whitespace-nowrap inline-flex items-center rounded-full border-0 px-3 py-1 text-[11px] font-medium hover-elevate",
  {
    variants: {
      variant: {
        default:
          // Primary badge with subtle shadow for elevation
          "bg-primary text-primary-foreground",
        secondary:
          // Subtle filled badge for secondary information
          "bg-secondary text-secondary-foreground",
        destructive:
          // Error/danger state with matching shadow
          "bg-destructive text-destructive-foreground",
        // Outline uses badge-outline variable to blend with parent background
        outline: "bg-secondary text-secondary-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants }
