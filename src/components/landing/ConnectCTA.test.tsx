import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConnectCTA } from "./ConnectCTA";

describe("ConnectCTA", () => {
  it("renders LinkedIn link with target blank, rel, and accessible label", () => {
    render(<ConnectCTA />);
    const link = screen.getByRole("link", {
      name: "Connect on LinkedIn (opens in a new tab)",
    });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "https://www.linkedin.com/in/michael-angelo-s-olimpo/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("supports custom linkedInUrl", () => {
    render(<ConnectCTA linkedInUrl="https://www.linkedin.com/in/custom-url/" />);
    const link = screen.getByRole("link", {
      name: "Connect on LinkedIn (opens in a new tab)",
    });
    expect(link).toHaveAttribute("href", "https://www.linkedin.com/in/custom-url/");
  });

  it("006-R1: renders icon-only links with labels for hover and keyboard focus", () => {
    const { container } = render(<ConnectCTA />);
    const tooltips = container.querySelectorAll(".social-link-tooltip");
    expect(tooltips).toHaveLength(2);
    expect([...tooltips].map((tooltip) => tooltip.textContent?.trim())).toEqual([
      "LinkedIn",
      "GitHub",
    ]);
    for (const tooltip of tooltips) {
      expect(tooltip).toHaveAttribute("aria-hidden", "true");
    }
    expect(container.querySelectorAll(".linkedin-cta-wrap a svg")).toHaveLength(2);
  });
});

describe("ConnectCTA GitHub link (002-R8)", () => {
  it("002-R8: shows a GitHub link next to LinkedIn, opening on GitHub in a new tab", () => {
    render(<ConnectCTA />);
    const github = screen.getByRole("link", { name: /GitHub/ });
    expect(github).toHaveAttribute("href", "https://github.com/thatmichael85");
    expect(github).toHaveAttribute("target", "_blank");
    expect(github).toHaveAttribute("rel", "noopener noreferrer");
    expect(github).toHaveAccessibleName(/opens on GitHub/);
  });

  it("002-R8 and 006-R2: LinkedIn stays primary and GitHub stays secondary", () => {
    render(<ConnectCTA />);
    const linkedin = screen.getByRole("link", { name: /LinkedIn/ });
    const github = screen.getByRole("link", { name: /GitHub/ });
    expect(linkedin).toHaveClass("pop-btn--primary");
    expect(github).toHaveClass("pop-btn--secondary");
    // Same row: both inside the CTA wrapper, LinkedIn first.
    const wrap = linkedin.closest(".linkedin-cta-wrap");
    expect(wrap).not.toBeNull();
    expect(wrap).toContainElement(github);
    expect(linkedin.compareDocumentPosition(github) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
