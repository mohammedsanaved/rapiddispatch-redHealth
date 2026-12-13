import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { createContainer } from "./container.js";

describe("GET /health", () => {
  it("returns 200 ok", async () => {
    const app = createApp(createContainer());
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("returns 404 for unknown routes", async () => {
    const app = createApp(createContainer());
    const res = await request(app).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: "NOT_FOUND", message: "Route not found" });
  });
});
