"use client";

import { useLayoutEffect, useRef } from "react";
import { materialize } from "@/lib/materialize";

/** marks a subtree to be "built" as it comes into view (see lib/materialize.ts) */
export function Materialize({
  children,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "article" | "section";
}) {
  const ref = useRef<HTMLElement>(null);
  // layout effect: hide not-yet-built blocks before the first paint after hydration
  useLayoutEffect(() => (ref.current ? materialize(ref.current) : undefined), []);
  return (
    <Tag ref={ref as React.Ref<HTMLDivElement>} data-mz-root="" className={className}>
      {children}
    </Tag>
  );
}
