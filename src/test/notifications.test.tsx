import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { toast } from "sonner";
import Auth from "@/pages/Auth";
import { Toaster } from "@/components/ui/sonner";

const signIn = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ signIn }) }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: vi.fn() }));
beforeEach(() => { signIn.mockReset(); });
afterEach(() => { cleanup(); toast.dismiss(); });
function openSignIn() {
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/auth"]}>
    <Toaster closeButton />
    <Routes><Route path="/auth" element={<Auth />} /><Route path="/admin" element={<h1>Admin destination</h1>} /></Routes>
  </MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
}
describe("unified sign-in notifications", () => {
  it("shows one success alert and still navigates to admin", async () => {
    signIn.mockResolvedValue(undefined);
    openSignIn();
    expect(await screen.findByRole("heading", { name: "Admin destination" })).toBeInTheDocument();
    expect(await screen.findByText("Signed in successfully!")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    expect(document.querySelector("[data-sonner-toast]")).toHaveAttribute("data-type", "success");
  });
  it("keeps the error description, stays on sign-in, and lets the alert be closed", async () => {
    signIn.mockRejectedValue(new Error("Invalid login credentials"));
    openSignIn();
    expect(await screen.findByText("Invalid login credentials")).toBeInTheDocument();
    expect(document.querySelector("[data-sonner-toast]")).toHaveAttribute("data-type", "error");
    expect(screen.getByText("Admin Sign In")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close toast" }));
    await waitFor(() => expect(screen.queryByText("Invalid login credentials")).not.toBeInTheDocument());
  });
});
