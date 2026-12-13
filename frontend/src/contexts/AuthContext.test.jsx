import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

const user = {
  id: "user-1",
  name: "Taylor User",
  email: "taylor@example.com",
  role: "user",
};

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function AuthProbe() {
  const auth = useAuth();

  return (
    <div>
      <output data-testid="auth-state">
        {auth.isInitializing ? "initializing" : auth.user?.email || "anonymous"}
      </output>
      <output data-testid="auth-error">{auth.initializationError}</output>
      <button onClick={() => auth.login({ email: user.email, password: "password" })}>
        Login
      </button>
      <button onClick={auth.logout}>Logout</button>
    </div>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <AuthProbe />
    </AuthProvider>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("restores a valid saved session from the profile endpoint", async () => {
    localStorage.setItem("event-ticket-token", "saved-token");
    fetch.mockResolvedValue(jsonResponse({ user }));

    renderAuth();

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/me"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer saved-token" }),
      })
    );
  });

  it("clears an invalid saved token after an unauthorized response", async () => {
    localStorage.setItem("event-ticket-token", "expired-token");
    fetch.mockResolvedValue(jsonResponse({ message: "Invalid token" }, 401));

    renderAuth();

    await waitFor(() => expect(localStorage.getItem("event-ticket-token")).toBeNull());
    expect(screen.getByTestId("auth-state")).toHaveTextContent("anonymous");
  });

  it("preserves the token and exposes a transient profile-fetch error", async () => {
    localStorage.setItem("event-ticket-token", "saved-token");
    fetch.mockRejectedValue(new Error("API unavailable"));

    renderAuth();

    expect(await screen.findByText("API unavailable")).toBeInTheDocument();
    expect(localStorage.getItem("event-ticket-token")).toBe("saved-token");
  });

  it("persists a login token and removes it on logout", async () => {
    fetch.mockResolvedValue(jsonResponse({ token: "new-token", user }));

    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(localStorage.getItem("event-ticket-token")).toBe("new-token");

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(localStorage.getItem("event-ticket-token")).toBeNull());
    expect(screen.getByTestId("auth-state")).toHaveTextContent("anonymous");
  });
});
