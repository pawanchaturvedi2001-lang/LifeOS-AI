import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import TasksPage from "../pages/TasksPage";
import { resolveApiBase } from "../api/client";
import { enqueueOfflineTask, getOfflineQueue } from "../utils/offlineSync";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    healthApi: { check: vi.fn().mockResolvedValue({ status: "ok", ai_provider: "gemini" }) },
    authApi: {
      me: vi.fn().mockRejectedValue(new Error("no token")),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    },
    tasksApi: {
      list: vi.fn().mockResolvedValue([
        {
          id: "t-1",
          title: "Hackathon Pitch Deck",
          description: "Finalize slides",
          status: "pending",
          priority: "high",
          category: "work",
          due_date: "2026-12-20",
          due_time: "17:00",
          estimated_minutes: 45,
          source: "manual",
        },
      ]),
      create: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
      remove: vi.fn().mockResolvedValue({}),
      sync: vi.fn(),
    },
    aiApi: { conversations: vi.fn().mockResolvedValue([]) },
    documentsApi: { list: vi.fn().mockResolvedValue([]) },
    remindersApi: { list: vi.fn().mockResolvedValue([]) },
    analyticsApi: { overview: vi.fn(), weekly: vi.fn(), activity: vi.fn() },
    notificationsApi: { list: vi.fn().mockResolvedValue([]) },
  };
});

describe("LifeOS AI Web App", () => {
  it("renders landing page with tagline and all core feature cards", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );
    expect(await screen.findByText(/Capture Anything\./i)).toBeInTheDocument();
    expect(screen.getByText(/AI Personal Assistant/i)).toBeInTheDocument();
    expect(screen.getByText(/Smart Document OCR/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Location-Aware Reminders/i })
    ).toBeInTheDocument();
  });

  it("navigates to auth page and toggles between login and register", () => {
    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Create an account/i));
    expect(screen.getByText(/Create your LifeOS account/i)).toBeInTheDocument();
  });

  it("queues offline tasks safely in localStorage", () => {
    localStorage.clear();
    const item = enqueueOfflineTask({ title: "Offline Hackathon Note", priority: "high" });
    expect(item.title).toBe("Offline Hackathon Note");
    expect(getOfflineQueue().length).toBe(1);
  });

  it("normalizes VITE_API_URL with or without trailing /api", () => {
    expect(resolveApiBase("")).toBe("/api");
    expect(resolveApiBase("https://api.example.com")).toBe("https://api.example.com/api");
    expect(resolveApiBase("https://api.example.com/")).toBe("https://api.example.com/api");
    expect(resolveApiBase("https://api.example.com/api")).toBe("https://api.example.com/api");
  });

  it("opens pre-populated Edit Task modal on TasksPage", async () => {
    render(<TasksPage />);
    const editBtn = await screen.findByLabelText(/Edit Hackathon Pitch Deck/i);
    fireEvent.click(editBtn);
    expect(screen.getByText(/Edit Task/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Hackathon Pitch Deck")).toBeInTheDocument();
    expect(screen.getByText(/Update Task/i)).toBeInTheDocument();
  });
});
