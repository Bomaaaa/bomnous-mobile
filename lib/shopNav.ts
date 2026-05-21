import type { Product } from '@/lib/api';

/** Label shown on "Sold by" pills. */
export function getShopLabel(product: Product): string | null {
  if (product.shop_name && String(product.shop_name).trim()) {
    return String(product.shop_name).trim();
  }
  if (product.brand && String(product.brand).trim()) {
    return String(product.brand).trim();
  }
  return null;
}

/** Whether this product can link to a seller shop page. */
export function canOpenShop(product: Product): boolean {
  return (
    product.seller_id != null ||
    product.shop_id != null ||
    Boolean(getShopLabel(product))
  );
}

/**
 * Route param for /shop/[id] — prefers seller user id, falls back to shop id.
 */
export function getShopRouteId(product: Product): string | null {
  if (product.seller_id != null) return String(product.seller_id);
  if (product.shop_id != null) return String(product.shop_id);
  return null;
}
