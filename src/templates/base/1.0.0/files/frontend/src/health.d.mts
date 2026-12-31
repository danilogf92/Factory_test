export type Health = { status: "READY" | "DEGRADED"; mongodb: "UP" | "DOWN"; redis: "UP" | "DOWN" };
export function readHealth(fetcher?: typeof fetch, signal?: AbortSignal): Promise<Health>;
