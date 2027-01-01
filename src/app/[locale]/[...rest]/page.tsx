import { notFound } from "next/navigation";

/**
 * Catches every URL that no other route matches, so the 404 page renders inside
 * the localized layout. Without it, Next.js falls back to its unstyled 404 page,
 * because the root layout lives under the dynamic `[locale]` segment.
 */
export default function UnmatchedRoutePage() {
  notFound();
}
