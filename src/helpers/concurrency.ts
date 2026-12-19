/**
 * Runs `worker` over `items` with at most `limit` promises in flight and returns the
 * results in the order of the items.
 *
 * A big query is split into hundreds of `workitemsbatch` POSTs. Firing them all at once
 * makes Chromium open a whole burst of connections to the TFS host, and this server answers
 * some of them with `ERR_HTTP_1_1_REQUIRED` instead of the batch; a small pool keeps the
 * load on it sane. The results stay in order, so callers can rely on them positionally.
 */
export async function mapWithConcurrency<T, R>(
    items: T[],
    limit: number,
    worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
    if (!items.length) return [];

    const results = new Array<R>(items.length);
    const poolSize = Math.max(1, Math.min(limit, items.length));
    let next = 0;

    const run = async () => {
        while (next < items.length) {
            const index = next++;
            results[index] = await worker(items[index], index);
        }
    };

    await Promise.all(Array.from({ length: poolSize }, run));

    return results;
}
