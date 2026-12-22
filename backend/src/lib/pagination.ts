export const PAGE_SIZE = 20;

export function parsePage(value?: string): number {
  return Math.max(1, Math.floor(Number(value)) || 1);
}

export function pageWindow(page: number) {
  return { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };
}

export function paginate<T>(items: T[], total: number, page: number) {
  return {
    items,
    total,
    page,
    page_size: PAGE_SIZE,
    total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
