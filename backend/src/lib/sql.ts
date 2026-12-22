import { Prisma, TransactionType } from "@prisma/client";

export function utcTimestamp(date: Date): Prisma.Sql {
  return Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
}

export function transactionTypeValue(type: TransactionType): Prisma.Sql {
  return Prisma.sql`${type}::"TransactionType"`;
}
