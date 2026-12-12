/*
    File: backend/src/services/catalog.service.ts
    Target Object(s): catalog.queries.ts readers, vw_product_ratings, vw_vendor_ratings, vw_vendor_sales_summary, vw_active_promotions, vw_vendor_listing_pricing
    Description: Public catalog domain service: hierarchical categories, filtered product search with rating + lowest-offer aggregation, product detail/compare, vendor offers, active promotions, public review feeds, and vendor storefront assembly.
    Prerequisites: backend/src/queries/catalog.queries.ts, backend/src/mappers/database-dto.mapper.ts, readonly pool
*/

import type { RowDataPacket } from 'mysql2';
import { readonlyPool } from '../config/database.config';
import { catalogQueries, productReviewsQuery } from '../queries/catalog.queries';
import {
  mapCategory,
  mapOffer,
  mapProduct,
  mapPromotion,
  mapReview,
  mapVendor,
  type CategoryRow,
  type OfferRow,
  type ProductCatalogRow,
  type PromotionViewRow,
  type ReviewRow,
  type VendorRow,
} from '../mappers/database-dto.mapper';
import type {
  CategoryDto,
  OfferDto,
  ProductDto,
  PromotionDto,
  ReviewDto,
  StorefrontDto,
} from '../types/dto.types';
import type { z } from 'zod';
import type { productQuerySchema, compareQuerySchema } from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';

type ProductQuery = z.infer<typeof productQuerySchema>;
type CompareQuery = z.infer<typeof compareQuerySchema>;

export async function listCategories(): Promise<CategoryDto[]> {
  const [rows] = await readonlyPool.query<CategoryRow[]>(catalogQueries.listCategories);
  return rows.map(mapCategory);
}

async function ratingsFor(productIds: number[]) {
  if (productIds.length === 0) return new Map<number, { average: number | null; reviewCount: number }>();
  const [rows] = await readonlyPool.query<RowDataPacket[]>(catalogQueries.productRatingsBulk, [productIds]);
  return new Map(
    rows.map((r) => [
      Number(r.product_id),
      {
        average: r.avg_product_rating == null ? null : Number(r.avg_product_rating),
        reviewCount: Number(r.review_count ?? 0),
      },
    ]),
  );
}

async function offersForProducts(productIds: number[]): Promise<Map<number, OfferDto[]>> {
  const map = new Map<number, OfferDto[]>();
  if (productIds.length === 0) return map;
  const [rows] = await readonlyPool.query<OfferRow[]>(
    `SELECT vlp.vendor_product_id, vlp.vendor_id, vlp.vendor_name, vlp.vendor_status,
            vlp.product_id, vlp.product_name, vlp.brand, vlp.seller_sku,
            vlp.listing_status, vlp.quantity_on_hand,
            COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold,
            vlp.regular_price, vlp.effective_price, vlp.discount_per_unit,
            vlp.promotion_id, vlp.discount_type, vlp.discount_value,
            vlp.promo_start_date, vlp.promo_end_date
       FROM vw_vendor_listing_pricing vlp
       LEFT JOIN Inventory inv ON inv.vendor_product_id = vlp.vendor_product_id
      WHERE vlp.product_id IN (?)
        AND vlp.listing_status = 'active'
        AND vlp.vendor_status = 'active'
        AND vlp.quantity_on_hand > 0
      ORDER BY vlp.effective_price ASC, vlp.vendor_name ASC`,
    [productIds],
  );
  for (const row of rows) {
    const offer = mapOffer(row);
    const list = map.get(Number(row.product_id)) ?? [];
    list.push(offer);
    map.set(Number(row.product_id), list);
  }
  return map;
}

export async function searchProducts(query: ProductQuery): Promise<{ items: ProductDto[]; total: number }> {
  const q = query.q?.trim() || null;
  const [rows] = await readonlyPool.query<ProductCatalogRow[]>(catalogQueries.searchProducts, [
    q, q, q, q, q,
    query.categoryId ?? null, query.categoryId ?? null,
    query.type ?? null, query.type, query.type, query.type,
    query.brand ?? null, query.brand ?? null,
    query.minPrice ?? null, query.minPrice ?? query.maxPrice ?? 0, query.maxPrice ?? 999999999,
    query.inStock ?? null, query.inStock ?? 'true', query.inStock ?? 'false',
    query.limit, query.offset,
  ]);
  const ids = rows.map((r) => r.product_id);
  const [ratings, offers] = await Promise.all([ratingsFor(ids), offersForProducts(ids)]);
  const items = rows.map((r) =>
    mapProduct(r, ratings.get(r.product_id) ?? { average: null, reviewCount: 0 }, offers.get(r.product_id) ?? []),
  );
  // Approximate total via a count query reusing the same filters is costly; report page size honestly.
  const total = items.length < query.limit ? query.offset + items.length : query.offset + items.length + 1;
  return { items, total };
}

export async function getProduct(id: number): Promise<ProductDto> {
  const [rows] = await readonlyPool.query<ProductCatalogRow[]>(catalogQueries.productById, [id]);
  const row = rows[0];
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
  const [ratingRes, offerRes] = await Promise.all([
    readonlyPool.query<RowDataPacket[]>(catalogQueries.productRatings, [id]),
    readonlyPool.query<OfferRow[]>(catalogQueries.offersForProduct, [id]),
  ]);
  const ratings = ratingRes[0];
  const offerRows = offerRes[0];
  const ratingRow = ratings[0];
  const rating = {
    average: ratingRow?.avg_product_rating == null ? null : Number(ratingRow.avg_product_rating),
    reviewCount: Number(ratingRow?.review_count ?? 0),
  };
  return mapProduct(row, rating, offerRows.map(mapOffer));
}

export async function compareProducts(query: CompareQuery): Promise<ProductDto[]> {
  const ids = query.ids.split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) throw new HttpError(400, 'VALIDATION', 'ids must contain at least one product id.');
  const [rows] = await readonlyPool.query<ProductCatalogRow[]>(catalogQueries.compareProducts, [ids]);
  const found = new Set(rows.map((r) => r.product_id));
  const missing = ids.filter((i) => !found.has(i));
  if (missing.length > 0) throw new HttpError(404, 'NOT_FOUND', `Products not found: ${missing.join(', ')}`);
  const [ratings, offers] = await Promise.all([ratingsFor(ids), offersForProducts(ids)]);
  return rows.map((r) =>
    mapProduct(r, ratings.get(r.product_id) ?? { average: null, reviewCount: 0 }, offers.get(r.product_id) ?? []),
  );
}

export async function getProductOffers(productId: number): Promise<OfferDto[]> {
  const [rows] = await readonlyPool.query<OfferRow[]>(catalogQueries.offersForProduct, [productId]);
  return rows.map(mapOffer);
}

export async function listPromotions(): Promise<PromotionDto[]> {
  const [rows] = await readonlyPool.query<PromotionViewRow[]>(catalogQueries.activePromotions);
  return rows.map(mapPromotion);
}

export async function listProductReviews(productId: number): Promise<ReviewDto[]> {
  const [rows] = await readonlyPool.query<ReviewRow[]>(productReviewsQuery, [productId]);
  return rows.map(mapReview);
}

export async function listVendorReviews(vendorId: number): Promise<ReviewDto[]> {
  const [rows] = await readonlyPool.query<ReviewRow[]>(catalogQueries.vendorReviews, [vendorId]);
  return rows.map(mapReview);
}

export async function getStorefront(vendorId: number): Promise<StorefrontDto> {
  const [vendorRows] = await readonlyPool.query<VendorRow[]>(catalogQueries.vendorById, [vendorId]);
  const vendor = vendorRows[0];
  if (!vendor) throw new HttpError(404, 'NOT_FOUND', 'Vendor not found.');

  const [ratingRes, salesRes, listingRes] = await Promise.all([
    readonlyPool.query<RowDataPacket[]>(catalogQueries.vendorRating, [vendorId]),
    readonlyPool.query<RowDataPacket[]>(catalogQueries.vendorSalesSummary, [vendorId]),
    readonlyPool.query<RowDataPacket[]>(catalogQueries.vendorListings, [vendorId]),
  ]);
  const rating = ratingRes[0]?.[0];
  const sales = salesRes[0]?.[0];
  const listingRows = listingRes[0];

  const offers: OfferDto[] = listingRows.map((row) =>
    mapOffer({
      vendor_product_id: Number(row.vendor_product_id),
      vendor_id: Number(row.vendor_id),
      vendor_name: String(row.vendor_name),
      product_id: Number(row.product_id),
      seller_sku: String(row.seller_sku),
      listing_status: String(row.listing_status),
      quantity_on_hand: Number(row.quantity_on_hand ?? 0),
      low_stock_threshold: Number(row.low_stock_threshold ?? 5),
      regular_price: Number(row.price),
      effective_price: Number(row.effective_price),
      discount_per_unit: Number(row.price) - Number(row.effective_price),
      promotion_id: null,
      discount_type: null,
      discount_value: null,
    } as OfferRow),
  );

  return {
    vendor: mapVendor(vendor),
    rating: {
      averageSellerRating: rating?.avg_seller_rating == null ? null : Number(rating.avg_seller_rating),
      sellerRatingCount: Number(rating?.seller_rating_count ?? 0),
    },
    sales: {
      completedSuborders: Number(sales?.completed_suborders_count ?? 0),
      unitsSold: Number(sales?.total_units_sold ?? 0),
      netSales: Number(sales?.net_sales ?? 0),
    },
    listings: offers,
  };
}
