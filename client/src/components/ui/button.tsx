import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  // Base button styles with elevate system for hover/active states.
  // hover-elevate: applies subtle dark overlay on hover
  // active-elevate-2: applies stronger dark overlay when pressed
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-sm font-medium transition-[background-color,border-color,box-shadow,transform] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover-elevate active-elevate-2",
  {
    variants: {
      variant: {
        default:
          // Solid primary button with computed border for depth
          "border border-transparent bg-primary text-primary-foreground shadow-[0_1px_2px_hsl(170_30%_12%_/_0.12)]",
        destructive:
          // Destructive action button with matching border
          "border border-transparent bg-destructive text-destructive-foreground shadow-[0_1px_2px_hsl(0_40%_20%_/_0.12)]",
        outline:
          // Shows the background color of whatever card / sidebar / accent background it is inside of.
          // Inherits the current text color.
          "border border-border bg-card text-foreground hover:border-primary/25 hover:bg-secondary active:shadow-none",
        secondary:
          // Subtle filled button for secondary actions
          "border border-transparent bg-secondary text-secondary-foreground hover:bg-accent",
        // Add a transparent border so that when someone toggles a border on later, it doesn't shift layout/size.
        ghost: "border border-transparent hover:bg-secondary",
      },
      // Heights are set as "min" heights, because sometimes AI will place large amount of content
      // inside buttons. With a min-height they will look appropriate with small amounts of content,
      // but will expand to fit large amounts of content.
      size: {
        default: "min-h-10 px-5 py-2.5",
        sm: "min-h-9 rounded-[10px] px-3.5 text-[13px]",
        lg: "min-h-12 rounded-[12px] px-7 text-[15px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
