/*
    File: backend/src/services/cart.service.ts
    Target Object(s): Shopping_Carts, Cart_Items, Vendor_Products, Inventory, Vendors; vw_vendor_listing_pricing
    Description: Cart service enforcing the single-active-cart invariant (uq_shopping_carts_active_user_id) with lazy cart creation, vendor-grouped retrieval with live promotional pricing, and ownership-checked item add/update/delete.
    Prerequisites: backend/src/queries/cart.queries.ts, appPool (DELETE on Cart_Items requires pckal_app_readwrite)
*/

import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { appPool } from '../config/database.config';
import { cartQueries } from '../queries/cart.queries';
import { mapCartItem, type CartItemRow } from '../mappers/database-dto.mapper';
import type { CartDto, CartItemDto } from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';

interface CartRow extends RowDataPacket {
  cart_id: number;
  user_id: number;
  cart_status: string;
}

interface CartItemLookup extends RowDataPacket {
  cart_item_id: number;
  cart_id: number;
  vendor_product_id: number;
  quantity: number;
  cart_user_id: number;
  cart_status?: string;
}

interface ListingRow extends RowDataPacket {
  vendor_product_id: number;
  vendor_id: number;
  vendor_name: string;
  vendor_status: string;
  product_id: number;
  listing_status: string;
  quantity_on_hand: number;
}

async function getOrCreateCart(userId: number, conn: Pool | PoolConnection = appPool): Promise<CartRow> {
  const [rows] = await conn.query<CartRow[]>(cartQueries.findActiveCart, [userId]);
  if (rows[0]) return rows[0];
  try {
    const [result] = await conn.query<ResultSetHeader>(cartQueries.createActiveCart, [userId]);
    return { cart_id: result.insertId, user_id: userId, cart_status: 'active' } as CartRow;
  } catch (err) {
    const mysqlErr = err as { errno?: number };
    if (mysqlErr?.errno === 1062) {
      const [retryRows] = await conn.query<CartRow[]>(cartQueries.findActiveCart, [userId]);
      if (retryRows[0]) return retryRows[0];
    }
    throw err;
  }
}

export async function getCart(userId: number): Promise<CartDto> {
  const cart = await getOrCreateCart(userId);
  const [rows] = await appPool.query<CartItemRow[]>(cartQueries.cartItems, [cart.cart_id]);
  const items = rows.map(mapCartItem);

  const groupsMap = new Map<number, { vendorId: number; vendorName: string; items: CartItemDto[]; subtotal: number }>();
  for (const item of items) {
    const group = groupsMap.get(item.vendorId) ?? {
      vendorId: item.vendorId,
      vendorName: item.vendorName,
      items: [],
      subtotal: 0,
    };
    group.items.push(item);
    group.subtotal = Math.round((group.subtotal + item.lineTotal) * 100) / 100;
    groupsMap.set(item.vendorId, group);
  }
  const groups = [...groupsMap.values()];
  const grandTotal = Math.round(groups.reduce((s, g) => s + g.subtotal, 0) * 100) / 100;
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);

  return { cartId: cart.cart_id, status: cart.cart_status, groups, itemCount, grandTotal };
}

export async function addItem(userId: number, vendorProductId: number, quantity: number): Promise<CartDto> {
  const conn = await appPool.getConnection();
  try {
    await conn.beginTransaction();
    const [listingRows] = await conn.query<ListingRow[]>(
      `${cartQueries.listingForCart} FOR UPDATE`,
      [vendorProductId],
    );
    const listing = listingRows[0];
    if (!listing) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
    if (listing.listing_status !== 'active' || listing.vendor_status !== 'active') {
      throw new HttpError(400, 'LISTING_UNAVAILABLE', 'This listing is not available for purchase.');
    }
    if (listing.quantity_on_hand < quantity) {
      throw new HttpError(400, 'INSUFFICIENT_STOCK', `Only ${listing.quantity_on_hand} unit(s) available.`);
    }

    const cart = await getOrCreateCart(userId, conn);
    const [existing] = await conn.query<RowDataPacket[]>(
      `${cartQueries.findCartItemByListing} FOR UPDATE`,
      [cart.cart_id, vendorProductId],
    );
    if (existing[0]) {
      const newQty = Number(existing[0].quantity) + quantity;
      if (newQty > listing.quantity_on_hand) {
        throw new HttpError(400, 'INSUFFICIENT_STOCK', `Only ${listing.quantity_on_hand} unit(s) available.`);
      }
      await conn.query(cartQueries.updateCartItemQty, [newQty, existing[0].cart_item_id]);
    } else {
      await conn.query(cartQueries.insertCartItem, [cart.cart_id, vendorProductId, quantity]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  return getCart(userId);
}

async function getOwnedCartItem(
  cartItemId: number,
  userId: number,
  conn: Pool | PoolConnection = appPool,
  forUpdate = false,
): Promise<CartItemLookup> {
  const sql = forUpdate ? `${cartQueries.findCartItem} FOR UPDATE` : cartQueries.findCartItem;
  const [rows] = await conn.query<CartItemLookup[]>(sql, [cartItemId]);
  const item = rows[0];
  if (!item) throw new HttpError(404, 'NOT_FOUND', 'Cart item not found.');
  if (item.cart_user_id !== userId) throw new HttpError(403, 'FORBIDDEN', 'Cart item belongs to another user.');
  return item;
}

export async function updateItem(userId: number, cartItemId: number, quantity: number): Promise<CartDto> {
  const conn = await appPool.getConnection();
  try {
    await conn.beginTransaction();
    const item = await getOwnedCartItem(cartItemId, userId, conn, true);
    const [listingRows] = await conn.query<ListingRow[]>(
      `${cartQueries.listingForCart} FOR UPDATE`,
      [item.vendor_product_id],
    );
    const listing = listingRows[0];
    if (!listing) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
    if (listing.listing_status !== 'active' || listing.vendor_status !== 'active') {
      throw new HttpError(400, 'LISTING_UNAVAILABLE', 'This listing is not available for purchase.');
    }
    if (listing.quantity_on_hand < quantity) {
      throw new HttpError(400, 'INSUFFICIENT_STOCK', `Only ${listing.quantity_on_hand} unit(s) available.`);
    }
    await conn.query(cartQueries.updateCartItemQty, [quantity, cartItemId]);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  return getCart(userId);
}

export async function removeItem(userId: number, cartItemId: number): Promise<CartDto> {
  await getOwnedCartItem(cartItemId, userId);
  await appPool.query(cartQueries.deleteCartItem, [cartItemId]);
  return getCart(userId);
}
