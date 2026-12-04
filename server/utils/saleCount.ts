/** The parts of Durable Object storage the sale counter uses (and the memory counter imitates). */
export interface SaleCounterStorage {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
}

/**
 * Counts one purchase at the sale price, once per payment. `payment` is a
 * keyed hash of the payment ID.
 */
export async function countSale(storage: SaleCounterStorage, payment: string): Promise<{ sold: number; counted: boolean }> {
  const sold = (await storage.get<number>('sold')) ?? 0;
  const key = `paid:${payment}`;
  if (await storage.get<boolean>(key)) return { sold, counted: false };
  await storage.put(key, true);
  await storage.put('sold', sold + 1);
  return { sold: sold + 1, counted: true };
}

/** A storage in memory: the Node build and the tests. */
export function memorySaleStorage(): SaleCounterStorage {
  const map = new Map<string, unknown>();
  return {
    get: async <T>(key: string) => map.get(key) as T | undefined,
    put: async <T>(key: string, value: T) => {
      map.set(key, value);
    },
  };
}
