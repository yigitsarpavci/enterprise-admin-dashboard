"use client";

import useSWR from "swr";
import { apiClient, fetcher } from "../api";

export interface KnowledgeItem {
  id: string;
  question: string;
  answer: string;
  isActive: boolean;
  createdAt: string;
}

export interface KnowledgeResponse {
  success: boolean;
  data: KnowledgeItem[];
}

export const KNOWLEDGE_KEY = "/api/knowledge/active";

/** Newest first, matching the API's ordering. */
export function withItemAdded(current: KnowledgeResponse | undefined, item: KnowledgeItem): KnowledgeResponse {
  return { success: true, data: [item, ...(current?.data ?? []).filter((i) => i.id !== item.id)] };
}

export function withItemRemoved(current: KnowledgeResponse | undefined, id: string): KnowledgeResponse {
  return { success: true, data: (current?.data ?? []).filter((i) => i.id !== id) };
}

export function useKnowledgeBase() {
  const { data, error, isLoading, mutate } = useSWR<KnowledgeResponse>(KNOWLEDGE_KEY, fetcher, {
    revalidateOnFocus: false,
  });

  /**
   * Optimistic create: the entry appears immediately with a temporary id, is replaced by the
   * server's copy on success, and the cache rolls back if the request fails (the error is rethrown).
   */
  const createItem = (input: { question: string; answer: string }) => {
    const placeholder: KnowledgeItem = {
      id: `optimistic-${Date.now()}`,
      question: input.question,
      answer: input.answer,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    return mutate(
      async (current) => {
        const res = await apiClient.post("/api/knowledge", { ...input, is_active: true });
        return withItemAdded(current, res.data as KnowledgeItem);
      },
      {
        optimisticData: (current) => withItemAdded(current, placeholder),
        rollbackOnError: true,
        populateCache: true,
        revalidate: false,
      }
    );
  };

  /** Optimistic delete with rollback if the server refuses (e.g. 403 for non-admins). */
  const deleteItem = (id: string) =>
    mutate(
      async (current) => {
        await apiClient.delete(`/api/knowledge/${id}`);
        return withItemRemoved(current, id);
      },
      {
        optimisticData: (current) => withItemRemoved(current, id),
        rollbackOnError: true,
        populateCache: true,
        revalidate: false,
      }
    );

  return {
    items: data?.data ?? [],
    faqs: data?.data ?? [], // backward compatibility alias
    isLoading,
    error,
    mutate,
    createItem,
    deleteItem,
  };
}

export const useFaqs = useKnowledgeBase;
