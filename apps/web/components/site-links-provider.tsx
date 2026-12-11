"use client";

import { createContext, useContext } from "react";
import { resolveLinks, EMPTY_LINKS, type ResolvedLinks } from "@/config/site-links";

const Ctx = createContext<ResolvedLinks>(resolveLinks(EMPTY_LINKS));

/** روابط الوكالة والتواصل للمكونات التي تعمل في المتصفح (الرأس والشريط السفلي) */
export function SiteLinksProvider({ links, children }: { links: ResolvedLinks; children: React.ReactNode }) {
  return <Ctx.Provider value={links}>{children}</Ctx.Provider>;
}

export const useSiteLinks = () => useContext(Ctx);
