export interface ToolLink {
  name: string;
  href: string;
  description: string;
  emoji: string;
}

// Add new tools here. A relative href is a page on this site (see vite.config.ts rollupOptions.input);
// an absolute http(s) href (e.g. a GitHub repo) opens in a new tab.
export const TOOLS: ToolLink[] = [
  {
    name: "Marquee",
    href: "/tools/marquee/",
    description: "Make a light-up marquee sign for your iPad. Works offline.",
    emoji: "🎪",
  },
  {
    name: "ChildFirst Photo Export",
    href: "/tools/downloadphotos/",
    description: "Download your own child's photos from the ChildFirst app, right in your browser.",
    emoji: "📸",
  },
  {
    name: "Claude Quote Bar",
    href: "https://github.com/thatmichael85/claude-quote-bar",
    description: "A Chrome extension: highlight text in a Claude chat and quote it into your reply with one key.",
    emoji: "💬",
  },
];

export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export function externalLabel(href: string): string {
  return /^https?:\/\/(www\.)?github\.com\//i.test(href) ? "(opens on GitHub)" : "(opens in a new tab)";
}
