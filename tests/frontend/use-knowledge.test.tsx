/** @jest-environment jsdom */
import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import {
  KnowledgeItem,
  useKnowledgeBase,
  withItemAdded,
  withItemRemoved,
} from "../../src/lib/hooks/use-knowledge";
import { apiClient, fetcher } from "../../src/lib/api";

jest.mock("../../src/lib/api");

const mockedFetcher = fetcher as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;
const mockedDelete = apiClient.delete as jest.Mock;

const item = (id: string, question = `Q ${id}`): KnowledgeItem => ({
  id,
  question,
  answer: `A ${id}`,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
});

// A fresh SWR cache per test so results never leak between cases.
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderLoaded(initial: KnowledgeItem[]) {
  mockedFetcher.mockResolvedValue({ success: true, data: initial });
  const hook = renderHook(() => useKnowledgeBase(), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe("knowledge cache helpers", () => {
  it("adds new items first and never duplicates an id", () => {
    const next = withItemAdded({ success: true, data: [item("a"), item("b")] }, item("b", "edited"));
    expect(next.data.map((i) => i.id)).toEqual(["b", "a"]);
    expect(next.data[0].question).toBe("edited");
  });

  it("removes by id and tolerates an empty cache", () => {
    expect(withItemRemoved({ success: true, data: [item("a"), item("b")] }, "a").data).toEqual([item("b")]);
    expect(withItemRemoved(undefined, "a").data).toEqual([]);
  });
});

describe("useKnowledgeBase optimistic mutations", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows a created entry before the API answers, then swaps in the server copy", async () => {
    const { result } = await renderLoaded([item("a")]);
    const post = deferred<{ success: boolean; data: KnowledgeItem }>();
    mockedPost.mockReturnValue(post.promise);

    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.createItem({ question: "New?", answer: "Yes." });
    });

    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.items[0].question).toBe("New?");
    expect(result.current.items[0].id).toMatch(/^optimistic-/);

    await act(async () => {
      post.resolve({ success: true, data: item("server-id", "New?") });
      await pending;
    });
    expect(result.current.items.map((i) => i.id)).toEqual(["server-id", "a"]);
  });

  it("rolls the list back when the create request fails", async () => {
    const { result } = await renderLoaded([item("a")]);
    mockedPost.mockRejectedValue(new Error("Forbidden"));

    await act(async () => {
      await expect(result.current.createItem({ question: "Q", answer: "A" })).rejects.toThrow("Forbidden");
    });
    expect(result.current.items.map((i) => i.id)).toEqual(["a"]);
  });

  it("removes an entry immediately and restores it if the delete is refused", async () => {
    const { result } = await renderLoaded([item("a"), item("b")]);
    const del = deferred<unknown>();
    mockedDelete.mockReturnValue(del.promise);

    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.deleteItem("a");
    });
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual(["b"]));

    await act(async () => {
      del.reject(new Error("Forbidden"));
      await expect(pending).rejects.toThrow("Forbidden");
    });
    expect(result.current.items.map((i) => i.id)).toEqual(["a", "b"]);
  });
});
