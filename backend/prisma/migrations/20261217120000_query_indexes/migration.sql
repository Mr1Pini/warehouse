CREATE INDEX "InventorySession_created_at_idx" ON "InventorySession"("created_at");

CREATE INDEX "Notification_created_at_idx" ON "Notification"("created_at");

CREATE INDEX "Notification_product_id_kind_is_read_idx" ON "Notification"("product_id", "kind", "is_read");

CREATE INDEX "PurchaseOrder_status_idx" ON "PurchaseOrder"("status");

CREATE INDEX "PurchaseOrderItem_product_id_idx" ON "PurchaseOrderItem"("product_id");

CREATE INDEX "Sale_created_at_idx" ON "Sale"("created_at");

CREATE INDEX "Sale_user_id_created_at_idx" ON "Sale"("user_id", "created_at");

CREATE INDEX "SaleItem_sale_id_idx" ON "SaleItem"("sale_id");

CREATE INDEX "Transaction_created_at_idx" ON "Transaction"("created_at");

CREATE INDEX "Transaction_type_created_at_idx" ON "Transaction"("type", "created_at");

CREATE INDEX "Transaction_user_id_created_at_idx" ON "Transaction"("user_id", "created_at");

CREATE INDEX "Transaction_supplier_id_created_at_idx" ON "Transaction"("supplier_id", "created_at");

CREATE INDEX "TransactionItem_transaction_id_idx" ON "TransactionItem"("transaction_id");

CREATE INDEX "TransactionItem_product_id_idx" ON "TransactionItem"("product_id");

