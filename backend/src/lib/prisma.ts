import { Prisma, PrismaClient } from "@prisma/client";

Object.defineProperty(Prisma.Decimal.prototype, "toJSON", {
  value: function toJSON(this: Prisma.Decimal) {
    return this.toNumber();
  },
});

export const prisma = new PrismaClient();
