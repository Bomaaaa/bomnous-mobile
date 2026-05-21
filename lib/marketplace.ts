/** Shared North Cyprus marketplace constants (aligned with bomnousshop.vercel.app). */

export const NC_CITIES = [
  'Lefkoşa',
  'Girne',
  'Gazimağusa',
  'Güzelyurt',
  'İskele',
] as const;

export const SHOP_CATEGORY_OPTIONS = [
  "Women's Fashion",
  "Men's Fashion",
  "Children's Fashion",
  'Accessories',
  'African & Cultural Fashion',
] as const;

export type NcCity = (typeof NC_CITIES)[number];
