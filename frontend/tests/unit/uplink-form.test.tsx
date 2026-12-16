import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const send = vi.fn();
vi.mock("@/api/contact", () => ({ sendContactMessage: (...a: unknown[]) => send(...a) }));

const { UplinkForm } = await import("@/components/site/uplink-form");

describe("UplinkForm", () => {
  it("shows accessible client-side validation without submitting", async () => {
    render(<UplinkForm />);
    await userEvent.click(screen.getByRole("button", { name: /transmit message/i }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/your name/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/please enter your name/i)).toBeInTheDocument();
  });

  it("reports the server's real outcome", async () => {
    send.mockResolvedValueOnce({ ok: false, error: { code: "RATE_LIMITED", message: "You have sent several messages recently." } });
    render(<UplinkForm />);
    await userEvent.type(screen.getByLabelText(/your name/i), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText(/^email/i), "ada@example.com");
    await userEvent.type(screen.getByLabelText(/subject/i), "Collaboration");
    await userEvent.type(screen.getByLabelText(/message/i), "I would like to discuss a new platform build.");
    await userEvent.click(screen.getByRole("button", { name: /transmit message/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/several messages recently/i);
    expect(screen.queryByText(/transmission received/i)).not.toBeInTheDocument();
  });

  it("confirms only after the server stored the message", async () => {
    send.mockResolvedValueOnce({ ok: true, data: { received: true } });
    render(<UplinkForm />);
    await userEvent.type(screen.getByLabelText(/your name/i), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText(/^email/i), "ada@example.com");
    await userEvent.type(screen.getByLabelText(/subject/i), "Collaboration");
    await userEvent.type(screen.getByLabelText(/message/i), "I would like to discuss a new platform build.");
    await userEvent.click(screen.getByRole("button", { name: /transmit message/i }));
    expect(await screen.findByText(/transmission received/i)).toBeInTheDocument();
  });
});
