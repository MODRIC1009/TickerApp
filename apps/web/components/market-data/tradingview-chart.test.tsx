/** @vitest-environment jsdom */
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TradingViewChart } from "./tradingview-chart";

afterEach(() => { cleanup(); vi.useRealTimers(); });
it("isolates the chart without same-origin privileges during effect replay and cleans up", () => {
  vi.useFakeTimers();
  const view = render(<StrictMode><TradingViewChart symbol="NASDAQ:NVDA" /></StrictMode>);
  act(() => vi.advanceTimersByTime(1));
  const frames = view.container.querySelectorAll("iframe");
  expect(frames).toHaveLength(1);
  expect(view.container.querySelectorAll("script")).toHaveLength(0);
  expect(frames[0].getAttribute("sandbox")).toBe("allow-scripts allow-popups");
  expect(frames[0].srcdoc).toContain("NASDAQ:NVDA");
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});
it("shows an actionable fallback when the chart never loads and permits retry", () => {
  vi.useFakeTimers();
  render(<TradingViewChart />);
  act(() => vi.advanceTimersByTime(20_001));
  expect(screen.getByRole("status").textContent).toContain("has not loaded");
  expect(screen.getByRole("link", { name: "View chart on TradingView" }).getAttribute("href")).toContain("NASDAQ%3AAAPL");
  fireEvent.click(screen.getByRole("button", { name: "Retry chart" }));
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("status").textContent).toContain("Loading market chart");
});
