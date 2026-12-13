import { useState } from "react";
import type { ThemeMode } from "../../utils/theme";
import { BANNER_SOURCES } from "./bannerSources";

// The light and dark banners. Shared by the wide band and the in-card banner.

export interface ThemedBannerImagesProps {
  /** The current theme. When given, the other theme's image gets no src until that theme is shown (007-R2). */
  theme?: ThemeMode;
  lightSrc?: string;
  darkSrc?: string;
}

/**
 * Both banner <img>s, cross-faded by `[data-theme]` CSS. A browser downloads an <img> even while it is
 * see-through, so the other theme's image only gets its src once that theme has been active; after the
 * first switch both stay loaded and the cross-fade works as before (007-R3, 007-D2).
 */
export function ThemedBannerImages({
  theme,
  lightSrc = BANNER_SOURCES.light,
  darkSrc = BANNER_SOURCES.dark,
}: ThemedBannerImagesProps) {
  const [shown, setShown] = useState(() => ({ light: theme !== "dark", dark: theme !== "light" }));
  if (theme && !shown[theme]) {
    // Adjusting state while rendering: React re-renders straight away, before the browser paints.
    setShown({ ...shown, [theme]: true });
  }

  return (
    <>
      <img src={shown.light ? lightSrc : undefined} alt="" className="banner-img banner-img-light" />
      <img src={shown.dark ? darkSrc : undefined} alt="" className="banner-img banner-img-dark" />
    </>
  );
}
