ALTER TABLE "User" ALTER COLUMN "full_name" TYPE TEXT COLLATE "uk-x-icu";

ALTER TABLE "Supplier" ALTER COLUMN "name" TYPE TEXT COLLATE "uk-x-icu";

ALTER TABLE "Product"
  ALTER COLUMN "name" TYPE TEXT COLLATE "uk-x-icu",
  ALTER COLUMN "category" TYPE TEXT COLLATE "uk-x-icu";

ALTER TABLE "MenuItem"
  ALTER COLUMN "name" TYPE TEXT COLLATE "uk-x-icu",
  ALTER COLUMN "category" TYPE TEXT COLLATE "uk-x-icu";

ALTER TABLE "Transaction" ALTER COLUMN "reason" TYPE TEXT COLLATE "uk-x-icu";
