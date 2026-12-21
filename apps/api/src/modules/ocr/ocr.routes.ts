import type { Express } from "express";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { readIdProof } from "./idProofOcr.service";

/**
 * POST /api/ocr/id-proof  { images: ["data:image/jpeg;base64,..." (front), (back)] }
 * Signed-in hotel staff only. Returns fields to pre-fill the check-in form; nothing is stored or logged.
 */
export function registerOcrRoutes(app: Express, legacyCtx: LegacyRouteContext): void {
  const { resolveAuthorizedHotelRequest } = legacyCtx as any;
  app.post("/api/ocr/id-proof", async (req, res) => {
    const ctx = resolveAuthorizedHotelRequest(req, res);
    if (!ctx) return;
    const images = (Array.isArray(req.body?.images) ? req.body.images : [req.body?.image])
      .map((v: unknown) => String(v || ""))
      .filter((v: string) => v.startsWith("data:image/"));
    if (!images.length) {
      return res.status(400).json({ success: false, error: "Send a JPG or PNG photo of the ID (PDF cannot be read)." });
    }
    try {
      const out = await readIdProof(images);
      res.setHeader("Cache-Control", "no-store");
      return res.json({ success: true, ...out });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Could not read this ID photo. Please fill the details by hand." });
    }
  });
}
