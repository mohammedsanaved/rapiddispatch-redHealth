import { describe, expect, it, vi } from "vitest";
import { ApiError, listBookings } from "./api-client";

describe("api-client", () => {
  it("throws a clear ApiError when server returns HTML instead of JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "text/html" }),
        json: async () => {
          throw new SyntaxError("Unexpected token '<'");
        },
      })
    );

    await expect(listBookings()).rejects.toThrow(ApiError);
    await expect(listBookings()).rejects.toThrow(
      /non-JSON response|invalid JSON/i
    );
  });
});
