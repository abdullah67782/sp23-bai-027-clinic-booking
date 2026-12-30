import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingForm } from "@/components/BookingForm";
import { slot } from "./slot";

test("shows a validation message when no slot is chosen", async () => {
  const onBook = jest.fn();
  render(<BookingForm slots={[slot]} onBook={onBook} />);

  await userEvent.click(screen.getByRole("button", { name: "Book appointment" }));

  expect(screen.getByRole("alert")).toHaveTextContent("Choose a clinic slot first.");
  expect(onBook).not.toHaveBeenCalled();
});

test("shows the message returned by the API", () => {
  render(<BookingForm slots={[slot]} apiError="This clinic slot is already booked." onBook={jest.fn()} />);
  expect(screen.getByRole("alert")).toHaveTextContent("This clinic slot is already booked.");
});
