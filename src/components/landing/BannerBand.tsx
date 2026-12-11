// Wide banner band (002-R7): the decorative strip behind the top of the page on desktop widths.
// The sources are one constant so the wide drawings (002-R14) can replace today's banners later.
const WIDE_BANNER_SOURCES = {
  light: "/assets/banner.png",
  dark: "/assets/banner-dark.png",
} as const;

export interface BannerBandProps {
  lightSrc?: string;
  darkSrc?: string;
}

export function BannerBand({
  lightSrc = WIDE_BANNER_SOURCES.light,
  darkSrc = WIDE_BANNER_SOURCES.dark,
}: BannerBandProps) {
  return (
    <div className="banner-band" aria-hidden="true">
      <img src={lightSrc} alt="" className="banner-img banner-img-light" />
      <img src={darkSrc} alt="" className="banner-img banner-img-dark" />
    </div>
  );
}
