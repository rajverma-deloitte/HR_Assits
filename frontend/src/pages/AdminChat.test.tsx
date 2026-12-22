// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AdminChat from "./AdminChat";
import AuthPage from "../components/AuthPage";
import WorkspaceLayout from "../components/WorkspaceLayout";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("simplified HR workspace", () => {
  it("switches between sign-in and employee account creation", () => {
    render(<AuthPage onAuthenticated={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("heading", { name: "Create account" })).toBeTruthy();
    expect(screen.getByLabelText("Full name")).toBeTruthy();
  });

  it("shows only the requested employee navigation", () => {
    const navigate = vi.fn();
    render(<WorkspaceLayout user={{ name: "Employee", email: "employee@example.com", role: "customer" }} activePage="chat" onNavigate={navigate} onLogout={vi.fn()}><p>Chat</p></WorkspaceLayout>);
    expect(screen.getByRole("button", { name: "Agent chat" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "My details" }));
    expect(navigate).toHaveBeenCalledWith("profile");
    expect(screen.queryByRole("button", { name: "My HR Requests" })).toBeNull();
  });

  it("sends admin chat questions without an account-linking option", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ answer: "Location: Dublin" }) });
    vi.stubGlobal("fetch", request);
    render(<AdminChat />);
    fireEvent.change(screen.getByLabelText("Ask the HR agent"), { target: { value: "location of ASQ00002" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Location: Dublin")).toBeTruthy();
    expect(request.mock.calls[0][0]).toContain("/admin/chat");
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ message: "location of ASQ00002", history: [] });

    expect(screen.queryByRole("button", { name: "Link account" })).toBeNull();
  });

  it("sends on Enter and keeps Shift+Enter for a new line", async () => {
    const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer: "Location: Dublin" }) });
    vi.stubGlobal("fetch", request);
    render(<AdminChat />);
    const input = screen.getByLabelText("Ask the HR agent");
    fireEvent.change(input, { target: { value: "location of ASQ00002" } });

    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(request).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText("Location: Dublin")).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
    expect((input as HTMLTextAreaElement).value).toBe("");
  });
});