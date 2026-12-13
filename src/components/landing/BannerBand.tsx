// Wide banner band (002-R7): the decorative strip behind the top of the page on desktop widths.
// It uses today's banner drawings (004), as WebP (007); the sources are in bannerSources.ts.
import type { ThemeMode } from "../../utils/theme";
import { ThemedBannerImages } from "./ThemedBannerImages";

export interface BannerBandProps {
  theme?: ThemeMode;
  lightSrc?: string;
  darkSrc?: string;
}

export function BannerBand({ theme, lightSrc, darkSrc }: BannerBandProps) {
  return (
    <div className="banner-band" aria-hidden="true">
      <ThemedBannerImages theme={theme} lightSrc={lightSrc} darkSrc={darkSrc} />
    </div>
  );
}
