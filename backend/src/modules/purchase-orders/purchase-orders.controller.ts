import { asString, asyncHandler } from "../../lib/http";
import * as ordersService from "./purchase-orders.service";

export const suggestionsHandler = asyncHandler(async (_req, res) => {
  res.status(200).json(await ordersService.getSuggestions());
});

export const generateOrdersHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await ordersService.generateOrders(req.user!.userId, req.body));
});

export const listOrdersHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await ordersService.listOrders({ status: asString(req.query.status), page: asString(req.query.page) }),
  );
});

export const createOrderHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await ordersService.createOrder(req.user!.userId, req.body));
});

export const getOrderHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await ordersService.getOrderById(ordersService.parseOrderId(req.params.id)));
});

export const updateOrderHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await ordersService.updateOrder(ordersService.parseOrderId(req.params.id), req.body));
});

export const sendOrderHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await ordersService.sendOrder(ordersService.parseOrderId(req.params.id)));
});

export const cancelOrderHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await ordersService.cancelOrder(ordersService.parseOrderId(req.params.id)));
});

export const receiveOrderHandler = asyncHandler(async (req, res) => {
  res
    .status(201)
    .json(await ordersService.receiveOrder(req.user!.userId, ordersService.parseOrderId(req.params.id), req.body));
});
