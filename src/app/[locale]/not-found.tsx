import type { Metadata } from "next";
import { NotFoundCard } from "@/components/layout/not-found-card";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you are looking for does not exist or may have been moved.",
  // Override the defaults inherited from the layout, which mark pages as indexable
  // and point their canonical URL at the home page.
  alternates: {},
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
      <NotFoundCard />
    </div>
  );
}
