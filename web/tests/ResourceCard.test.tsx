import { render, screen } from "@testing-library/react";
import { ResourceCard } from "@/components/ResourceCard";
import { slot } from "./slot";

test("shows whether the slot is available or taken", () => {
  const { rerender } = render(<ResourceCard slot={slot} />);
  expect(screen.getByText("available")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Dr. Ahmed" })).toHaveAttribute("href", "/resources/slot-1");

  rerender(<ResourceCard slot={{ ...slot, available: false }} />);
  expect(screen.getByText("taken")).toBeInTheDocument();
  expect(screen.queryByText("available")).not.toBeInTheDocument();
});
