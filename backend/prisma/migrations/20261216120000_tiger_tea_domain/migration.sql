ALTER TYPE "Role" RENAME VALUE 'STOREKEEPER' TO 'BARISTA';
ALTER TYPE "TransactionType" RENAME VALUE 'OUTGOING' TO 'CONSUMPTION';

CREATE TYPE "Unit" AS ENUM ('KG', 'L', 'PCS');
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SENT', 'RECEIVED', 'CANCELLED');

ALTER TABLE "Product"
  DROP COLUMN "selling_price",
  ADD COLUMN "barcode" TEXT,
  ADD COLUMN "unit" "Unit" NOT NULL DEFAULT 'PCS',
  ADD COLUMN "par_level" DECIMAL(12,3) NOT NULL DEFAULT 0,
  ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(12,3),
  ALTER COLUMN "quantity" SET DEFAULT 0,
  ALTER COLUMN "min_threshold" SET DATA TYPE DECIMAL(12,3),
  ALTER COLUMN "min_threshold" SET DEFAULT 0;

UPDATE "Product" SET "par_level" = "min_threshold" * 2;

CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");

ALTER TABLE "TransactionItem"
  ALTER COLUMN "ordered_quantity" SET DATA TYPE DECIMAL(12,3),
  ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(12,3);

UPDATE "Transaction" SET "reason" = 'Клієнт: ' || "client_name" WHERE "client_name" IS NOT NULL;

ALTER TABLE "Transaction"
  DROP COLUMN "client_name",
  ADD COLUMN "purchase_order_id" INTEGER;

CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RecipeItem" (
    "id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "RecipeItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Sale" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "note" TEXT,
    "transaction_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SaleItem" (
    "id" TEXT NOT NULL,
    "sale_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "unit_cost" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InventorySession" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "note" TEXT,
    "transaction_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventorySession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InventoryCount" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "expected_qty" DECIMAL(12,3) NOT NULL,
    "actual_qty" DECIMAL(12,3) NOT NULL,
    "difference" DECIMAL(12,3) NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "InventoryCount_pkey" PRIMARY KEY ("id")
);

INSERT INTO "InventorySession" ("id", "user_id", "transaction_id", "created_at")
SELECT "id", "user_id", "transaction_id", "created_at" FROM "InventoryCheck";

INSERT INTO "InventoryCount" ("id", "session_id", "product_id", "expected_qty", "actual_qty", "difference", "price")
SELECT ic."id", ic."id", ic."product_id", ic."expected_qty", ic."actual_qty", ic."difference", p."purchase_price"
FROM "InventoryCheck" ic
JOIN "Product" p ON p."id" = ic."product_id";

UPDATE "TransactionItem" ti
SET "quantity" = ic."difference"
FROM "InventoryCheck" ic
WHERE ic."transaction_id" = ti."transaction_id" AND ic."product_id" = ti."product_id";

DROP TABLE "InventoryCheck";

CREATE TABLE "PurchaseOrder" (
    "id" SERIAL NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "purchase_order_id" INTEGER NOT NULL,
    "product_id" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MenuItem_name_key" ON "MenuItem"("name");
CREATE UNIQUE INDEX "RecipeItem_menu_item_id_product_id_key" ON "RecipeItem"("menu_item_id", "product_id");
CREATE UNIQUE INDEX "Sale_transaction_id_key" ON "Sale"("transaction_id");
CREATE UNIQUE INDEX "InventorySession_transaction_id_key" ON "InventorySession"("transaction_id");
CREATE UNIQUE INDEX "InventoryCount_session_id_product_id_key" ON "InventoryCount"("session_id", "product_id");
CREATE UNIQUE INDEX "PurchaseOrderItem_purchase_order_id_product_id_key" ON "PurchaseOrderItem"("purchase_order_id", "product_id");
CREATE UNIQUE INDEX "Transaction_purchase_order_id_key" ON "Transaction"("purchase_order_id");

ALTER TABLE "TransactionItem" DROP CONSTRAINT "TransactionItem_transaction_id_fkey";
ALTER TABLE "TransactionItem" ADD CONSTRAINT "TransactionItem_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RecipeItem" ADD CONSTRAINT "RecipeItem_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecipeItem" ADD CONSTRAINT "RecipeItem_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InventorySession" ADD CONSTRAINT "InventorySession_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventorySession" ADD CONSTRAINT "InventorySession_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InventoryCount" ADD CONSTRAINT "InventoryCount_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "InventorySession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InventoryCount" ADD CONSTRAINT "InventoryCount_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
