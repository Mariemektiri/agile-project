import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiStatus } from "./api-status";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ApiStatus", () => {
  it("prévient quand l'API tarde, puis efface le message quand elle est prête", async () => {
    vi.useFakeTimers();
    let answer!: (r: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal("fetch", fetchMock);

    render(<ApiStatus />);
    expect(fetchMock).toHaveBeenCalledWith("/backend/health", expect.anything());
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await act(() => vi.advanceTimersByTimeAsync(1_500));
    expect(screen.getByText(/il redémarre/)).toBeInTheDocument();

    await act(async () => answer(new Response(null, { status: 200 })));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("propose de réessayer quand l'API ne répond pas", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<ApiStatus />);
    await userEvent.click(await screen.findByRole("button", { name: "Réessayer" }));

    await vi.waitFor(() => expect(screen.getByRole("status")).toBeEmptyDOMElement());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
