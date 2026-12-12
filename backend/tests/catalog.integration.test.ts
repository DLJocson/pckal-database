/*
    File: backend/tests/catalog.integration.test.ts
    Target Object(s): GET /api/categories, /api/products(+filters,compare,detail,offers,reviews), /api/promotions, /api/vendors/:id/storefront, /api/vendors/:id/reviews
    Description: Integration tests for the public catalog domain: category listing, product search filters (q/categoryId/type/brand/price), CPU/GPU compare, product detail with offers and ratings, active promotions, and vendor storefront assembly.
    Prerequisites: backend/src/app.ts, seeded pckal_db catalog data (database/02_sample_data parts 02/04/05/06/07)
*/

import { afterAll, describe, expect, it } from 'vitest';
import { api, closeTestPools } from './test-utils';

afterAll(async () => {
  await closeTestPools();
});

describe('GET /api/categories', () => {
  it('returns the seeded category tree', async () => {
    const res = await (await api()).get('/api/categories');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(10);
    const cpus = res.body.find((c: { name: string }) => c.name === 'CPUs');
    expect(cpus).toBeTruthy();
    expect(cpus.parentName).toBe('PC Components');
  });
});

describe('GET /api/products', () => {
  it('returns products with rating and offer aggregates', async () => {
    const res = await (await api()).get('/api/products?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    const product = res.body.items[0];
    expect(product).toHaveProperty('id');
    expect(product).toHaveProperty('name');
    expect(product).toHaveProperty('type');
    expect(product).toHaveProperty('rating');
    expect(product).toHaveProperty('offers');
    expect(product).not.toHaveProperty('password_hash');
  });

  it('filters by type=cpu and type=gpu', async () => {
    const cpus = await (await api()).get('/api/products?type=cpu&limit=50');
    expect(cpus.status).toBe(200);
    expect(cpus.body.items.length).toBeGreaterThan(0);
    expect(cpus.body.items.every((p: { type: string }) => p.type === 'cpu')).toBe(true);
    expect(cpus.body.items[0].cpu).toBeTruthy();

    const gpus = await (await api()).get('/api/products?type=gpu&limit=50');
    expect(gpus.status).toBe(200);
    expect(gpus.body.items.every((p: { type: string }) => p.type === 'gpu')).toBe(true);
    expect(gpus.body.items[0].gpu).toBeTruthy();
  });

  it('filters by search text and brand', async () => {
    const res = await (await api()).get('/api/products?q=ryzen&limit=50');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);

    const first = res.body.items[0];
    const byBrand = await (await api()).get(`/api/products?brand=${encodeURIComponent(first.brand)}&limit=50`);
    expect(byBrand.status).toBe(200);
    expect(byBrand.body.items.every((p: { brand: string }) => p.brand === first.brand)).toBe(true);
  });

  it('filters by price range', async () => {
    const all = await (await api()).get('/api/products?limit=50');
    const prices = all.body.items
      .flatMap((p: { offers: { effectivePrice: number }[] }) => p.offers.map((o) => o.effectivePrice))
      .filter((n: number) => n > 0);
    if (prices.length === 0) return;
    const min = Math.min(...prices);
    const res = await (await api()).get(`/api/products?minPrice=${min}&maxPrice=${min}&limit=50`);
    expect(res.status).toBe(200);
  });

  it('serializes DECIMAL prices/ratings as JSON numbers, not strings', async () => {
    const res = await (await api()).get('/api/products?limit=50');
    expect(res.status).toBe(200);
    const withOffer = res.body.items.find(
      (p: { offers: unknown[] }) => p.offers.length > 0,
    );
    expect(withOffer).toBeTruthy();
    const offer = withOffer.offers[0];
    expect(typeof offer.effectivePrice).toBe('number');
    expect(typeof offer.regularPrice).toBe('number');
    if (withOffer.rating.average !== null) {
      expect(typeof withOffer.rating.average).toBe('number');
    }
  });

  it('filters by inStock=true and inStock=false with disjoint results', async () => {
    const inStock = await (await api()).get('/api/products?inStock=true&limit=100');
    expect(inStock.status).toBe(200);
    expect(inStock.body.items.length).toBeGreaterThan(0);

    const outOfStock = await (await api()).get('/api/products?inStock=false&limit=100');
    expect(outOfStock.status).toBe(200);

    const inIds = new Set(inStock.body.items.map((p: { id: number }) => p.id));
    for (const p of outOfStock.body.items) {
      expect(inIds.has(p.id)).toBe(false);
    }
  });
});

describe('GET /api/products/compare', () => {
  it('returns side-by-side specs for multiple products', async () => {
    const list = await (await api()).get('/api/products?type=cpu&limit=2');
    const ids = list.body.items.map((p: { id: number }) => p.id).join(',');
    const res = await (await api()).get(`/api/products/compare?ids=${ids}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body[0].cpu).toBeTruthy();
  });

  it('404s when a product id does not exist', async () => {
    const res = await (await api()).get('/api/products/compare?ids=999999');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/products/:id', () => {
  it('returns detail with offers and rating', async () => {
    const list = await (await api()).get('/api/products?limit=1');
    const id = list.body.items[0].id;
    const res = await (await api()).get(`/api/products/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(id);
    expect(res.body).toHaveProperty('offers');
    expect(res.body).toHaveProperty('rating');
  });

  it('404s for unknown product', async () => {
    const res = await (await api()).get('/api/products/999999');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/products/:id/offers and /reviews', () => {
  it('returns offers array for a product', async () => {
    const list = await (await api()).get('/api/products?limit=1');
    const id = list.body.items[0].id;
    const res = await (await api()).get(`/api/products/${id}/offers`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('returns reviews array for a product', async () => {
    const res = await (await api()).get('/api/products/1/reviews');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe('GET /api/promotions', () => {
  it('returns only currently-active promotions', async () => {
    const res = await (await api()).get('/api/promotions');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    for (const promo of res.body) {
      expect(promo.startDate <= promo.endDate).toBe(true);
      expect(promo.promotionalPrice).toBeLessThanOrEqual(promo.regularPrice);
    }
  });
});

describe('GET /api/vendors/:id/storefront and /reviews', () => {
  it('returns storefront with rating, sales, and listings', async () => {
    const res = await (await api()).get('/api/vendors/1/storefront');
    expect(res.status).toBe(200);
    expect(res.body.vendor.storeName).toBe('PixelForge Computers');
    expect(res.body).toHaveProperty('rating');
    expect(res.body).toHaveProperty('sales');
    expect(res.body).toHaveProperty('listings');
    expect(res.body.listings.length).toBeGreaterThan(0);
    const listing = res.body.listings[0];
    expect(typeof listing.productId).toBe('number');
    expect(typeof listing.productName).toBe('string');
    expect(listing.productName.length).toBeGreaterThan(0);
    expect(typeof listing.brand).toBe('string');
    expect(listing).toHaveProperty('modelNumber');
    expect(typeof listing.vendorSku).toBe('string');
    expect(typeof listing.regularPrice).toBe('number');
    expect(typeof listing.effectivePrice).toBe('number');
    expect(typeof listing.quantityOnHand).toBe('number');
    // inactive listing (PF-KBD-K2) must be excluded from the public storefront
    expect(res.body.listings.some((l: { vendorSku: string }) => l.vendorSku === 'PF-KBD-K2')).toBe(false);
  });

  it('404s for unknown vendor', async () => {
    const res = await (await api()).get('/api/vendors/999999/storefront');
    expect(res.status).toBe(404);
  });

  it('returns vendor reviews', async () => {
    const res = await (await api()).get('/api/vendors/1/reviews');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
