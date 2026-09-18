import { prisma } from "../../lib/prisma";

export async function listUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      full_name: true,
      email: true,
      role: true,
      is_active: true,
      created_at: true,
    },
    orderBy: { created_at: "asc" },
  });
}
