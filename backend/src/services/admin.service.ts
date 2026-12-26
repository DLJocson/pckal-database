/*
    File: backend/src/services/admin.service.ts
    Target Object(s): Users, User_Roles, Roles, Vendors, Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory
    Description: Admin console service: user CRUD with User_Roles sync and bcrypt password hashing, vendor directory/status management, category CRUD with parent-cycle prevention, transactional product + CPU/GPU spec subtype CRUD, and platform-wide listing oversight.
    Prerequisites: backend/src/queries/admin.queries.ts, adminPool (pckal_admin DML + EXECUTE)
*/

import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { adminPool } from '../config/database.config';
import { adminQueries } from '../queries/admin.queries';
import {
  mapAdminCategory,
  mapAdminListing,
  mapAdminProduct,
  mapAdminUser,
  mapAdminVendor,
  mapOrderItem,
  mapReview,
  mapVendorOrder,
  type AdminCategoryRow,
  type AdminListingRow,
  type AdminProductRow,
  type AdminUserRow,
  type AdminVendorRow,
  type OrderItemRow,
  type ReviewRow,
  type VendorOrderRow,
} from '../mappers/database-dto.mapper';
import type {
  AdminCategoryDto,
  AdminListingDto,
  AdminOrderDetailDto,
  AdminOrderListItemDto,
  AdminProductDto,
  AdminUserDto,
  AdminVendorDto,
  OrderItemDto,
  OverallStatus,
} from '../types/dto.types';
import { ordersQueries } from '../queries/orders.queries';
import { deriveOverallStatus } from './checkout.service';
import type { z } from 'zod';
import type {
  adminListingCreateSchema,
  adminUserPatchSchema,
  adminUserSchema,
  adminVendorPatchSchema,
  adminVendorSchema,
  categoryPatchSchema,
  categorySchema,
  listingPatchSchema,
  productPatchSchema,
  productSchema,
} from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';
import { hashPassword } from './auth.service';

type AdminUserInput = z.infer<typeof adminUserSchema>;
type AdminUserPatch = z.infer<typeof adminUserPatchSchema>;
type AdminVendorInput = z.infer<typeof adminVendorSchema>;
type AdminVendorPatch = z.infer<typeof adminVendorPatchSchema>;
type CategoryInput = z.infer<typeof categorySchema>;
type CategoryPatch = z.infer<typeof categoryPatchSchema>;
type ProductInput = z.infer<typeof productSchema>;
type ProductPatch = z.infer<typeof productPatchSchema>;
type AdminListingCreate = z.infer<typeof adminListingCreateSchema>;
type ListingPatch = z.infer<typeof listingPatchSchema>;

// ---------- Users ----------

export async function listUsers(): Promise<AdminUserDto[]> {
  const [rows] = await adminPool.query<AdminUserRow[]>(adminQueries.listUsers);
  return rows.map(mapAdminUser);
}

export async function getUser(id: number): Promise<AdminUserDto> {
  const [rows] = await adminPool.query<AdminUserRow[]>(adminQueries.userById, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
  return mapAdminUser(rows[0]);
}

async function syncRoles(conn: PoolConnection, userId: number, roles: string[]) {
  const uniqueRoles = [...new Set(roles)];
  await conn.query(adminQueries.clearUserRoles, [userId]);
  for (const roleName of uniqueRoles) {
    const [r] = await conn.query<RowDataPacket[]>(`SELECT role_id FROM Roles WHERE role_name = ?`, [roleName]);
    if (r[0]) {
      await conn.query(adminQueries.addUserRole, [userId, Number(r[0].role_id)]);
    }
  }
}

async function countOtherActiveAdminsForUpdate(conn: PoolConnection, excludeUserId: number): Promise<number> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT u.user_id
       FROM Users u
       JOIN User_Roles ur ON ur.user_id = u.user_id
       JOIN Roles r ON r.role_id = ur.role_id
      WHERE u.account_status = 'active'
        AND r.role_name = 'administrator'
        AND u.user_id <> ?
      FOR UPDATE`,
    [excludeUserId],
  );
  return rows.length;
}

export async function createUser(input: AdminUserInput): Promise<AdminUserDto> {
  const passwordHash = await hashPassword(input.password);
  const conn = await adminPool.getConnection();
  let userId: number;
  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(adminQueries.insertUser, [
      input.username,
      input.email,
      passwordHash,
      input.fullName,
      input.phone ?? null,
      input.address ?? null,
      input.status ?? 'active',
    ]);
    userId = result.insertId;
    await syncRoles(conn, userId, input.roles);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  return getUser(userId);
}

export async function updateUser(id: number, input: AdminUserPatch, actingAdminId?: number): Promise<AdminUserDto> {
  const conn = await adminPool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<AdminUserRow[]>(
      `SELECT u.user_id, u.account_status,
              GROUP_CONCAT(DISTINCT r.role_name ORDER BY r.role_name SEPARATOR ',') AS roles
         FROM Users u
         LEFT JOIN User_Roles ur ON ur.user_id = u.user_id
         LEFT JOIN Roles r ON r.role_id = ur.role_id
        WHERE u.user_id = ?
        GROUP BY u.user_id
        FOR UPDATE`,
      [id],
    );
    const existing = rows[0];
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'User not found.');

    const currentRoles = existing.roles ? String(existing.roles).split(',') : [];
    const nextRoles = input.roles ? [...new Set(input.roles)] : currentRoles;
    const nextStatus = input.status ?? existing.account_status;

    if (actingAdminId !== undefined && id === actingAdminId) {
      if (input.status !== undefined && input.status !== 'active') {
        throw new HttpError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot suspend or deactivate your own active administrator account.');
      }
      if (input.roles !== undefined && !nextRoles.includes('administrator')) {
        throw new HttpError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot remove your own administrator role while signed in.');
      }
    }

    const wasActiveAdmin = existing.account_status === 'active' && currentRoles.includes('administrator');
    const willBeActiveAdmin = nextStatus === 'active' && nextRoles.includes('administrator');
    if (wasActiveAdmin && !willBeActiveAdmin) {
      const otherAdmins = await countOtherActiveAdminsForUpdate(conn, id);
      if (otherAdmins === 0) {
        throw new HttpError(400, 'LAST_ADMIN_PROTECTED', 'Cannot remove or deactivate the sole remaining active administrator.');
      }
    }

    let passwordHash: string | null = null;
    if (input.password) passwordHash = await hashPassword(input.password);

    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.email !== undefined) { sets.push('email = ?'); params.push(input.email); }
    if (input.fullName !== undefined) { sets.push('full_name = ?'); params.push(input.fullName); }
    if (input.phone !== undefined) { sets.push('phone_number = ?'); params.push(input.phone); }
    if (input.address !== undefined) { sets.push('default_shipping_address = ?'); params.push(input.address); }
    if (input.status !== undefined) { sets.push('account_status = ?'); params.push(input.status); }
    if (passwordHash) { sets.push('password_hash = ?'); params.push(passwordHash); }

    if (sets.length > 0) {
      params.push(id);
      await conn.query(`UPDATE Users SET ${sets.join(', ')} WHERE user_id = ?`, params);
    }
    if (input.roles) {
      await syncRoles(conn, id, nextRoles);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  return getUser(id);
}

export async function deleteUser(id: number, actingAdminId?: number): Promise<void> {
  if (actingAdminId !== undefined && id === actingAdminId) {
    throw new HttpError(400, 'SELF_ACTION_FORBIDDEN', 'You cannot delete your own active administrator account.');
  }
  const conn = await adminPool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<AdminUserRow[]>(
      `SELECT u.user_id, u.account_status,
              GROUP_CONCAT(DISTINCT r.role_name ORDER BY r.role_name SEPARATOR ',') AS roles
         FROM Users u
         LEFT JOIN User_Roles ur ON ur.user_id = u.user_id
         LEFT JOIN Roles r ON r.role_id = ur.role_id
        WHERE u.user_id = ?
        GROUP BY u.user_id
        FOR UPDATE`,
      [id],
    );
    const existing = rows[0];
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
    const roles = existing.roles ? String(existing.roles).split(',') : [];
    if (existing.account_status === 'active' && roles.includes('administrator')) {
      const otherAdmins = await countOtherActiveAdminsForUpdate(conn, id);
      if (otherAdmins === 0) {
        throw new HttpError(400, 'LAST_ADMIN_PROTECTED', 'Cannot delete the sole remaining active administrator.');
      }
    }
    const [result] = await conn.query<ResultSetHeader>(adminQueries.deleteUser, [id]);
    if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
}

// ---------- Vendors ----------

export async function listVendors(): Promise<AdminVendorDto[]> {
  const [rows] = await adminPool.query<AdminVendorRow[]>(adminQueries.listVendors);
  return rows.map(mapAdminVendor);
}

export async function getVendor(id: number): Promise<AdminVendorDto> {
  const [rows] = await adminPool.query<AdminVendorRow[]>(adminQueries.vendorById, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Vendor not found.');
  return mapAdminVendor(rows[0]);
}

export async function createVendor(input: AdminVendorInput): Promise<AdminVendorDto> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.insertVendor, [
    input.userId,
    input.storeName,
    input.description ?? null,
    input.address ?? null,
    input.phone ?? null,
    input.status ?? 'active',
  ]);
  return getVendor(result.insertId);
}

export async function updateVendor(id: number, input: AdminVendorPatch): Promise<AdminVendorDto> {
  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.storeName !== undefined) { sets.push('store_name = ?'); params.push(input.storeName); }
  if (input.description !== undefined) { sets.push('store_description = ?'); params.push(input.description); }
  if (input.address !== undefined) { sets.push('business_address = ?'); params.push(input.address); }
  if (input.phone !== undefined) { sets.push('contact_number = ?'); params.push(input.phone); }
  if (input.status !== undefined) { sets.push('account_status = ?'); params.push(input.status); }
  if (sets.length > 0) {
    params.push(id);
    const [result] = await adminPool.query<ResultSetHeader>(
      `UPDATE Vendors SET ${sets.join(', ')} WHERE vendor_id = ?`,
      params,
    );
    if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Vendor not found.');
  }
  return getVendor(id);
}

export async function deleteVendor(id: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteVendor, [id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Vendor not found.');
}

// ---------- Categories ----------

export async function listCategories(): Promise<AdminCategoryDto[]> {
  const [rows] = await adminPool.query<AdminCategoryRow[]>(adminQueries.listCategories);
  return rows.map(mapAdminCategory);
}

async function assertNoCycle(categoryId: number, newParentId: number | null | undefined) {
  if (newParentId == null) return;
  if (newParentId === categoryId) {
    throw new HttpError(400, 'CATEGORY_CYCLE', 'A category cannot be its own parent.');
  }
  const [rows] = await adminPool.query<RowDataPacket[]>(adminQueries.categoryDescendants, [categoryId]);
  if (rows.some((r) => Number(r.category_id) === newParentId)) {
    throw new HttpError(400, 'CATEGORY_CYCLE', 'Parent assignment would create a category cycle.');
  }
}

export async function createCategory(input: CategoryInput): Promise<AdminCategoryDto> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.insertCategory, [
    input.name,
    input.parentId ?? null,
    input.description ?? null,
  ]);
  const [rows] = await adminPool.query<AdminCategoryRow[]>(adminQueries.listCategories);
  const row = rows.find((r) => r.category_id === result.insertId);
  return mapAdminCategory(row ?? ({} as AdminCategoryRow));
}

export async function updateCategory(id: number, input: CategoryPatch): Promise<AdminCategoryDto> {
  await assertNoCycle(id, input.parentId);
  const [existingRows] = await adminPool.query<AdminCategoryRow[]>(adminQueries.categoryById, [id]);
  if (!existingRows[0]) throw new HttpError(404, 'NOT_FOUND', 'Category not found.');

  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.name !== undefined) { sets.push('category_name = ?'); params.push(input.name); }
  if (input.parentId !== undefined) { sets.push('parent_category_id = ?'); params.push(input.parentId); }
  if (input.description !== undefined) { sets.push('description = ?'); params.push(input.description); }
  if (sets.length > 0) {
    params.push(id);
    await adminPool.query<ResultSetHeader>(
      `UPDATE Categories SET ${sets.join(', ')} WHERE category_id = ?`,
      params,
    );
  }
  const [rows] = await adminPool.query<AdminCategoryRow[]>(adminQueries.listCategories);
  const row = rows.find((r) => r.category_id === id);
  return mapAdminCategory(row ?? ({} as AdminCategoryRow));
}

export async function deleteCategory(id: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteCategory, [id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Category not found.');
}

// ---------- Products ----------

export async function listProducts(): Promise<AdminProductDto[]> {
  const [rows] = await adminPool.query<AdminProductRow[]>(adminQueries.listProducts);
  return rows.map(mapAdminProduct);
}

export async function getProduct(id: number): Promise<AdminProductDto> {
  const [rows] = await adminPool.query<AdminProductRow[]>(adminQueries.productById, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
  return mapAdminProduct(rows[0]);
}

export async function createProduct(input: ProductInput): Promise<AdminProductDto> {
  const conn = await adminPool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(adminQueries.insertProduct, [
      input.categoryId,
      input.name,
      input.brand,
      input.modelNumber ?? null,
      input.variant ?? null,
      input.description ?? null,
    ]);
    const productId = result.insertId;
    if (input.type === 'cpu' && input.cpu) {
      await conn.query(adminQueries.upsertCpuSpec, [
        productId,
        input.cpu.socketType,
        input.cpu.coreCount,
        input.cpu.threadCount,
        input.cpu.baseClockGhz,
        input.cpu.boostClockGhz ?? null,
        input.cpu.tdpWatts,
      ]);
    } else if (input.type === 'gpu' && input.gpu) {
      await conn.query(adminQueries.upsertGpuSpec, [
        productId,
        input.gpu.chipset,
        input.gpu.vramCapacityGb,
        input.gpu.memoryType,
        input.gpu.interface,
        input.gpu.tdpWatts ?? null,
      ]);
    }
    await conn.commit();
    return getProduct(productId);
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
}

export async function updateProduct(id: number, input: ProductPatch): Promise<AdminProductDto> {
  const conn = await adminPool.getConnection();
  try {
    await conn.beginTransaction();
    const [existingRows] = await conn.query<AdminProductRow[]>(adminQueries.productById, [id]);
    if (!existingRows[0]) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.categoryId !== undefined) { sets.push('category_id = ?'); params.push(input.categoryId); }
    if (input.name !== undefined) { sets.push('product_name = ?'); params.push(input.name); }
    if (input.brand !== undefined) { sets.push('brand = ?'); params.push(input.brand); }
    if (input.modelNumber !== undefined) { sets.push('model_number = ?'); params.push(input.modelNumber); }
    if (input.variant !== undefined) { sets.push('variant = ?'); params.push(input.variant); }
    if (input.description !== undefined) { sets.push('description = ?'); params.push(input.description); }

    if (sets.length > 0) {
      params.push(id);
      await conn.query<ResultSetHeader>(`UPDATE Products SET ${sets.join(', ')} WHERE product_id = ?`, params);
    }

    // Only touch CPU/GPU subtype tables when `type` is explicitly provided
    // (or an explicit spec object is supplied); omitting `type` preserves existing specs.
    if (input.type === 'cpu') {
      if (input.cpu) {
        await conn.query(adminQueries.upsertCpuSpec, [
          id,
          input.cpu.socketType,
          input.cpu.coreCount,
          input.cpu.threadCount,
          input.cpu.baseClockGhz,
          input.cpu.boostClockGhz ?? null,
          input.cpu.tdpWatts,
        ]);
      }
      await conn.query(adminQueries.deleteGpuSpec, [id]);
    } else if (input.type === 'gpu') {
      if (input.gpu) {
        await conn.query(adminQueries.upsertGpuSpec, [
          id,
          input.gpu.chipset,
          input.gpu.vramCapacityGb,
          input.gpu.memoryType,
          input.gpu.interface,
          input.gpu.tdpWatts ?? null,
        ]);
      }
      await conn.query(adminQueries.deleteCpuSpec, [id]);
    } else if (input.type === 'other') {
      await conn.query(adminQueries.deleteCpuSpec, [id]);
      await conn.query(adminQueries.deleteGpuSpec, [id]);
    } else if (input.cpu) {
      await conn.query(adminQueries.upsertCpuSpec, [
        id,
        input.cpu.socketType,
        input.cpu.coreCount,
        input.cpu.threadCount,
        input.cpu.baseClockGhz,
        input.cpu.boostClockGhz ?? null,
        input.cpu.tdpWatts,
      ]);
    } else if (input.gpu) {
      await conn.query(adminQueries.upsertGpuSpec, [
        id,
        input.gpu.chipset,
        input.gpu.vramCapacityGb,
        input.gpu.memoryType,
        input.gpu.interface,
        input.gpu.tdpWatts ?? null,
      ]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
  return getProduct(id);
}

export async function deleteProduct(id: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteProduct, [id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
}

// ---------- Listings (platform-wide oversight) ----------

export async function listListings(): Promise<AdminListingDto[]> {
  const [rows] = await adminPool.query<AdminListingRow[]>(adminQueries.listListings);
  return rows.map(mapAdminListing);
}

export async function createListing(input: AdminListingCreate): Promise<AdminListingDto> {
  const conn = await adminPool.getConnection();
  let vendorProductId: number;
  const initialQty = input.quantityOnHand ?? 0;
  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price, listing_status)
       VALUES (?, ?, ?, ?, ?)`,
      [input.vendorId, input.productId, input.vendorSku, input.price, input.status ?? 'active'],
    );
    vendorProductId = result.insertId;
    await conn.query(
      `INSERT INTO Inventory (vendor_product_id, quantity_on_hand, low_stock_threshold)
       VALUES (?, 0, ?)`,
      [vendorProductId, input.lowStockThreshold ?? 5],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }

  if (initialQty > 0) {
    await adminPool.query(`CALL sp_adjust_inventory(?, 'restock', ?, 'Initial stock (admin)')`, [
      vendorProductId,
      initialQty,
    ]);
  }
  const [rows] = await adminPool.query<AdminListingRow[]>(adminQueries.listingById, [vendorProductId]);
  return mapAdminListing(rows[0]);
}

export async function updateListing(vendorProductId: number, input: ListingPatch): Promise<AdminListingDto> {
  const conn = await adminPool.getConnection();
  let stockDelta = 0;
  try {
    await conn.beginTransaction();
    const [existingRows] = await conn.query<RowDataPacket[]>(
      `SELECT vendor_product_id FROM Vendor_Products WHERE vendor_product_id = ? FOR UPDATE`,
      [vendorProductId],
    );
    if (!existingRows[0]) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');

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
    await adminPool.query(`CALL sp_adjust_inventory(?, 'adjustment', ?, 'Admin listing stock update')`, [
      vendorProductId,
      stockDelta,
    ]);
  }
  const [rows] = await adminPool.query<AdminListingRow[]>(adminQueries.listingById, [vendorProductId]);
  return mapAdminListing(rows[0]);
}

export async function deleteListing(vendorProductId: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteAdminListing, [vendorProductId]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
}

// ---------- Orders (platform-wide oversight) ----------

interface AdminOrderListRow extends RowDataPacket {
  order_id: number;
  order_status: string;
  order_date: Date | string;
  completion_date: Date | string | null;
  customer_username: string;
  customer_name: string;
  payment_method: string | null;
  payment_status: string | null;
  transaction_reference: string | null;
  amount_paid: number | null;
  paid_at: Date | string | null;
  item_count: number;
  vendor_count: number;
  vendors: string | null;
}

interface AdminOrderRowDb extends RowDataPacket {
  order_id: number;
  order_status: string;
  shipping_address: string;
  order_date: Date | string;
  completion_date: Date | string | null;
  customer_username: string;
  customer_name: string;
  payment_method: string | null;
  payment_status: string | null;
  transaction_reference: string | null;
  amount_paid: number | null;
  paid_at: Date | string | null;
}

interface AdminShipmentRow extends RowDataPacket {
  shipment_id: number;
  vendor_order_id: number;
  shipment_status: string;
  carrier_name: string | null;
  tracking_number: string | null;
  shipped_at: Date | string | null;
  delivered_at: Date | string | null;
}

function adminPaymentOf(row: {
  payment_method: string | null;
  payment_status: string | null;
  transaction_reference: string | null;
  amount_paid: number | null;
  paid_at: Date | string | null;
}): AdminOrderListItemDto['payment'] {
  if (!row.payment_method && !row.payment_status) return null;
  return {
    method: row.payment_method ?? '',
    status: row.payment_status ?? '',
    reference: row.transaction_reference ?? null,
    amount: Number(row.amount_paid ?? 0),
    paidAt: row.paid_at == null ? null : new Date(row.paid_at).toISOString(),
  };
}

export async function listOrders(): Promise<AdminOrderListItemDto[]> {
  const [rows] = await adminPool.query<AdminOrderListRow[]>(adminQueries.listAdminOrders);
  return rows.map((r) => ({
    id: Number(r.order_id),
    customerName: r.customer_name,
    customerUsername: r.customer_username,
    status: r.order_status,
    orderDate: new Date(r.order_date).toISOString(),
    completionDate: r.completion_date == null ? null : new Date(r.completion_date).toISOString(),
    itemCount: Number(r.item_count ?? 0),
    vendorCount: Number(r.vendor_count ?? 0),
    vendors: r.vendors ?? null,
    payment: adminPaymentOf(r),
  }));
}

export async function getOrder(id: number): Promise<AdminOrderDetailDto> {
  const [orderRows] = await adminPool.query<AdminOrderRowDb[]>(adminQueries.adminOrderById, [id]);
  const order = orderRows[0];
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

  const [voRows] = await adminPool.query<VendorOrderRow[]>(ordersQueries.vendorOrdersForOrder, [id]);
  const voIds = voRows.map((r) => Number(r.vendor_order_id));

  const [itemResult, shipmentResult, totalResult] = await Promise.all([
    voIds.length
      ? adminPool.query<OrderItemRow[]>(ordersQueries.itemsForVendorOrders, [voIds])
      : Promise.resolve<[OrderItemRow[], unknown]>([[], null]),
    voIds.length
      ? adminPool.query<AdminShipmentRow[]>(ordersQueries.shipmentsForVendorOrders, [voIds])
      : Promise.resolve<[AdminShipmentRow[], unknown]>([[], null]),
    adminPool.query<RowDataPacket[]>(ordersQueries.orderTotal, [id]),
  ]);
  const items = itemResult[0];
  const shipments = shipmentResult[0];
  const fnGrandTotal = Number(totalResult[0]?.[0]?.total ?? 0);

  const shipmentByVo = new Map(shipments.map((s) => [Number(s.vendor_order_id), s]));
  const itemsByVo = new Map<number, OrderItemDto[]>();
  for (const item of items) {
    const voId = Number((item as OrderItemRow & { vendor_order_id: number }).vendor_order_id);
    const mapped = mapOrderItem(item);
    if (item.review_id != null) {
      mapped.review = mapReview({
        review_id: Number(item.review_id),
        order_item_id: item.order_item_id,
        product_rating: Number(item.product_rating),
        seller_rating: item.seller_rating == null ? null : Number(item.seller_rating),
        review_text: item.review_text ?? null,
        reviewed_at: item.reviewed_at ?? '',
        product_id: Number((item as { product_id?: number }).product_id ?? 0),
        product_name: item.product_name,
        vendor_id: Number((item as { vendor_id?: number }).vendor_id ?? 0),
        vendor_name: (item as { vendor_name?: string }).vendor_name,
        user_name: (item as { user_name?: string }).user_name,
      } as ReviewRow);
    }
    const list = itemsByVo.get(voId) ?? [];
    list.push(mapped);
    itemsByVo.set(voId, list);
  }

  const vendorOrders = voRows.map((vo) => {
    const ship = shipmentByVo.get(Number(vo.vendor_order_id));
    const row: VendorOrderRow = {
      ...vo,
      shipment_id: ship?.shipment_id ?? null,
      shipment_status: ship?.shipment_status ?? null,
      carrier_name: ship?.carrier_name ?? null,
      tracking_number: ship?.tracking_number ?? null,
      shipped_at: ship?.shipped_at ?? null,
      delivered_at: ship?.delivered_at ?? null,
    };
    return mapVendorOrder(row, itemsByVo.get(Number(vo.vendor_order_id)) ?? []);
  });

  const overallStatus: OverallStatus = deriveOverallStatus(
    order.order_status,
    vendorOrders.map((vo) => vo.status),
  ) as OverallStatus;

  return {
    id: order.order_id,
    customerName: order.customer_name,
    customerUsername: order.customer_username,
    status: order.order_status,
    overallStatus,
    shippingAddress: order.shipping_address,
    orderDate: new Date(order.order_date).toISOString(),
    completionDate: order.completion_date == null ? null : new Date(order.completion_date).toISOString(),
    payment: adminPaymentOf(order),
    grandTotal: Math.round(fnGrandTotal * 100) / 100,
    vendorOrders,
  };
}
