export { default as productsRouter } from "./products.routes";
export { STOCK_STATUSES, consumptionForecast, stockStatus } from "./products.service";
export type { ConsumptionForecast, StockLevels, StockStatus } from "./products.service";
export { createProductSchema, updateProductSchema } from "./products.schema";
