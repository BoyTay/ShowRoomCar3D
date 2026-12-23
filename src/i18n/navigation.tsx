import { createNavigation } from "next-intl/navigation";
import type { ComponentProps } from "react";
import { routing } from "./routing";

const navigation = createNavigation(routing);

export const { redirect, usePathname, useRouter, getPathname } = navigation;

const PAGE = ["page"];

/**
 * A link to another page of the site. It marks the navigation, so that the
 * layout's <ViewTransition> animates pages and leaves refreshes alone.
 */
export function Link({
  transitionTypes = PAGE,
  ...props
}: ComponentProps<typeof navigation.Link>) {
  return <navigation.Link transitionTypes={transitionTypes} {...props} />;
}
