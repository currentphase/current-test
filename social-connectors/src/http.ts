import { z } from "zod";
import { DeliveryError } from "./contracts.js";

interface RequestOptions {
  body?: object;
  bearer?: string;
  headers?: Record<string, string>;
  publishing?: boolean;
}

export class PlatformHttp {
  constructor(private readonly request: typeof fetch = fetch) {}

  async json<T>(url: string, schema: z.ZodType<T>, options: RequestOptions = {}): Promise<T> {
    return this.send(url, schema, options, response => response.json());
  }

  async text<T>(url: string, schema: z.ZodType<T>, options: RequestOptions): Promise<T> {
    return this.send(url, schema, options, response => response.text());
  }

  private async send<T>(url: string, schema: z.ZodType<T>, options: RequestOptions, read: (response: Response) => Promise<unknown>) {
    const headers = new Headers(options.headers);
    if (options.body) headers.set("Content-Type", "application/json");
    if (options.bearer) headers.set("Authorization", `Bearer ${options.bearer}`);
    const writing = options.publishing === true;
    try {
      const response = await this.request(url, {
        method: options.body ? "POST" : "GET",
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        const rejected = response.status >= 400 && response.status < 500 && response.status !== 408;
        throw new DeliveryError(`HTTP_${response.status}`, writing && !rejected);
      }
      const result = schema.safeParse(await read(response));
      if (!result.success) throw new DeliveryError("INVALID_RESPONSE", writing);
      return result.data;
    } catch (error) {
      // Network errors may include a URL containing a bot token or webhook secret.
      if (error instanceof DeliveryError) throw error;
      throw new DeliveryError("NETWORK_ERROR", writing);
    }
  }
}
