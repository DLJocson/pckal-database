/*
    File: backend/src/services/orders.service.ts
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews; ordersQueries
    Description: Customer order service: list/detail with nested vendor suborders, items, payment, latest shipment per suborder, and the derived overall_status (pending/processing/partially_shipped/shipped/completed/cancelled) computed from suborder + shipment progress without altering Orders.order_status.
    Prerequisites: backend/src/queries/orders.queries.ts, readonly pool, deriveOverallStatus from checkout.service
*/

import type { RowDataPacket } from 'mysql2';
import { appPool, readonlyPool } from '../config/database.config';
import { ordersQueries } from '../queries/orders.queries';
import {
  mapOrderItem,
  mapReview,
  mapVendorOrder,
  type OrderItemRow,
  type ReviewRow,
  type VendorOrderRow,
} from '../mappers/database-dto.mapper';
import type { OrderDto, OverallStatus } from '../types/dto.types';
import { deriveOverallStatus } from './checkout.service';
import { HttpError } from '../middleware/authentication.middleware';

interface OrderRowDb extends RowDataPacket {
  order_id: number;
  order_status: string;
  shipping_address: string;
  order_date: Date | string;
  completion_date: Date | string | null;
  payment_method: string | null;
  payment_status: string | null;
  transaction_reference: string | null;
  amount_paid: number | null;
  paid_at: Date | string | null;
}

interface ShipmentRow extends RowDataPacket {
  shipment_id: number;
  vendor_order_id: number;
  shipment_status: string;
  carrier_name: string | null;
  tracking_number: string | null;
  shipped_at: Date | string | null;
  delivered_at: Date | string | null;
}

function paymentOf(row: OrderRowDb): OrderDto['payment'] {
  if (!row.payment_method && !row.payment_status) return null;
  return {
    method: row.payment_method ?? '',
    status: row.payment_status ?? '',
    reference: row.transaction_reference ?? null,
    amount: Number(row.amount_paid ?? 0),
    paidAt: row.paid_at == null ? null : new Date(row.paid_at).toISOString(),
  };
}

export async function listOrders(userId: number) {
  const [rows] = await readonlyPool.query<RowDataPacket[]>(ordersQueries.listUserOrders, [userId]);
  return rows.map((r) => ({
    id: Number(r.order_id),
    status: String(r.order_status),
    orderDate: new Date(r.order_date).toISOString(),
    completionDate: r.completion_date == null ? null : new Date(r.completion_date).toISOString(),
    itemCount: Number(r.item_count ?? 0),
    payment: paymentOf(r as OrderRowDb),
  }));
}

export async function getOrder(userId: number, orderId: number): Promise<OrderDto> {
  const [orderRows] = await readonlyPool.query<OrderRowDb[]>(ordersQueries.orderById, [orderId, userId]);
  const order = orderRows[0];
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

  const [voRows] = await readonlyPool.query<VendorOrderRow[]>(ordersQueries.vendorOrdersForOrder, [orderId]);
  const voIds = voRows.map((r) => Number(r.vendor_order_id));

  const [itemResult, shipmentResult, totalResult] = await Promise.all([
    voIds.length
      ? readonlyPool.query<OrderItemRow[]>(ordersQueries.itemsForVendorOrders, [voIds])
      : Promise.resolve<[OrderItemRow[], unknown]>([[], null]),
    voIds.length
      ? readonlyPool.query<ShipmentRow[]>(ordersQueries.shipmentsForVendorOrders, [voIds])
      : Promise.resolve<[ShipmentRow[], unknown]>([[], null]),
    appPool.query<RowDataPacket[]>(ordersQueries.orderTotal, [orderId]),
  ]);
  const items = itemResult[0];
  const shipments = shipmentResult[0];
  const fnGrandTotal = Number(totalResult[0]?.[0]?.total ?? 0);

  const shipmentByVo = new Map(shipments.map((s) => [Number(s.vendor_order_id), s]));
  const itemsByVo = new Map<number, ReturnType<typeof mapOrderItem>[]>();
  for (const item of items) {
    const voId = Number((item as OrderItemRow & { vendor_order_id: number }).vendor_order_id);
    const mapped = mapOrderItem(item);
    // Enrich the embedded review with product/vendor/reviewer context.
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

  const paymentOk = order.payment_status === 'succeeded';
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
    const dto = mapVendorOrder(row, itemsByVo.get(Number(vo.vendor_order_id)) ?? []);
    const suborderCompleted = vo.vendor_order_status === 'completed';
    for (const item of dto.items) {
      item.reviewable = item.review == null && suborderCompleted && paymentOk;
    }
    return dto;
  });

  const overallStatus: OverallStatus = deriveOverallStatus(
    order.order_status,
    vendorOrders.map((vo) => vo.status),
  ) as OverallStatus;

  return {
    id: order.order_id,
    status: order.order_status,
    overallStatus,
    shippingAddress: order.shipping_address,
    orderDate: new Date(order.order_date).toISOString(),
    completionDate: order.completion_date == null ? null : new Date(order.completion_date).toISOString(),
    payment: paymentOf(order),
    grandTotal: Math.round(fnGrandTotal * 100) / 100,
    vendorOrders,
  };
}
