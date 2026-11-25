import { NextResponse, type NextRequest } from "next/server";
import { findLocal } from "@/content/writing";

/**
 * /blog/[slug] is partially prerendered, so an unknown slug would stream the
 * 404 page with a 200 status. Catch those here and rewrite to a path with no
 * route, which gets a real 404.
 */
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2] ?? "";
  if (findLocal(decodeURIComponent(slug))) return NextResponse.next();
  return NextResponse.rewrite(new URL("/__404", request.url));
}

export const config = {
  matcher: "/blog/:slug",
};
