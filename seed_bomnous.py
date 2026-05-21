#!/usr/bin/env python3
"""
seed_bomnous.py — Grad backend seed script
Clears old products and seeds high-quality North Cyprus fashion data.

Usage:
  python3 seed_bomnous.py

Requires: requests  (pip install requests)
"""

import os
import sys
import json
import time
import requests

# ---------------------------------------------------------------------------
# CONFIG — override via environment variables or edit below
# ---------------------------------------------------------------------------
API = os.getenv("BOMNOUS_API", "https://bomnous-grad-backend-production.up.railway.app")

# Admin / seed seller credentials. Change these or set via env vars.
SEED_EMAIL    = os.getenv("SEED_EMAIL",    "seedseller@bomnous.com")
SEED_PASSWORD = os.getenv("SEED_PASSWORD", "Bomnous2026!")
SEED_USERNAME = os.getenv("SEED_USERNAME", "bomnous_seed")

# ---------------------------------------------------------------------------
# SHOP DATA — 5 North Cyprus fashion boutiques
# ---------------------------------------------------------------------------
SHOPS = [
    {
        "name": "Nicosia Luxe",
        "location": "Nicosia",
        "description": "High-end fashion boutique in the heart of old Nicosia.",
        "whatsapp": "+90 548 555 0001",
        "categories": ["women", "accessories"],
    },
    {
        "name": "Kyrenia Couture",
        "location": "Kyrenia",
        "description": "Contemporary styles by the sea — Kyrenia's favourite fashion destination.",
        "whatsapp": "+90 548 555 0002",
        "categories": ["women", "men"],
    },
    {
        "name": "Famagusta Thread",
        "location": "Famagusta",
        "description": "Artisan-crafted fashion with Mediterranean flair.",
        "whatsapp": "+90 548 555 0003",
        "categories": ["men", "children"],
    },
    {
        "name": "Bellapais Gems",
        "location": "Kyrenia",
        "description": "Handcrafted jewellery and accessories inspired by North Cyprus heritage.",
        "whatsapp": "+90 548 555 0004",
        "categories": ["accessories", "bags"],
    },
    {
        "name": "Morphou Style",
        "location": "Morphou",
        "description": "Affordable everyday fashion for the whole family.",
        "whatsapp": "+90 548 555 0005",
        "categories": ["women", "men", "children", "shoes"],
    },
]

# ---------------------------------------------------------------------------
# PRODUCT DATA — 30 items with matching Unsplash images
# ---------------------------------------------------------------------------
PRODUCTS = [
    # ── WOMEN ──────────────────────────────────────────────────────────────
    {
        "name": "Ivory Linen Maxi Dress",
        "price": 1250,
        "category": "women",
        "description": "Breathable linen maxi dress with a relaxed silhouette — perfect for warm Mediterranean evenings. Features side pockets and an adjustable waist tie.",
        "image_url": "https://images.unsplash.com/photo-1583744946564-b52ac1c389c8?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Floral Silk Midi Dress",
        "price": 1890,
        "category": "women",
        "description": "Flowy silk-feel midi dress in a bold botanical print. A wardrobe staple from beach lunches to rooftop dinners in Kyrenia.",
        "image_url": "https://images.unsplash.com/photo-1515372602134-41d466e4e95a?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Oversized Linen Blazer",
        "price": 2100,
        "category": "women",
        "description": "Tailored-yet-relaxed oversized blazer in natural linen. Pairs beautifully over a simple tee or a summer dress for effortless North Cyprus style.",
        "image_url": "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "White Cotton Broderie Blouse",
        "price": 750,
        "category": "women",
        "description": "Delicate broderie anglaise blouse in crisp white cotton. Light, feminine, and versatile — from the old city streets to the beach promenade.",
        "image_url": "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Emerald Wrap Midi Skirt",
        "price": 950,
        "category": "women",
        "description": "Deep emerald wrap skirt with a flowing midi length. The adjustable tie waist fits all silhouettes, and the vibrant colour pops against the Cyprus sun.",
        "image_url": "https://images.unsplash.com/photo-1509631927661-5f54e36d93e9?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Ribbed Knit Co-ord Set",
        "price": 1650,
        "category": "women",
        "description": "Matching ribbed knit crop top and wide-leg trouser set in warm camel. Minimalist, modern, and ideal for cooler evenings in Nicosia.",
        "image_url": "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Cobalt Blue Sundress",
        "price": 880,
        "category": "women",
        "description": "Vibrant cobalt blue sundress with thin spaghetti straps and a tiered skirt. Made for golden-hour walks along the Kyrenia harbour.",
        "image_url": "https://images.unsplash.com/photo-1614251906399-158abb12d685?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Black Wide-Leg Trousers",
        "price": 1100,
        "category": "women",
        "description": "Sleek wide-leg trousers in soft crepe fabric. High-waisted for a flattering silhouette — dress up with heels or down with white trainers.",
        "image_url": "https://images.unsplash.com/photo-1490481122913-a7c5d9c2f788?w=800&q=80&auto=format&fit=crop",
    },

    # ── MEN ────────────────────────────────────────────────────────────────
    {
        "name": "Classic Slim Linen Suit",
        "price": 4500,
        "category": "men",
        "description": "Two-piece slim-cut linen suit in pale oatmeal — the quintessential warm-weather suit. Unlined for breathability during long North Cyprus summers.",
        "image_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "White Oxford Button-Down Shirt",
        "price": 680,
        "category": "men",
        "description": "Crisp white Oxford shirt in 100% cotton. A cornerstone of any man's wardrobe — pair with chinos for smart-casual or with a suit for formal occasions.",
        "image_url": "https://images.unsplash.com/photo-1469334031814-7a5d9b67ba91?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Navy Slim-Fit Chinos",
        "price": 890,
        "category": "men",
        "description": "Classic slim-fit chinos in deep navy. Versatile, well-constructed, and comfortable enough for a full day exploring the Famagusta old city.",
        "image_url": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Striped Breton Tee",
        "price": 450,
        "category": "men",
        "description": "A timeless Breton-stripe tee in navy and white. Lightweight cotton, relaxed fit — the perfect top for a sunny day by the Mediterranean.",
        "image_url": "https://images.unsplash.com/photo-1574180566232-aaad1b5b8450?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Caramel Leather Belt",
        "price": 380,
        "category": "men",
        "description": "Full-grain leather belt in warm caramel with a brushed gold pin buckle. Handcrafted by Nicosia artisans for lasting quality.",
        "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Earth-Tone Cargo Shorts",
        "price": 620,
        "category": "men",
        "description": "Relaxed cargo shorts in earthy olive twill. Six pockets, drawstring waist, and a mid-thigh length — built for adventures from Bellapais to the beach.",
        "image_url": "https://images.unsplash.com/photo-1565084888279-aca607bb4a59?w=800&q=80&auto=format&fit=crop",
    },

    # ── ACCESSORIES ────────────────────────────────────────────────────────
    {
        "name": "Gold Plated Chain Necklace",
        "price": 1350,
        "category": "accessories",
        "description": "Delicate 18k gold-plated chain necklace with a dainty pendant. Handcrafted in Cyprus — timeless enough to wear every day, special enough for occasions.",
        "image_url": "https://images.unsplash.com/photo-1611085583191-a3b181a88401?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Hammered Silver Hoop Earrings",
        "price": 820,
        "category": "accessories",
        "description": "Hand-hammered sterling silver hoop earrings with a subtle oxidised finish. A modern take on Mediterranean jewellery craft.",
        "image_url": "https://images.unsplash.com/photo-1599643478518-9cf0f7f3b3f1?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Layered Beaded Bracelet Set",
        "price": 550,
        "category": "accessories",
        "description": "Set of three stackable bracelets — natural turquoise, gold seed beads, and twisted silver — inspired by North Cyprus coastal gems.",
        "image_url": "https://images.unsplash.com/photo-1535268244-21577de72640?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Tortoiseshell Oversized Sunglasses",
        "price": 990,
        "category": "accessories",
        "description": "Oversized square-frame sunglasses in warm tortoiseshell acetate with UV400 lenses. A classic statement piece for the sunny North Cyprus lifestyle.",
        "image_url": "https://images.unsplash.com/photo-1508296000-42fb3b3d3bce?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Cashmere Blend Scarf",
        "price": 1480,
        "category": "accessories",
        "description": "Luxuriously soft cashmere-blend scarf in ivory and gold check. Essential for cooler North Cyprus evenings and mountain drives through Kyrenia range.",
        "image_url": "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Rose Gold Minimalist Watch",
        "price": 2800,
        "category": "accessories",
        "description": "Slim minimalist watch with a brushed rose gold case and mesh bracelet. Swiss quartz movement, 5 ATM water resistance — elegance that keeps time.",
        "image_url": "https://images.unsplash.com/photo-1524592094714-0f0654e359dd?w=800&q=80&auto=format&fit=crop",
    },

    # ── BAGS ───────────────────────────────────────────────────────────────
    {
        "name": "Tan Structured Leather Tote",
        "price": 3200,
        "category": "bags",
        "description": "Vegetable-tanned structured leather tote in warm tan. Spacious enough for a full day out, with a zip interior pocket and gold hardware.",
        "image_url": "https://images.unsplash.com/photo-1548036161-cb5c9e5a7c39?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Woven Raffia Bucket Bag",
        "price": 1200,
        "category": "bags",
        "description": "Handwoven raffia bucket bag with leather trim and drawstring closure. A perfect beach-to-bar companion for North Cyprus summers.",
        "image_url": "https://images.unsplash.com/photo-1587789202069-f57aa5e1a3df?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Black Mini Crossbody Bag",
        "price": 980,
        "category": "bags",
        "description": "Compact crossbody bag in smooth black leather with a twist-lock clasp and adjustable gold-chain strap. Carry the essentials in style.",
        "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Cream Canvas Weekend Bag",
        "price": 1650,
        "category": "bags",
        "description": "Roomy weekend bag in heavy-duty cream canvas with leather handles and a waterproof base. Ideal for overnight trips to Famagusta.",
        "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80&auto=format&fit=crop",
    },

    # ── SHOES ──────────────────────────────────────────────────────────────
    {
        "name": "White Leather Trainers",
        "price": 1750,
        "category": "shoes",
        "description": "Clean white leather low-top trainers with a cushioned sole and minimal branding. The everyday sneaker for North Cyprus streets and cobbled alleys.",
        "image_url": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Tan Leather Sandals",
        "price": 1190,
        "category": "shoes",
        "description": "Hand-stitched leather sandals in sun-warmed tan with adjustable ankle strap and a cushioned footbed. Mediterranean craftsmanship at its best.",
        "image_url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Black Chunky Platform Boots",
        "price": 2450,
        "category": "shoes",
        "description": "Chunky platform ankle boots in matte black leather with a 6 cm sole. A bold statement piece that adds edge to any look in Nicosia's winter season.",
        "image_url": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Canvas Slip-On Espadrilles",
        "price": 680,
        "category": "shoes",
        "description": "Classic navy canvas espadrilles with a jute-wrapped sole. Lightweight and breathable — the signature summer shoe of the Mediterranean.",
        "image_url": "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80&auto=format&fit=crop",
    },

    # ── CHILDREN ───────────────────────────────────────────────────────────
    {
        "name": "Kids Cotton Dungarees",
        "price": 580,
        "category": "children",
        "description": "Durable denim dungarees for active kids ages 2–8. Adjustable straps, reinforced knees, and enough pocket room for beach treasures.",
        "image_url": "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800&q=80&auto=format&fit=crop",
    },
    {
        "name": "Floral Smocked Sun Dress (Kids)",
        "price": 490,
        "category": "children",
        "description": "Sweet smocked sundress for girls ages 3–10 in a bright floral print. Lightweight cotton, lined bodice, and a full-circle skirt perfect for twirling.",
        "image_url": "https://images.unsplash.com/photo-1471286174890-9c112ffca5b4?w=800&q=80&auto=format&fit=crop",
    },
]

# ---------------------------------------------------------------------------
# HELPERS
# ---------------------------------------------------------------------------

def post(path, data=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(f"{API}{path}", json=data, headers=headers, timeout=20)
    return r

def get(path, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.get(f"{API}{path}", headers=headers, timeout=20)
    return r

def delete(path, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.delete(f"{API}{path}", headers=headers, timeout=20)
    return r

def step(msg):
    print(f"\n{'─'*60}")
    print(f"  {msg}")
    print(f"{'─'*60}")

# ---------------------------------------------------------------------------
# MAIN
# ---------------------------------------------------------------------------

def main():
    print(f"\n🌍  Bomnous Seed Script — targeting {API}\n")

    # ── Step 1: Register or login as seed seller ───────────────────────────
    step("1 / 5  Authenticating seed seller account")
    token = None

    r = post("/auth/register", {
        "username": SEED_USERNAME,
        "email": SEED_EMAIL,
        "password": SEED_PASSWORD,
        "role": "seller",
    })
    if r.status_code in (200, 201):
        data = r.json()
        token = data.get("access_token")
        print(f"  ✅  Registered new seller: {SEED_EMAIL}")
    elif r.status_code in (400, 409):
        print(f"  ℹ️   Account exists — logging in instead")
    else:
        print(f"  ⚠️   Register returned {r.status_code}: {r.text[:200]}")

    if not token:
        r = post("/auth/login", {"email": SEED_EMAIL, "password": SEED_PASSWORD})
        if r.status_code == 200:
            token = r.json().get("access_token")
            print(f"  ✅  Logged in: {SEED_EMAIL}")
        else:
            print(f"  ❌  Login failed ({r.status_code}): {r.text[:300]}")
            sys.exit(1)

    if not token:
        print("  ❌  No token received — aborting.")
        sys.exit(1)

    # ── Step 2: Upgrade to seller if needed ───────────────────────────────
    step("2 / 5  Ensuring seller role")
    r = requests.put(f"{API}/auth/upgrade-to-seller",
                     headers={"Authorization": f"Bearer {token}"}, timeout=20)
    if r.status_code in (200, 201):
        print("  ✅  Upgraded to seller")
    else:
        print(f"  ℹ️   upgrade-to-seller: {r.status_code} (may already be seller)")

    # ── Step 3: Create shop ───────────────────────────────────────────────
    step("3 / 5  Creating shop")
    shop_id = None

    # Check for existing shop
    r = get("/shops/my", token)
    if r.status_code == 200:
        shop_id = r.json().get("id")
        print(f"  ℹ️   Shop already exists (id={shop_id})")

    if not shop_id:
        shop_data = SHOPS[0]  # Nicosia Luxe
        for path in ["/shops/", "/shops/create"]:
            r = post(path, shop_data, token)
            if r.status_code in (200, 201):
                shop_id = r.json().get("id")
                print(f"  ✅  Created shop '{shop_data['name']}' (id={shop_id})")
                break
            print(f"  ⚠️   {path} → {r.status_code}: {r.text[:120]}")

    if not shop_id:
        print("  ❌  Could not create shop — aborting.")
        sys.exit(1)

    # ── Step 4: Clear old products ────────────────────────────────────────
    step("4 / 5  Clearing existing seed products")
    r = get("/api/products/my-products", token)
    if r.status_code == 200:
        old = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
        print(f"  Found {len(old)} existing products — deleting…")
        deleted = 0
        for p in old:
            pid = p.get("id")
            if pid:
                dr = delete(f"/api/products/{pid}", token)
                if dr.status_code in (200, 204):
                    deleted += 1
                time.sleep(0.05)  # be polite to Railway
        print(f"  ✅  Deleted {deleted} products")
    else:
        print(f"  ℹ️   Could not fetch products ({r.status_code}) — skipping clear")

    # ── Step 5: Seed all products ─────────────────────────────────────────
    step(f"5 / 5  Seeding {len(PRODUCTS)} products")
    created = 0
    failed = 0
    for i, p in enumerate(PRODUCTS, 1):
        payload = {
            **p,
            "stock": 10,
            "shop_id": shop_id,
        }
        r = post("/api/products/", payload, token)
        if r.status_code in (200, 201):
            created += 1
            print(f"  [{i:02d}/{len(PRODUCTS)}] ✅  {p['name']}")
        else:
            failed += 1
            print(f"  [{i:02d}/{len(PRODUCTS)}] ❌  {p['name']} → {r.status_code}: {r.text[:120]}")
        time.sleep(0.1)  # rate-limit friendly

    # ── Summary ───────────────────────────────────────────────────────────
    print(f"\n{'='*60}")
    print(f"  Seed complete — {created} created, {failed} failed")
    print(f"  Backend: {API}")
    print(f"{'='*60}\n")

if __name__ == "__main__":
    main()
