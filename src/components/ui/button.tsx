import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { IconLoader2 } from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/**
 * Links use the class string as it is, so no two classes here may clash.
 * Four levels: `default` (one per screen), `outline`, `ghost`, `destructive`.
 * `scene` is for controls on a 3D scene. 44 px tall for fingers, 40 px from
 * the desktop width up.
 */
const buttonVariants = cva("group/button button-base", {
  variants: {
    variant: {
      default:
        "border-transparent bg-primary text-primary-foreground button-sweep active:bg-primary/80",
      // The way into the 3D showroom, and nothing else.
      gold: "border-transparent button-gold",
      outline:
        "border-input text-foreground button-fill hover:border-foreground active:bg-border aria-expanded:bg-muted aria-pressed:border-selected aria-pressed:text-selected",
      secondary:
        "border-transparent bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklab,var(--secondary),var(--foreground)_8%)]",
      ghost:
        "border-transparent text-foreground hover:bg-muted active:bg-border aria-expanded:bg-muted aria-pressed:text-selected",
      destructive:
        "border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25 active:bg-destructive/10",
      scene:
        "border-foreground/25 bg-scene text-foreground button-fill hover:border-foreground aria-pressed:border-selected aria-pressed:text-selected",
      link: "border-transparent text-foreground underline-offset-4 hover:underline",
    },
    size: {
      default: "h-11 px-4 lg:h-10",
      sm: "h-11 px-3 text-sm lg:h-9 [&_svg:not([class*='size-'])]:size-4.5",
      lg: "h-11 px-5",
      icon: "size-11 lg:size-10",
      "icon-sm": "size-11 lg:size-9 [&_svg:not([class*='size-'])]:size-4.5",
      "icon-lg": "size-11",
    },
  },
  compoundVariants: [
    {
      variant: ["default", "outline", "secondary", "destructive", "scene"],
      class:
        "disabled:not-aria-busy:border-border disabled:not-aria-busy:bg-card disabled:not-aria-busy:text-muted-foreground",
    },
    {
      variant: ["ghost", "link"],
      class: "disabled:not-aria-busy:text-muted-foreground",
    },
  ],
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Work started by this button is running: it spins and cannot be pressed. */
    loading?: boolean;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <IconLoader2
          aria-hidden="true"
          className="size-4.5 animate-spin motion-reduce:animate-none"
        />
      ) : null}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
