/*
    File: backend/src/services/vendor.service.ts
    Target Object(s): Vendors, Vendor_Products, Inventory, Inventory_Transactions, Promotions, Vendor_Orders, Shipments; sp_adjust_inventory, sp_update_vendor_order_status; vw_low_stock_inventory, vw_vendor_sales_summary, vw_vendor_ratings
    Description: Vendor workspace service scoped strictly by Vendors.user_id. Covers storefront profile edits, listing CRUD with transactional inventory creation, inventory adjustments via sp_adjust_inventory, order fulfillment via the 4-parameter sp_update_vendor_order_status, promotion CRUD, and the sales/low-stock dashboard summary.
    Prerequisites: backend/src/queries/vendor.queries.ts + orders.queries.ts, vendorPool (pckal_vendor_mgr privileges)
*/

import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { vendorPool } from '../config/database.config';
import { vendorQueries } from '../queries/vendor.queries';
import { ordersQueries } from '../queries/orders.queries';
import {
  mapInventoryTransaction,
  mapOrderItem,
  mapVendor,
  mapVendorListing,
  mapVendorOrder,
  mapVendorPromotion,
  type InventoryTxnRow,
  type VendorListingRow,
  type VendorOrderRow,
  type VendorPromotionRow,
} from '../mappers/database-dto.mapper';
import type {
  InventoryTransactionDto,
  VendorListingDto,
  VendorOrderDto,
  VendorProfileDto,
  VendorPromotionDto,
  VendorSalesSummaryDto,
} from '../types/dto.types';
import type { z } from 'zod';
import type {
  inventoryAdjustSchema,
  listingPatchSchema,
  listingSchema,
  promotionPatchSchema,
  promotionSchema,
  shipmentPatchSchema,
  vendorOrderStatusSchema,
  vendorProfileSchema,
} from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';

type VendorProfileInput = z.infer<typeof vendorProfileSchema>;
type ListingInput = z.infer<typeof listingSchema>;
type ListingPatch = z.infer<typeof listingPatchSchema>;
type InventoryAdjust = z.infer<typeof inventoryAdjustSchema>;
type VendorOrderStatus = z.infer<typeof vendorOrderStatusSchema>;
type ShipmentPatch = z.infer<typeof shipmentPatchSchema>;
type PromotionInput = z.infer<typeof promotionSchema>;
type PromotionPatch = z.infer<typeof promotionPatchSchema>;

interface VendorRowDb extends RowDataPacket {
  vendor_id: number;
  user_id: number;
  store_name: string;
  store_description: string | null;
  business_address: string | null;
  contact_number: string | null;
  account_status: string;
  created_at: Date | string;
}

export async function getMyVendor(userId: number): Promise<VendorProfileDto> {
  const vendor = await requireVendor(userId);
  return mapVendor(vendor);
}

async function requireVendor(userId: number): Promise<VendorRowDb> {
  const [rows] = await vendorPool.query<VendorRowDb[]>(vendorQueries.vendorByUserId, [userId]);
  const vendor = rows[0];
  if (!vendor) throw new HttpError(404, 'NOT_FOUND', 'No vendor account is linked to this user.');
  if (vendor.account_status !== 'active') {
    throw new HttpError(403, 'VENDOR_INACTIVE', 'This vendor storefront is not active.');
  }
  return vendor;
}

export async function updateMyVendor(userId: number, input: VendorProfileInput): Promise<VendorProfileDto> {
  const vendor = await requireVendor(userId);
  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.storeName !== undefined) {
    sets.push('store_name = ?');
    params.push(input.storeName);
  }
  if (input.description !== undefined) {
    sets.push('store_description = ?');
    params.push(input.description);
  }
  if (input.address !== undefined) {
    sets.push('business_address = ?');
    params.push(input.address);
  }
  if (input.phone !== undefined) {
    sets.push('contact_number = ?');
    params.push(input.phone);
  }
  if (sets.length > 0) {
    params.push(vendor.vendor_id);
    await vendorPool.query(`UPDATE Vendors SET ${sets.join(', ')} WHERE vendor_id = ?`, params);
  }
  return getMyVendor(userId);
}

// ---------- Listings ----------

export async function listListings(userId: number): Promise<VendorListingDto[]> {
  const vendor = await requireVendor(userId);
  const [rows] = await vendorPool.query<VendorListingRow[]>(vendorQueries.listings, [vendor.vendor_id]);
  return rows.map(mapVendorListing);
}

export async function createListing(userId: number, input: ListingInput): Promise<VendorListingDto> {
  const vendor = await requireVendor(userId);
  const conn = await vendorPool.getConnection();
  let vendorProductId: number;
  const initialQty = input.quantityOnHand ?? 0;
  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(vendorQueries.insertListing, [
      vendor.vendor_id,
      input.productId,
      input.vendorSku,
      input.price,
      input.status ?? 'active',
    ]);
    vendorProductId = result.insertId;
    // Start Inventory at 0 and record initial stock through sp_adjust_inventory
    // so Inventory.quantity_on_hand always reconciles with Inventory_Transactions.
    await conn.query(vendorQueries.insertInventory, [
      vendorProductId,
      0,
      input.lowStockThreshold ?? 5,
    ]);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }

  if (initialQty > 0) {
    await vendorPool.query(vendorQueries.adjustInventoryCall, [
      vendorProductId,
      'restock',
      initialQty,
      'Initial stock',
    ]);
  }

  const [rows] = await vendorPool.query<VendorListingRow[]>(
    `SELECT vp.vendor_product_id, vp.product_id, p.product_name, p.brand,
            p.model_number, p.variant, c.category_name, vp.seller_sku, vp.price,
            vp.listing_status, vp.listed_at,
            COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
            COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold
       FROM Vendor_Products vp
       JOIN Products p ON p.product_id = vp.product_id
       JOIN Categories c ON c.category_id = p.category_id
       LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
      WHERE vp.vendor_product_id = ?`,
    [vendorProductId],
  );
  return mapVendorListing(rows[0]);
}

export async function updateListing(userId: number, vendorProductId: number, input: ListingPatch): Promise<VendorListingDto> {
  const vendor = await requireVendor(userId);
  const conn = await vendorPool.getConnection();
  let stockDelta = 0;
  try {
    await conn.beginTransaction();
    const [existingRows] = await conn.query<RowDataPacket[]>(
      `SELECT vendor_product_id, vendor_id FROM Vendor_Products WHERE vendor_product_id = ? FOR UPDATE`,
      [vendorProductId],
    );
    const existing = existingRows[0];
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
    if (Number(existing.vendor_id) !== vendor.vendor_id) {
      throw new HttpError(403, 'FORBIDDEN', 'Listing belongs to another vendor.');
    }

    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.productId !== undefined) { sets.push('product_id = ?'); params.push(input.productId); }
    if (input.vendorSku !== undefined) { sets.push('seller_sku = ?'); params.push(input.vendorSku); }
    if (input.price !== undefined) { sets.push('price = ?'); params.push(input.price); }
    if (input.status !== undefined) { sets.push('listing_status = ?'); params.push(input.status); }
    if (sets.length > 0) {
      params.push(vendorProductId);
      await conn.query(`UPDATE Vendor_Products SET ${sets.join(', ')} WHERE vendor_product_id = ?`, params);
    }

    if (input.lowStockThreshold !== undefined) {
      await conn.query(
        `UPDATE Inventory SET low_stock_threshold = ? WHERE vendor_product_id = ?`,
        [input.lowStockThreshold, vendorProductId],
      );
    }

    if (input.quantityOnHand !== undefined) {
      const [invRows] = await conn.query<RowDataPacket[]>(
        `SELECT quantity_on_hand FROM Inventory WHERE vendor_product_id = ? FOR UPDATE`,
        [vendorProductId],
      );
      const currentQty = Number(invRows[0]?.quantity_on_hand ?? 0);
      stockDelta = input.quantityOnHand - currentQty;
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }

  if (stockDelta !== 0) {
    await vendorPool.query(vendorQueries.adjustInventoryCall, [
      vendorProductId,
      'adjustment',
      stockDelta,
      'Listing stock update',
    ]);
  }

  const [rows] = await vendorPool.query<VendorListingRow[]>(
    `SELECT vp.vendor_product_id, vp.product_id, p.product_name, p.brand,
            p.model_number, p.variant, c.category_name, vp.seller_sku, vp.price,
            vp.listing_status, vp.listed_at,
            COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
            COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold
       FROM Vendor_Products vp
       JOIN Products p ON p.product_id = vp.product_id
       JOIN Categories c ON c.category_id = p.category_id
       LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
      WHERE vp.vendor_product_id = ?`,
    [vendorProductId],
  );
  return mapVendorListing(rows[0]);
}

export async function deleteListing(userId: number, vendorProductId: number): Promise<void> {
  const vendor = await requireVendor(userId);
  const [ownerRows] = await vendorPool.query<RowDataPacket[]>(
    `SELECT vendor_id FROM Vendor_Products WHERE vendor_product_id = ?`,
    [vendorProductId],
  );
  if (!ownerRows[0]) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
  if (Number(ownerRows[0].vendor_id) !== vendor.vendor_id) {
    throw new HttpError(403, 'FORBIDDEN', 'Listing belongs to another vendor.');
  }

  const [refRows] = await vendorPool.query<RowDataPacket[]>(vendorQueries.listingReferenceCounts, [
    vendorProductId,
    vendorProductId,
    vendorProductId,
    vendorProductId,
  ]);
  const refs = refRows[0] ?? {};
  const blocking =
    Number(refs.order_items ?? 0) +
    Number(refs.transactions ?? 0) +
    Number(refs.promotions ?? 0) +
    Number(refs.cart_items ?? 0);
  if (blocking > 0) {
    throw new HttpError(
      409,
      'LISTING_IN_USE',
      'Listing is referenced by orders, carts, inventory transactions, or promotions.',
    );
  }
  const [result] = await vendorPool.query<ResultSetHeader>(vendorQueries.deleteListing, [
    vendorProductId,
    vendor.vendor_id,
  ]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
}

// ---------- Inventory ----------

export async function listInventory(userId: number) {
  const vendor = await requireVendor(userId);
  const [rows] = await vendorPool.query<RowDataPacket[]>(vendorQueries.inventory, [vendor.vendor_id]);
  return rows.map((r) => ({
    vendorProductId: Number(r.vendor_product_id),
    productId: Number(r.product_id),
    productName: String(r.product_name),
    brand: String(r.brand),
    vendorSku: String(r.seller_sku),
    listingStatus: String(r.listing_status),
    quantityOnHand: Number(r.quantity_on_hand),
    lowStockThreshold: Number(r.low_stock_threshold),
    updatedAt: r.updated_at == null ? null : new Date(r.updated_at).toISOString(),
  }));
}

export async function listInventoryTransactions(userId: number, vendorProductId: number): Promise<InventoryTransactionDto[]> {
  const vendor = await requireVendor(userId);
  const [ownerRows] = await vendorPool.query<RowDataPacket[]>(
    `SELECT vendor_id FROM Vendor_Products WHERE vendor_product_id = ?`,
    [vendorProductId],
  );
  if (!ownerRows[0] || Number(ownerRows[0].vendor_id) !== vendor.vendor_id) {
    throw new HttpError(403, 'FORBIDDEN', 'Inventory item belongs to another vendor.');
  }
  const [rows] = await vendorPool.query<InventoryTxnRow[]>(vendorQueries.inventoryTransactions, [
    vendor.vendor_id,
    vendorProductId,
  ]);
  return rows.map(mapInventoryTransaction);
}

export async function adjustInventory(userId: number, vendorProductId: number, input: InventoryAdjust) {
  const vendor = await requireVendor(userId);
  const [ownerRows] = await vendorPool.query<RowDataPacket[]>(
    `SELECT vendor_id FROM Vendor_Products WHERE vendor_product_id = ?`,
    [vendorProductId],
  );
  if (!ownerRows[0]) throw new HttpError(404, 'NOT_FOUND', 'Inventory item not found.');
  if (Number(ownerRows[0].vendor_id) !== vendor.vendor_id) {
    throw new HttpError(403, 'FORBIDDEN', 'Inventory item belongs to another vendor.');
  }
  await vendorPool.query(vendorQueries.adjustInventoryCall, [
    vendorProductId,
    input.transactionType,
    input.quantityChange,
    input.reason ?? null,
  ]);
  const [rows] = await vendorPool.query<RowDataPacket[]>(vendorQueries.inventoryByListingDetail, [vendorProductId]);
  const r = rows[0];
  if (!r) return null;
  return {
    vendorProductId: Number(r.vendor_product_id),
    productId: Number(r.product_id),
    productName: String(r.product_name),
    brand: String(r.brand),
    vendorSku: String(r.seller_sku),
    listingStatus: String(r.listing_status),
    quantityOnHand: Number(r.quantity_on_hand),
    lowStockThreshold: Number(r.low_stock_threshold),
    updatedAt: r.updated_at == null ? null : new Date(r.updated_at).toISOString(),
  };
}

// ---------- Orders / fulfillment ----------

export async function listVendorOrders(userId: number): Promise<VendorOrderDto[]> {
  await requireVendor(userId);
  // vendorSuborders filters by Vendors.user_id directly.
  const [rows] = await vendorPool.query<VendorOrderRow[]>(ordersQueries.vendorSuborders, [userId]);
  if (rows.length === 0) return [];
  const voIds = rows.map((r) => Number(r.vendor_order_id));
  const [itemRows] = await vendorPool.query<Parameters<typeof mapOrderItem>[0][]>(
    ordersQueries.itemsForVendorOrders,
    [voIds],
  );
  const itemsByVo = new Map<number, ReturnType<typeof mapOrderItem>[]>();
  for (const item of itemRows) {
    const voId = Number(item.vendor_order_id);
    const list = itemsByVo.get(voId) ?? [];
    list.push(mapOrderItem(item));
    itemsByVo.set(voId, list);
  }
  return rows.map((row) => mapVendorOrder(row, itemsByVo.get(Number(row.vendor_order_id)) ?? []));
}

async function requireOwnedVendorOrder(userId: number, vendorOrderId: number) {
  const [rows] = await vendorPool.query<VendorOrderRow[]>(ordersQueries.vendorSuborderById, [vendorOrderId]);
  const vo = rows[0];
  if (!vo) throw new HttpError(404, 'NOT_FOUND', 'Vendor order not found.');
  if (Number(vo.vendor_user_id) !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Vendor order belongs to another vendor.');
  }
  return vo;
}

export async function updateVendorOrderStatus(
  userId: number,
  vendorOrderId: number,
  input: VendorOrderStatus,
): Promise<void> {
  const vo = await requireOwnedVendorOrder(userId, vendorOrderId);
  const current = String(vo.vendor_order_status);
  if (current === input.status) {
    // Idempotent no-op; avoids prematurely mutating parent order status on pending -> pending.
    return;
  }
  if (current === 'completed' || current === 'cancelled') {
    throw new HttpError(400, 'BUSINESS_RULE_VIOLATION', 'Status update failed: cannot modify a terminal vendor suborder.');
  }
  if (current === 'shipped' && input.status === 'cancelled') {
    throw new HttpError(400, 'BUSINESS_RULE_VIOLATION', 'Status update failed: cannot cancel a vendor suborder that has already shipped.');
  }
  if (input.status === 'shipped') {
    const carrier = input.carrierName?.trim();
    const tracking = input.trackingNumber?.trim();
    if (!carrier || !tracking) {
      throw new HttpError(400, 'VALIDATION', 'carrierName and trackingNumber are required when status is shipped.');
    }
  }
  await vendorPool.query(vendorQueries.statusUpdateCall, [
    vendorOrderId,
    input.status,
    input.carrierName ?? null,
    input.trackingNumber ?? null,
  ]);
}

export async function listShipments(userId: number, vendorOrderId: number) {
  await requireOwnedVendorOrder(userId, vendorOrderId);
  const [rows] = await vendorPool.query<RowDataPacket[]>(vendorQueries.shipmentsForVendorOrder, [vendorOrderId]);
  return rows;
}

export async function updateShipment(
  userId: number,
  vendorOrderId: number,
  shipmentId: number,
  input: ShipmentPatch,
) {
  const vo = await requireOwnedVendorOrder(userId, vendorOrderId);
  if (vo.vendor_order_status === 'cancelled') {
    throw new HttpError(400, 'BUSINESS_RULE_VIOLATION', 'Cannot update shipment for a cancelled vendor suborder.');
  }

  const [existingRows] = await vendorPool.query<RowDataPacket[]>(
    `SELECT shipment_id, shipment_status, carrier_name, tracking_number
       FROM Shipments
      WHERE shipment_id = ? AND vendor_order_id = ?`,
    [shipmentId, vendorOrderId],
  );
  const existing = existingRows[0];
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Shipment not found.');

  if (existing.shipment_status === 'cancelled' || existing.shipment_status === 'delivered') {
    if (input.status && input.status !== existing.shipment_status && !(existing.shipment_status === 'delivered' && input.status === 'returned')) {
      throw new HttpError(400, 'BUSINESS_RULE_VIOLATION', `Cannot transition shipment from '${existing.shipment_status}' to '${input.status}'.`);
    }
  }

  const nextCarrier = input.carrierName !== undefined ? (input.carrierName?.trim() || null) : existing.carrier_name;
  const nextTracking = input.trackingNumber !== undefined ? (input.trackingNumber?.trim() || null) : existing.tracking_number;
  if (input.status === 'shipped' && (!nextCarrier || !nextTracking)) {
    throw new HttpError(400, 'VALIDATION', 'carrierName and trackingNumber are required when shipment status is shipped.');
  }

  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.carrierName !== undefined) {
    sets.push('carrier_name = ?');
    params.push(input.carrierName?.trim() || null);
  }
  if (input.trackingNumber !== undefined) {
    sets.push('tracking_number = ?');
    params.push(input.trackingNumber?.trim() || null);
  }
  if (input.status !== undefined) {
    sets.push('shipment_status = ?');
    params.push(input.status);
    if (input.status === 'shipped') {
      sets.push('shipped_at = COALESCE(shipped_at, NOW())');
    } else if (input.status === 'delivered') {
      sets.push('delivered_at = COALESCE(delivered_at, NOW())');
    }
  }

  if (sets.length > 0) {
    params.push(shipmentId, vendorOrderId);
    await vendorPool.query(
      `UPDATE Shipments SET ${sets.join(', ')} WHERE shipment_id = ? AND vendor_order_id = ?`,
      params,
    );
  }

  const [rows] = await vendorPool.query<RowDataPacket[]>(
    `SELECT * FROM Shipments WHERE shipment_id = ?`,
    [shipmentId],
  );
  return rows[0];
}

// ---------- Promotions ----------

export async function listPromotions(userId: number): Promise<VendorPromotionDto[]> {
  const vendor = await requireVendor(userId);
  const [rows] = await vendorPool.query<VendorPromotionRow[]>(vendorQueries.promotions, [vendor.vendor_id]);
  return rows.map(mapVendorPromotion);
}

async function requireOwnedPromotion(userId: number, promotionId: number) {
  const [rows] = await vendorPool.query<RowDataPacket[]>(vendorQueries.promotionById, [promotionId]);
  const promo = rows[0];
  if (!promo) throw new HttpError(404, 'NOT_FOUND', 'Promotion not found.');
  const vendor = await requireVendor(userId);
  if (Number(promo.vendor_id) !== vendor.vendor_id) {
    throw new HttpError(403, 'FORBIDDEN', 'Promotion belongs to another vendor.');
  }
  return promo;
}

export async function createPromotion(userId: number, input: PromotionInput): Promise<VendorPromotionDto> {
  const vendor = await requireVendor(userId);
  const conn = await vendorPool.getConnection();
  let promotionId: number;
  try {
    await conn.beginTransaction();
    const [ownerRows] = await conn.query<RowDataPacket[]>(
      `SELECT vendor_id FROM Vendor_Products WHERE vendor_product_id = ? FOR UPDATE`,
      [input.vendorProductId],
    );
    if (!ownerRows[0] || Number(ownerRows[0].vendor_id) !== vendor.vendor_id) {
      throw new HttpError(403, 'FORBIDDEN', 'Listing belongs to another vendor.');
    }
    const [result] = await conn.query<ResultSetHeader>(vendorQueries.insertPromotion, [
      input.vendorProductId,
      input.type,
      input.value,
      input.startDate,
      input.endDate,
    ]);
    promotionId = result.insertId;
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  const [rows] = await vendorPool.query<VendorPromotionRow[]>(
    `SELECT pr.promotion_id, pr.vendor_product_id, p.product_name, pr.discount_type,
            pr.discount_value, pr.start_date, pr.end_date, pr.created_at,
            CASE
              WHEN CURDATE() BETWEEN pr.start_date AND pr.end_date THEN 'active'
              WHEN CURDATE() < pr.start_date THEN 'upcoming'
              ELSE 'expired'
            END AS promo_state
       FROM Promotions pr
       JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
       JOIN Products p ON p.product_id = vp.product_id
      WHERE pr.promotion_id = ?`,
    [promotionId],
  );
  return mapVendorPromotion(rows[0]);
}

export async function updatePromotion(userId: number, promotionId: number, input: PromotionPatch): Promise<VendorPromotionDto> {
  const existing = await requireOwnedPromotion(userId, promotionId);
  const vendor = await requireVendor(userId);
  const targetVpId = input.vendorProductId ?? Number(existing.vendor_product_id);
  const nextType = input.type ?? String(existing.discount_type);
  const nextValue = input.value ?? Number(existing.discount_value);
  if (nextType === 'percentage' && nextValue > 100) {
    throw new HttpError(400, 'VALIDATION', 'Percentage discount cannot exceed 100%.');
  }

  const conn = await vendorPool.getConnection();
  try {
    await conn.beginTransaction();
    const [ownerRows] = await conn.query<RowDataPacket[]>(
      `SELECT vendor_id FROM Vendor_Products WHERE vendor_product_id = ? FOR UPDATE`,
      [targetVpId],
    );
    if (!ownerRows[0] || Number(ownerRows[0].vendor_id) !== vendor.vendor_id) {
      throw new HttpError(403, 'FORBIDDEN', 'Listing belongs to another vendor.');
    }
    await conn.query(vendorQueries.updatePromotion, [
      input.vendorProductId ?? null,
      input.type ?? null,
      input.value ?? null,
      input.startDate ?? null,
      input.endDate ?? null,
      promotionId,
    ]);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  const [rows] = await vendorPool.query<VendorPromotionRow[]>(
    `SELECT pr.promotion_id, pr.vendor_product_id, p.product_name, pr.discount_type,
            pr.discount_value, pr.start_date, pr.end_date, pr.created_at,
            CASE
              WHEN CURDATE() BETWEEN pr.start_date AND pr.end_date THEN 'active'
              WHEN CURDATE() < pr.start_date THEN 'upcoming'
              ELSE 'expired'
            END AS promo_state
       FROM Promotions pr
       JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
       JOIN Products p ON p.product_id = vp.product_id
      WHERE pr.promotion_id = ?`,
    [promotionId],
  );
  return mapVendorPromotion(rows[0]);
}

export async function deletePromotion(userId: number, promotionId: number): Promise<void> {
  await requireOwnedPromotion(userId, promotionId);
  const [result] = await vendorPool.query<ResultSetHeader>(vendorQueries.deletePromotion, [promotionId]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Promotion not found.');
}

// ---------- Dashboard ----------

export async function getSalesSummary(userId: number): Promise<VendorSalesSummaryDto> {
  const vendor = await requireVendor(userId);
  const [salesRows, ratingRows, lowRows, monthlyRows, productRows] = await Promise.all([
    vendorPool.query<RowDataPacket[]>(vendorQueries.salesSummary, [vendor.vendor_id]),
    vendorPool.query<RowDataPacket[]>(vendorQueries.vendorRating, [vendor.vendor_id]),
    vendorPool.query<RowDataPacket[]>(vendorQueries.lowStock, [vendor.vendor_id]),
    vendorPool.query<RowDataPacket[]>(vendorQueries.monthlySalesByVendor, [vendor.vendor_id]),
    vendorPool.query<RowDataPacket[]>(vendorQueries.salesByProductForVendor, [vendor.vendor_id]),
  ]);
  const sales = salesRows[0]?.[0] ?? {};
  const rating = ratingRows[0]?.[0] ?? {};
  const lowStock = lowRows[0] ?? [];
  return {
    vendorId: vendor.vendor_id,
    vendorName: String(sales.vendor_name ?? vendor.store_name),
    status: String(sales.vendor_status ?? vendor.account_status),
    completedSuborders: Number(sales.completed_suborders_count ?? 0),
    totalUnitsSold: Number(sales.total_units_sold ?? 0),
    grossSales: Number(sales.gross_sales ?? 0),
    totalDiscounts: Number(sales.total_discounts ?? 0),
    netSales: Number(sales.net_sales ?? 0),
    avgSellerRating: rating.avg_seller_rating == null ? null : Number(rating.avg_seller_rating),
    sellerRatingCount: Number(rating.seller_rating_count ?? 0),
    lowStockCount: lowStock.filter((r) => Number(r.quantity_on_hand) > 0).length,
    outOfStockCount: lowStock.filter((r) => Number(r.quantity_on_hand) <= 0).length,
    monthlySales: monthlyRows[0].map((m) => ({
      year: Number(m.sales_year),
      month: Number(m.sales_month),
      label: String(m.year_month_label),
      completedSuborders: Number(m.completed_suborders_count ?? 0),
      unitsSold: Number(m.total_units_sold ?? 0),
      grossSales: Number(m.gross_sales ?? 0),
      totalDiscounts: Number(m.total_discounts ?? 0),
      netSales: Number(m.net_sales ?? 0),
    })),
    salesByProduct: productRows[0].map((p) => ({
      productId: Number(p.product_id),
      productName: String(p.product_name),
      brand: String(p.brand),
      unitsSold: Number(p.units_sold ?? 0),
      netSales: Number(p.net_sales ?? 0),
    })),
  };
}
