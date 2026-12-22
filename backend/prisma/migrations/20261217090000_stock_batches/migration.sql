CREATE TYPE "NotificationKind" AS ENUM ('DEFICIT', 'EXPIRY');

ALTER TABLE "Notification" ADD COLUMN     "batch_id" TEXT,
ADD COLUMN     "kind" "NotificationKind" NOT NULL DEFAULT 'DEFICIT';

ALTER TABLE "Product" ADD COLUMN     "shelf_life_days" INTEGER;

CREATE TABLE "StockBatch" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "transaction_item_id" TEXT,
    "initial_qty" DECIMAL(12,3) NOT NULL,
    "remaining_qty" DECIMAL(12,3) NOT NULL,
    "expires_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockBatch_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StockBatch_transaction_item_id_key" ON "StockBatch"("transaction_item_id");

CREATE INDEX "StockBatch_product_id_remaining_qty_idx" ON "StockBatch"("product_id", "remaining_qty");

CREATE INDEX "StockBatch_expires_at_idx" ON "StockBatch"("expires_at");

CREATE UNIQUE INDEX "Notification_batch_id_kind_key" ON "Notification"("batch_id", "kind");

ALTER TABLE "StockBatch" ADD CONSTRAINT "StockBatch_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockBatch" ADD CONSTRAINT "StockBatch_transaction_item_id_fkey" FOREIGN KEY ("transaction_item_id") REFERENCES "TransactionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Notification" ADD CONSTRAINT "Notification_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "StockBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;


INSERT INTO "StockBatch" ("id", "product_id", "initial_qty", "remaining_qty", "received_at")
SELECT gen_random_uuid()::text, "id", "quantity", "quantity", CURRENT_TIMESTAMP
FROM "Product"
WHERE "quantity" > 0;
