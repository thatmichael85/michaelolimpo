import { Avatar } from "../../design-system/primitives/Avatar";
import { Heading } from "../../design-system/primitives/Heading";
import type { ThemeMode } from "../../utils/theme";
import { ThemedBannerImages } from "./ThemedBannerImages";

export interface ProfileHeaderProps {
  /** The current theme, so only that theme's banner downloads (007-R2). */
  theme?: ThemeMode;
  bannerSrc?: string;
  bannerDarkSrc?: string;
  avatarSrc?: string;
  name?: string;
  headline?: string;
}

export function ProfileHeader({
  theme,
  bannerSrc,
  bannerDarkSrc,
  avatarSrc = "/assets/avatar.webp",
  name = "Michael Angelo S Olimpo",
  headline = "AI Guide & Systems Builder",
}: ProfileHeaderProps) {
  return (
    <>
      <div className="banner-container" aria-hidden="true">
        <ThemedBannerImages theme={theme} lightSrc={bannerSrc} darkSrc={bannerDarkSrc} />
      </div>

      <header className="profile-header">
        <Avatar src={avatarSrc} alt={name} />

        <div className="identity-info">
          <Heading level={1}>{name}</Heading>
          <div className="person-headline">
            <span>{headline}</span>
          </div>
        </div>
      </header>
    </>
  );
}
