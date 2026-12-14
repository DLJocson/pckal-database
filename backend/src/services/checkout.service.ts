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
  const shippingAddress = input.shippingAddress.trim();
  if (!shippingAddress) {
    throw new HttpError(400, 'VALIDATION', 'Shipping address cannot be blank.');
  }
  const txnRef =
    input.paymentMethod === 'cash_on_delivery' ? null : input.transactionReference?.trim() || null;

  const conn = await appPool.getConnection();
  try {
    const [cartRows] = await conn.query<RowDataPacket[]>(cartQueries.findActiveCart, [userId]);
    const cart = cartRows[0];
    if (!cart) throw new HttpError(400, 'EMPTY_CART', 'No active cart found for this user.');

    const [itemRows] = await conn.query<RowDataPacket[]>(cartQueries.cartItems, [cart.cart_id]);
    if (itemRows.length === 0) throw new HttpError(400, 'EMPTY_CART', 'Cart is empty.');

    // sp_checkout_cart manages its own START TRANSACTION / COMMIT / ROLLBACK;
    // execute on a single dedicated session connection so @pckal_order_id stays scoped.
    await conn.query('SET @pckal_order_id = NULL');
    await conn.query(cartQueries.checkoutCall, [
      cart.cart_id,
      userId,
      shippingAddress,
      input.paymentMethod,
      txnRef,
    ]);
    const [idRows] = await conn.query<RowDataPacket[]>(cartQueries.readOrderId);
    const orderId = Number(idRows[0]?.order_id);
    if (!orderId) throw new HttpError(500, 'CHECKOUT_FAILED', 'Checkout did not produce an order.');

    return await getOrderSummary(orderId);
  } finally {
    conn.release();
  }
}

export async function getOrderSummary(orderId: number): Promise<OrderSummaryDto> {
  const [rows] = await appPool.query<RowDataPacket[]>(
    `SELECT order_id, order_status FROM Orders WHERE order_id = ?`,
    [orderId],
  );
  const order = rows[0];
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

  const [voRows, totalRes] = await Promise.all([
    appPool.query<RowDataPacket[]>(
      `SELECT vendor_order_id, vendor_order_status FROM Vendor_Orders WHERE order_id = ?`,
      [orderId],
    ),
    appPool.query<RowDataPacket[]>(ordersQueries.orderTotal, [orderId]),
  ]);
  const suborders = voRows[0];
  const ids = suborders.map((r) => Number(r.vendor_order_id));
  let itemCount = 0;
  if (ids.length > 0) {
    const [itemRows] = await appPool.query<RowDataPacket[]>(ordersQueries.itemsForVendorOrders, [ids]);
    itemCount = itemRows.length;
  }
  const grandTotal = Math.round(Number(totalRes[0][0]?.total ?? 0) * 100) / 100;

  return {
    orderId,
    status: String(order.order_status),
    overallStatus: deriveOverallStatus(
      String(order.order_status),
      suborders.map((r) => String(r.vendor_order_status)),
    ),
    itemCount,
    grandTotal,
    vendorCount: ids.length,
  };
}

export function deriveOverallStatus(orderStatus: string, vendorStatuses: string[]): string {
  if (orderStatus === 'cancelled') return 'cancelled';
  if (orderStatus === 'completed') return 'completed';
  if (vendorStatuses.length === 0) return 'pending';

  const active = vendorStatuses.filter((s) => s !== 'cancelled');
  if (active.length === 0) return 'cancelled';

  const completed = active.filter((s) => s === 'completed').length;
  const shipped = active.filter((s) => s === 'shipped').length;
  if (completed === active.length) return 'completed';

  const anyShipped = shipped > 0 || completed > 0;
  if (anyShipped && shipped + completed < active.length) return 'partially_shipped';
  if (shipped + completed === active.length && shipped > 0) return 'shipped';
  if (active.some((s) => s === 'processing') || orderStatus === 'processing') return 'processing';
  return 'pending';
}
