/*
    File: backend/src/services/checkout.service.ts
    Target Object(s): sp_checkout_cart, Shopping_Carts, Orders
    Description: Atomic checkout service. Invokes CALL sp_checkout_cart inside a single mysql2 connection session, reads the OUT order_id user variable, and returns the created order summary. All stock deduction, payment creation, and vendor-order splitting are enforced by the stored procedure.
    Prerequisites: database/04_programmability sp_checkout_cart; appPool connection
*/

import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { appPool } from '../config/database.config';
import { cartQueries } from '../queries/cart.queries';
import { ordersQueries } from '../queries/orders.queries';
import { HttpError } from '../middleware/authentication.middleware';
import type { CheckoutRequest, OrderSummaryDto } from '../types/dto.types';

export async function checkout(userId: number, input: CheckoutRequest): Promise<OrderSummaryDto> {
  const conn = await appPool.getConnection();
  try {
    await conn.beginTransaction();

    const [cartRows] = await conn.query<RowDataPacket[]>(cartQueries.findActiveCart, [userId]);
    const cart = cartRows[0];
    if (!cart) throw new HttpError(400, 'EMPTY_CART', 'No active cart found for this user.');

    const [itemRows] = await conn.query<RowDataPacket[]>(cartQueries.cartItems, [cart.cart_id]);
    if (itemRows.length === 0) throw new HttpError(400, 'EMPTY_CART', 'Cart is empty.');

    // sp_checkout_cart(cart_id, user_id, shipping_address, payment_method, transaction_reference, OUT order_id)
    await conn.query(cartQueries.checkoutCall, [
      cart.cart_id,
      userId,
      input.shippingAddress,
      input.paymentMethod,
      input.transactionReference ?? null,
    ]);
    const [idRows] = await conn.query<RowDataPacket[]>(cartQueries.readOrderId);
    const orderId = Number(idRows[0]?.order_id);
    if (!orderId) throw new HttpError(500, 'CHECKOUT_FAILED', 'Checkout did not produce an order.');

    await conn.commit();

    const summary = await getOrderSummary(orderId);
    return summary;
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
}

export async function getOrderSummary(orderId: number): Promise<OrderSummaryDto> {
  const [orderRows] = await appPool.query<RowDataPacket[]>(ordersQueries.orderById, [orderId, -1]);
  // orderById filters by user; for summary use a direct lookup instead.
  const [rows] = await appPool.query<RowDataPacket[]>(
    `SELECT order_id, order_status FROM Orders WHERE order_id = ?`,
    [orderId],
  );
  void orderRows;
  const order = rows[0];
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

  const [voRows] = await appPool.query<RowDataPacket[]>(
    `SELECT vendor_order_id FROM Vendor_Orders WHERE order_id = ?`,
    [orderId],
  );
  const ids = voRows.map((r) => Number(r.vendor_order_id));
  let itemCount = 0;
  let grandTotal = 0;
  if (ids.length > 0) {
    const [itemRows] = await appPool.query<RowDataPacket[]>(ordersQueries.itemsForVendorOrders, [ids]);
    itemCount = itemRows.length;
    grandTotal = itemRows.reduce(
      (s, r) => s + (Number(r.unit_price_before_discount) - Number(r.discount_applied_per_unit)) * Number(r.quantity),
      0,
    );
  }
  grandTotal = Math.round(grandTotal * 100) / 100;

  return {
    orderId,
    status: String(order.order_status),
    overallStatus: deriveOverallStatus(order.order_status, []),
    itemCount,
    grandTotal,
    vendorCount: ids.length,
  };
}

export function deriveOverallStatus(orderStatus: string, vendorStatuses: string[]): string {
  if (orderStatus === 'cancelled') return 'cancelled';
  if (orderStatus === 'completed') return 'completed';
  if (vendorStatuses.length === 0) return 'pending';
  const shipped = vendorStatuses.filter((s) => s === 'shipped').length;
  const completed = vendorStatuses.filter((s) => s === 'completed').length;
  const anyShipped = vendorStatuses.some((s) => s === 'shipped' || s === 'completed');
  if (anyShipped && (shipped + completed) < vendorStatuses.length) return 'partially_shipped';
  if (shipped + completed === vendorStatuses.length && shipped > 0) return 'shipped';
  return orderStatus === 'processing' ? 'processing' : 'pending';
}
