import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ThemedBannerImages } from "./ThemedBannerImages";
import { BANNER_SOURCES } from "./bannerSources";

const imgs = (container: HTMLElement) => ({
  light: container.querySelector<HTMLImageElement>("img.banner-img-light")!,
  dark: container.querySelector<HTMLImageElement>("img.banner-img-dark")!,
});

describe("ThemedBannerImages", () => {
  it("007-R1: uses the WebP banners", () => {
    expect(BANNER_SOURCES).toEqual({
      light: "/assets/banner.webp",
      dark: "/assets/banner-dark.webp",
    });
  });

  it("007-R2: in light mode only the light banner has a source, so the dark one is not downloaded", () => {
    const { container } = render(<ThemedBannerImages theme="light" />);
    const { light, dark } = imgs(container);
    expect(light).toHaveAttribute("src", "/assets/banner.webp");
    expect(dark).not.toHaveAttribute("src");
    expect(light).toHaveAttribute("alt", "");
    expect(dark).toHaveAttribute("alt", "");
  });

  it("007-R2: in dark mode only the dark banner has a source", () => {
    const { container } = render(<ThemedBannerImages theme="dark" />);
    const { light, dark } = imgs(container);
    expect(dark).toHaveAttribute("src", "/assets/banner-dark.webp");
    expect(light).not.toHaveAttribute("src");
  });

  it("007-R3: switching theme loads the other banner and keeps both for the cross-fade", () => {
    const { container, rerender } = render(<ThemedBannerImages theme="light" />);
    rerender(<ThemedBannerImages theme="dark" />);
    const { light, dark } = imgs(container);
    expect(dark).toHaveAttribute("src", "/assets/banner-dark.webp");
    expect(light).toHaveAttribute("src", "/assets/banner.webp");
    rerender(<ThemedBannerImages theme="light" />);
    expect(imgs(container).dark).toHaveAttribute("src", "/assets/banner-dark.webp");
  });

  it("loads both banners when no theme is given", () => {
    const { container } = render(<ThemedBannerImages />);
    const { light, dark } = imgs(container);
    expect(light).toHaveAttribute("src", "/assets/banner.webp");
    expect(dark).toHaveAttribute("src", "/assets/banner-dark.webp");
  });

  it("accepts custom sources", () => {
    const { container } = render(<ThemedBannerImages theme="dark" lightSrc="/l.webp" darkSrc="/d.webp" />);
    expect(imgs(container).dark).toHaveAttribute("src", "/d.webp");
  });
});
