"use client";
// next/dynamic with `ssr: false` is only allowed inside a Client Component,
// so this small wrapper loads MiniMap for the (server-rendered) detail page.
import dynamic from "next/dynamic";

const MiniMap = dynamic(() => import("@/components/detail/MiniMap"), {
  ssr: false,
  loading: () => <div className="h-44 w-full animate-pulse rounded-2xl bg-chip lg:h-56" aria-label="Loading the map" />,
});

export default MiniMap;
