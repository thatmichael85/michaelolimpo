import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BioBlock } from "./BioBlock";

describe("BioBlock", () => {
  it("002-R13: renders Michael's bio line and the father line", () => {
    render(<BioBlock />);
    expect(
      screen.getByText(
        "I build enterprise products that power Meta's employees to move fast."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText("Father of 3 kids, drowning in love and work.")
    ).toBeInTheDocument();
    expect(screen.getByText("❤️")).toHaveAttribute("aria-hidden", "true");
  });
});
