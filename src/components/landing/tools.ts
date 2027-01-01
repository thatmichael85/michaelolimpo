export interface ToolLink {
  name: string;
  href: string;
  description: string;
}

// Add new tools here. A relative href is a page on this site (see vite.config.ts rollupOptions.input);
// an absolute http(s) href (e.g. a GitHub repo) opens in a new tab.
export const TOOLS: ToolLink[] = [
  {
    name: "Marquee",
    href: "/tools/marquee/",
    description: "Make a light-up marquee sign for your iPad. Works offline.",
  },
  {
    name: "ChildFirst Photo Export",
    href: "/tools/downloadphotos/",
    description: "Download your own child's photos from the ChildFirst app, right in your browser.",
  },
  {
    name: "AI Quote Reply",
    href: "https://github.com/thatmichael85/ai-quote-reply",
    description: "A Chrome extension: highlight text in a Claude or Muse chat and quote it into your reply with one key.",
  },
];

export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export function externalLabel(href: string): string {
  return /^https?:\/\/(www\.)?github\.com\//i.test(href) ? "(opens on GitHub)" : "(opens in a new tab)";
}
