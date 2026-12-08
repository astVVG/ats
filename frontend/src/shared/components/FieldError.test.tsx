import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldError } from "@/shared/components/FieldError";

describe("FieldError", () => {
  it("renders the message in a paragraph with the given id", () => {
    render(<FieldError id="name-error" message="Ingresa el nombre" />);

    const paragraph = screen.getByText("Ingresa el nombre");
    expect(paragraph.tagName).toBe("P");
    expect(paragraph).toHaveAttribute("id", "name-error");
    expect(paragraph).toHaveClass("text-sm", "text-destructive");
    expect(paragraph).not.toHaveAttribute("role");
  });

  it.each([undefined, ""])("renders nothing for the message %j", (message) => {
    const { container } = render(
      <FieldError id="name-error" message={message} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("keeps an empty paragraph when told to show it", () => {
    const { container } = render(
      <FieldError id="name-error" message="" show />,
    );

    expect(container.querySelector("p#name-error")).toBeEmptyDOMElement();
  });
});
