import { api } from "@/api/client";
import { getWishlist, type WishlistItem } from "@/utils/wishlist";

export interface BackendWishlistItem {
  id: string;
  item_type: "MOVIE" | "EVENT";
  item_id: string;
  title: string;
  image_url?: string | null;
  subtitle?: string | null;
  link: string;
  created_at: string;
}

function mapToWishlistItem(item: BackendWishlistItem): WishlistItem {
  return {
    id: item.item_id,
    type: item.item_type,
    title: item.title,
    image_url: item.image_url ?? null,
    subtitle: item.subtitle ?? undefined,
    link: item.link,
    addedAt: item.created_at,
  };
}

export async function getWishlistApi(): Promise<WishlistItem[]> {
  const res = await api.get<{ items: BackendWishlistItem[] }>("/wishlist");
  const rows = res.data?.items || [];
  return rows.map(mapToWishlistItem);
}

export async function addToWishlistApi(
  item_type: "MOVIE" | "EVENT",
  item_id: string,
): Promise<void> {
  await api.post("/wishlist", { item_type, item_id });
  window.dispatchEvent(new Event("wishlist-updated"));
}

export async function removeFromWishlistApi(
  item_type: "MOVIE" | "EVENT",
  item_id: string,
): Promise<void> {
  await api.delete(`/wishlist/${item_type}/${item_id}`);
  window.dispatchEvent(new Event("wishlist-updated"));
}

let syncInFlight: Promise<void> | null = null;

export async function syncLocalWishlistOnLogin(): Promise<void> {
  if (syncInFlight) return syncInFlight;
  const localItems = getWishlist();
  if (!localItems || localItems.length === 0) return;

  syncInFlight = (async () => {
    try {
      for (const item of localItems) {
        if (!item?.id || (item.type !== "MOVIE" && item.type !== "EVENT")) continue;
        try {
          await api.post("/wishlist", { item_type: item.type, item_id: item.id });
        } catch (err: any) {
          // Skip 404 (deleted item) or 422 (invalid id), abort on network/5xx so nothing is lost
          const status = err?.statusCode ?? err?.response?.status;
          if (status !== 404 && status !== 422) {
            throw err;
          }
        }
      }
      localStorage.removeItem("vybhz_wishlist");
      localStorage.removeItem("vyhbz_wishlist");
      window.dispatchEvent(new Event("wishlist-updated"));
    } catch {
      // Keep localStorage intact so it can retry on next login
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}
