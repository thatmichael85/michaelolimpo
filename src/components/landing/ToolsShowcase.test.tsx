import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ToolsShowcase } from "./ToolsShowcase";
import { TOOLS } from "./tools";

describe("ToolsShowcase", () => {
  it("renders a labelled Tools section with a heading", () => {
    render(<ToolsShowcase />);
    const section = screen.getByRole("region", { name: "Tools I've built" });
    expect(section).toBeInTheDocument();
    expect(within(section).getByRole("heading", { level: 2, name: "Tools I've built" })).toBeInTheDocument();
  });

  it("lists every tool as a same-tab link to its page", () => {
    render(<ToolsShowcase />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(TOOLS.length);

    const marquee = screen.getByRole("link", { name: /Marquee/ });
    expect(marquee).toHaveAttribute("href", "/tools/marquee/");
    expect(marquee).not.toHaveAttribute("target");

    const photos = screen.getByRole("link", { name: /ChildFirst Photo Export/ });
    expect(photos).toHaveAttribute("href", "/tools/downloadphotos/");
    expect(photos).not.toHaveAttribute("target");
  });

  it("links Claude Quote Bar to its GitHub repo in a new tab", () => {
    render(<ToolsShowcase />);
    const quoteBar = screen.getByRole("link", { name: /Claude Quote Bar/ });
    expect(quoteBar).toHaveAttribute("href", "https://github.com/thatmichael85/claude-quote-bar");
    expect(quoteBar).toHaveAttribute("target", "_blank");
    expect(quoteBar).toHaveAttribute("rel", "noopener noreferrer");
    expect(quoteBar).toHaveAccessibleName(/opens on GitHub/);
    expect(within(quoteBar).getByText("↗")).toBeInTheDocument();
  });

  it("marks only off-site links as external", () => {
    render(
      <ToolsShowcase
        tools={[
          { name: "Local", href: "/local/", description: "Here." },
          { name: "Elsewhere", href: "https://example.com/x", description: "There." },
        ]}
      />
    );
    const local = screen.getByRole("link", { name: /Local/ });
    expect(local).not.toHaveAttribute("target");
    expect(within(local).getByText("→")).toBeInTheDocument();
    const elsewhere = screen.getByRole("link", { name: /Elsewhere/ });
    expect(elsewhere).toHaveAttribute("target", "_blank");
    expect(elsewhere).toHaveAccessibleName(/opens in a new tab/);
  });

  it("shows a short description for each tool", () => {
    render(<ToolsShowcase />);
    for (const tool of TOOLS) {
      expect(screen.getByText(tool.description)).toBeInTheDocument();
    }
  });

  it("supports a custom tool list", () => {
    render(
      <ToolsShowcase
        tools={[{ name: "Test Tool", href: "/test/", description: "Does a thing." }]}
      />
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Test Tool/ })).toHaveAttribute("href", "/test/");
  });

  it("002-R6: shows no emoji tiles, only name, description and the on/off-site marker", () => {
    const { container } = render(<ToolsShowcase />);
    expect(container.querySelector(".tool-emoji")).toBeNull();
    for (const link of screen.getAllByRole("link")) {
      expect(link.textContent ?? "").not.toMatch(/\p{Extended_Pictographic}/u);
      expect(within(link).getByText(/^[→↗]$/)).toBeInTheDocument();
    }
  });

  it("002-R6: tool data carries no emoji field", () => {
    for (const tool of TOOLS) {
      expect(Object.keys(tool).sort()).toEqual(["description", "href", "name"]);
    }
  });
});
