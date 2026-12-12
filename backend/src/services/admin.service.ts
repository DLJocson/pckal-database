/*
    File: backend/src/services/admin.service.ts
    Target Object(s): Users, User_Roles, Roles, Vendors, Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory
    Description: Admin console service: user CRUD with User_Roles sync and bcrypt password hashing, vendor directory/status management, category CRUD with parent-cycle prevention, transactional product + CPU/GPU spec subtype CRUD, and platform-wide listing oversight.
    Prerequisites: backend/src/queries/admin.queries.ts, adminPool (pckal_admin DML + EXECUTE)
*/

import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { adminPool } from '../config/database.config';
import { adminQueries } from '../queries/admin.queries';
import {
  mapAdminCategory,
  mapAdminListing,
  mapAdminProduct,
  mapAdminUser,
  mapAdminVendor,
  type AdminCategoryRow,
  type AdminListingRow,
  type AdminProductRow,
  type AdminUserRow,
  type AdminVendorRow,
} from '../mappers/database-dto.mapper';
import type {
  AdminCategoryDto,
  AdminListingDto,
  AdminProductDto,
  AdminUserDto,
  AdminVendorDto,
} from '../types/dto.types';
import type { z } from 'zod';
import type {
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

async function syncRoles(userId: number, roles: string[]) {
  await adminPool.query(adminQueries.clearUserRoles, [userId]);
  for (const roleName of roles) {
    const [r] = await adminPool.query<RowDataPacket[]>(`SELECT role_id FROM Roles WHERE role_name = ?`, [roleName]);
    if (r[0]) {
      await adminPool.query(adminQueries.addUserRole, [userId, Number(r[0].role_id)]);
    }
  }
}

export async function createUser(input: AdminUserInput): Promise<AdminUserDto> {
  const passwordHash = await hashPassword(input.password);
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.insertUser, [
    input.username,
    input.email,
    passwordHash,
    input.fullName,
    input.phone ?? null,
    input.address ?? null,
    input.status ?? 'active',
  ]);
  await syncRoles(result.insertId, input.roles);
  return getUser(result.insertId);
}

export async function updateUser(id: number, input: AdminUserPatch): Promise<AdminUserDto> {
  const [rows] = await adminPool.query<AdminUserRow[]>(adminQueries.userById, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'User not found.');

  let passwordHash: string | null = null;
  if (input.password) passwordHash = await hashPassword(input.password);

  await adminPool.query(adminQueries.updateUser, [
    input.email ?? null,
    input.fullName ?? null,
    input.phone ?? null,
    input.address ?? null,
    input.status ?? null,
    passwordHash,
    id,
  ]);
  if (input.roles) await syncRoles(id, input.roles);
  return getUser(id);
}

export async function deleteUser(id: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteUser, [id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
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
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.updateVendor, [
    input.storeName ?? null,
    input.description ?? null,
    input.address ?? null,
    input.phone ?? null,
    input.status ?? null,
    id,
  ]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Vendor not found.');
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
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.updateCategory, [
    input.name ?? null,
    input.parentId ?? null,
    input.description ?? null,
    id,
  ]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Category not found.');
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
    const [result] = await conn.query<ResultSetHeader>(adminQueries.updateProduct, [
      input.categoryId ?? null,
      input.name ?? null,
      input.brand ?? null,
      input.modelNumber ?? null,
      input.variant ?? null,
      input.description ?? null,
      id,
    ]);
    if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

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
    } else {
      await conn.query(adminQueries.deleteCpuSpec, [id]);
      await conn.query(adminQueries.deleteGpuSpec, [id]);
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

export async function updateListing(vendorProductId: number, input: ListingPatch): Promise<AdminListingDto> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.updateAdminListing, [
    input.vendorSku ?? null,
    input.price ?? null,
    input.status ?? null,
    vendorProductId,
  ]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
  const [rows] = await adminPool.query<AdminListingRow[]>(adminQueries.listingById, [vendorProductId]);
  return mapAdminListing(rows[0] as AdminListingRow);
}

export async function deleteListing(vendorProductId: number): Promise<void> {
  const [result] = await adminPool.query<ResultSetHeader>(adminQueries.deleteAdminListing, [vendorProductId]);
  if (result.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
}
