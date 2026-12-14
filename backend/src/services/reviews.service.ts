/*
    File: backend/src/services/reviews.service.ts
    Target Object(s): Reviews, Order_Items, Vendor_Orders, Orders, Payments, Users
    Description: Verified-buyer review service. A review is allowed only when the order_item belongs to the requesting user's order, the parent payment succeeded, and the vendor suborder is 'completed'. Persists product_rating and seller_rating (seller defaults to product rating when omitted) plus review_text.
    Prerequisites: appPool (INSERT on Reviews), database/01_schema Reviews constraints
*/

import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { appPool, readonlyPool } from '../config/database.config';
import { mapReview, type ReviewRow } from '../mappers/database-dto.mapper';
import type { CreateReviewRequest, ReviewDto, UpdateReviewRequest } from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';

interface EligibilityRow extends RowDataPacket {
  order_item_id: number;
  user_id: number;
  payment_status: string | null;
  vendor_order_status: string;
}

interface OwnedReviewRow extends RowDataPacket {
  review_id: number;
  user_id: number;
  product_rating: number;
}

const REVIEW_DETAIL_SQL = `
  SELECT r.review_id, r.order_item_id, r.product_rating, r.seller_rating,
         r.review_text, r.reviewed_at,
         p.product_id, p.product_name, vo.vendor_id, v.store_name AS vendor_name,
         u.full_name AS user_name
    FROM Reviews r
    JOIN Order_Items oi ON oi.order_item_id = r.order_item_id
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Users u ON u.user_id = o.user_id
   WHERE r.review_id = ?`;

export async function createReview(userId: number, orderItemId: number, input: CreateReviewRequest): Promise<ReviewDto> {
  const [rows] = await readonlyPool.query<EligibilityRow[]>(
    `SELECT oi.order_item_id, o.user_id, pay.payment_status, vo.vendor_order_status
       FROM Order_Items oi
       JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
       JOIN Orders o ON o.order_id = vo.order_id
       LEFT JOIN Payments pay ON pay.order_id = o.order_id
      WHERE oi.order_item_id = ?`,
    [orderItemId],
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Order item not found.');
  if (row.user_id !== userId) throw new HttpError(403, 'FORBIDDEN', 'You can only review your own purchases.');
  if (row.payment_status !== 'succeeded') {
    throw new HttpError(400, 'PAYMENT_NOT_SETTLED', 'Reviews are only allowed after payment succeeds.');
  }
  if (row.vendor_order_status !== 'completed') {
    throw new HttpError(400, 'ORDER_NOT_COMPLETED', 'Reviews are only allowed on completed orders.');
  }

  const [existing] = await readonlyPool.query<RowDataPacket[]>(
    `SELECT review_id FROM Reviews WHERE order_item_id = ?`,
    [orderItemId],
  );
  if (existing[0]) throw new HttpError(409, 'CONFLICT', 'This item already has a review.');

  const sellerRating = input.sellerRating ?? input.productRating;
  let insertId: number;
  try {
    const [result] = await appPool.query<ResultSetHeader>(
      `INSERT INTO Reviews (order_item_id, product_rating, seller_rating, review_text)
       VALUES (?, ?, ?, ?)`,
      [orderItemId, input.productRating, sellerRating, input.reviewText ?? null],
    );
    insertId = result.insertId;
  } catch (err) {
    if ((err as { errno?: number })?.errno === 1062) {
      throw new HttpError(409, 'CONFLICT', 'This item already has a review.');
    }
    throw err;
  }

  const [reviewRows] = await readonlyPool.query<ReviewRow[]>(REVIEW_DETAIL_SQL, [insertId]);
  return mapReview(reviewRows[0]);
}

export async function updateReview(userId: number, reviewId: number, input: UpdateReviewRequest): Promise<ReviewDto> {
  const [rows] = await readonlyPool.query<OwnedReviewRow[]>(
    `SELECT r.review_id, r.product_rating, o.user_id
       FROM Reviews r
       JOIN Order_Items oi ON oi.order_item_id = r.order_item_id
       JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
       JOIN Orders o ON o.order_id = vo.order_id
      WHERE r.review_id = ?`,
    [reviewId],
  );
  const existing = rows[0];
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Review not found.');
  if (existing.user_id !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'You can only edit your own reviews.');
  }

  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.productRating !== undefined) {
    sets.push('product_rating = ?');
    params.push(input.productRating);
  }
  if (input.sellerRating !== undefined) {
    sets.push('seller_rating = ?');
    params.push(input.sellerRating);
  }
  if (input.reviewText !== undefined) {
    sets.push('review_text = ?');
    params.push(input.reviewText);
  }

  if (sets.length > 0) {
    params.push(reviewId);
    await appPool.query(`UPDATE Reviews SET ${sets.join(', ')} WHERE review_id = ?`, params);
  }

  const [updatedRows] = await readonlyPool.query<ReviewRow[]>(REVIEW_DETAIL_SQL, [reviewId]);
  return mapReview(updatedRows[0]);
}
