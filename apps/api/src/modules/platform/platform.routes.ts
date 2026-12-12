// Promotional banners (SuperAdmin → mobile app / admin), per-hotel theme colours, and support chat
// (help bot + live chat with the SuperAdmin team).
import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { getMongoDatabase } from "../../legacy/core";
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { answerSupportQuestion } from "./supportBot";

const BANNERS = "platform_banners";
const THEMES = "hotel_themes";
const CHATS = "support_chats";

const MAX_IMAGE_CHARS = 1_500_000; // ~1.1 MB image as a data URL
const MAX_MESSAGE_CHARS = 2000;
const MAX_MESSAGES = 500;
const HEX = /^#[0-9a-f]{6}$/i;

export const THEME_PRESETS: Record<string, { primary: string; accent: string }> = {
  espresso: { primary: "#3B2A1E", accent: "#C9A24A" },
  ocean: { primary: "#0F3D5E", accent: "#2BB3C0" },
  forest: { primary: "#1F4D3A", accent: "#D4A84B" },
  royal: { primary: "#3A2463", accent: "#E0B04E" },
  maroon: { primary: "#5E1B26", accent: "#D9A441" },
  slate: { primary: "#1F2933", accent: "#4F8CF0" },
};

const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const nowIso = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;

export function isBannerLive(b: any, now = nowIso()): boolean {
  if (!b || b.enabled === false) return false;
  if (b.startAt && String(b.startAt) > now) return false;
  if (b.endAt && String(b.endAt) < now) return false;
  return true;
}

export function sanitizeBanner(input: any, existing: any = null): { banner?: any; error?: string } {
  const title = str(input?.title, 120);
  const imageUrl = String(input?.imageUrl ?? existing?.imageUrl ?? "").trim();
  if (!title && !imageUrl) return { error: "Add a title or an image." };
  if (imageUrl && !/^(https:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(imageUrl)) {
    return { error: "Image must be an https:// link or an uploaded PNG / JPG / WEBP." };
  }
  if (imageUrl.length > MAX_IMAGE_CHARS) return { error: "Image is too large (max about 1 MB)." };
  const linkUrl = str(input?.linkUrl, 500);
  if (linkUrl && !/^(https?:\/\/|tel:|mailto:|https:\/\/wa\.me\/)/i.test(linkUrl)) return { error: "Link must start with https://, tel: or mailto:." };
  const audience = ["app", "admin", "both"].includes(input?.audience) ? input.audience : "app";
  const bg = HEX.test(String(input?.backgroundColor || "")) ? String(input.backgroundColor) : "#3B2A1E";
  return {
    banner: {
      _id: existing?._id || newId("BNR"),
      id: existing?.id || existing?._id || undefined,
      title,
      subtitle: str(input?.subtitle, 200),
      ctaLabel: str(input?.ctaLabel, 40),
      linkUrl,
      imageUrl,
      backgroundColor: bg,
      audience,
      enabled: input?.enabled !== false,
      startAt: str(input?.startAt, 40) || "",
      endAt: str(input?.endAt, 40) || "",
      sortOrder: Number.isFinite(Number(input?.sortOrder)) ? Number(input.sortOrder) : 0,
      createdAt: existing?.createdAt || nowIso(),
      updatedAt: nowIso(),
    },
  };
}

function publicBanner(b: any) {
  return {
    id: String(b._id),
    title: b.title,
    subtitle: b.subtitle,
    ctaLabel: b.ctaLabel,
    linkUrl: b.linkUrl,
    imageUrl: b.imageUrl,
    backgroundColor: b.backgroundColor,
    audience: b.audience,
    enabled: b.enabled !== false,
    startAt: b.startAt,
    endAt: b.endAt,
    sortOrder: b.sortOrder || 0,
    updatedAt: b.updatedAt,
  };
}

function chatSummary(c: any) {
  const msgs = Array.isArray(c.messages) ? c.messages : [];
  const last = msgs[msgs.length - 1];
  return {
    id: String(c._id),
    hotelId: c.hotelId,
    hotelName: c.hotelName,
    userName: c.userName,
    status: c.status,
    assignedTo: c.assignedTo || "",
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    lastMessage: last ? { from: last.from, text: String(last.text || "").slice(0, 140), at: last.at } : null,
    unreadForAgent: msgs.filter((m: any) => m.from === "hotel" && (!c.agentReadAt || m.at > c.agentReadAt)).length,
  };
}

function chatFull(c: any, agentName?: string) {
  const full: any = { ...chatSummary(c), messages: Array.isArray(c.messages) ? c.messages : [] };
  if (agentName !== undefined) full.canReply = c.status !== "closed" && (!c.assignedTo || c.assignedTo === agentName);
  return full;
}

export function registerPlatformRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot !== "main") return;
  const { resolveCallerIdentity, persistNotificationsBatch } = legacyCtx as any;

  const auth = (req: Request, res: Response) => {
    const caller = resolveCallerIdentity(req);
    if (!caller.authenticated) {
      res.status(401).json({ success: false, error: "Please sign in again." });
      return null;
    }
    return caller;
  };
  const superAdmin = (req: Request, res: Response) => {
    const caller = auth(req, res);
    if (!caller) return null;
    if (caller.role !== "SuperAdmin") {
      res.status(403).json({ success: false, error: "Only SuperAdmin can do this." });
      return null;
    }
    return caller;
  };
  const hotelUser = (req: Request, res: Response) => {
    const caller = auth(req, res);
    if (!caller) return null;
    if (caller.role === "SuperAdmin" || !caller.hotelId || caller.hotelId === "SUPERADMIN") {
      res.status(400).json({ success: false, error: "Open this from a hotel login." });
      return null;
    }
    return caller;
  };
  const fail = (res: Response, msg: string) => res.status(500).json({ success: false, error: msg });

  // ---------------- Banners ----------------
  app.get("/api/platform/banners", async (req, res) => {
    if (!auth(req, res)) return;
    try {
      const db = await getMongoDatabase();
      const audience = String(req.query.audience || "app");
      const all = await db.collection(BANNERS).find({}).toArray();
      const now = nowIso();
      const live = all
        .filter((b: any) => isBannerLive(b, now) && (b.audience === "both" || b.audience === audience))
        .sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))
        .map(publicBanner);
      return res.json({ success: true, banners: live });
    } catch {
      return fail(res, "Could not load banners.");
    }
  });

  app.get("/api/superadmin/banners", async (req, res) => {
    if (!superAdmin(req, res)) return;
    try {
      const db = await getMongoDatabase();
      const all = await db.collection(BANNERS).find({}).toArray();
      all.sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0));
      return res.json({ success: true, banners: all.map(publicBanner) });
    } catch {
      return fail(res, "Could not load banners.");
    }
  });

  const saveBanner = async (req: Request, res: Response, id?: string) => {
    if (!superAdmin(req, res)) return;
    try {
      const db = await getMongoDatabase();
      const existing = id ? await db.collection(BANNERS).findOne({ _id: id as any }) : null;
      if (id && !existing) return res.status(404).json({ success: false, error: "Banner not found." });
      const { banner, error } = sanitizeBanner(req.body || {}, existing);
      if (error) return res.status(400).json({ success: false, error });
      delete banner.id;
      await db.collection(BANNERS).replaceOne({ _id: banner._id }, banner, { upsert: true });
      return res.status(id ? 200 : 201).json({ success: true, banner: publicBanner(banner) });
    } catch {
      return fail(res, "Could not save the banner.");
    }
  };
  app.post("/api/superadmin/banners", (req, res) => saveBanner(req, res));
  app.put("/api/superadmin/banners/:id", (req, res) => saveBanner(req, res, String(req.params.id)));
  app.delete("/api/superadmin/banners/:id", async (req, res) => {
    if (!superAdmin(req, res)) return;
    try {
      const db = await getMongoDatabase();
      await db.collection(BANNERS).deleteOne({ _id: String(req.params.id) as any });
      return res.json({ success: true });
    } catch {
      return fail(res, "Could not delete the banner.");
    }
  });

  // ---------------- Theme (per hotel) ----------------
  app.get("/api/hotels/theme", async (req, res) => {
    const caller = auth(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const doc: any = await db.collection(THEMES).findOne({ _id: String(caller.hotelId) as any });
      return res.json({
        success: true,
        presets: THEME_PRESETS,
        theme: doc ? { preset: doc.preset, primary: doc.primary, accent: doc.accent } : { preset: "espresso", ...THEME_PRESETS.espresso },
      });
    } catch {
      return fail(res, "Could not load the theme.");
    }
  });

  app.put("/api/hotels/theme", async (req, res) => {
    const caller = hotelUser(req, res);
    if (!caller) return;
    if (caller.role !== "Admin" && caller.role !== "Owner") {
      return res.status(403).json({ success: false, error: "Only the hotel admin or owner can change colours." });
    }
    const body = req.body || {};
    const preset = THEME_PRESETS[body.preset] ? String(body.preset) : "custom";
    const base = THEME_PRESETS[preset] || {};
    const primary = HEX.test(String(body.primary || "")) ? String(body.primary) : (base as any).primary;
    const accent = HEX.test(String(body.accent || "")) ? String(body.accent) : (base as any).accent;
    if (!primary || !accent) return res.status(400).json({ success: false, error: "Pick a theme or enter two colours like #1F4D3A." });
    try {
      const db = await getMongoDatabase();
      const doc = { _id: String(caller.hotelId), hotelId: String(caller.hotelId), preset, primary, accent, updatedAt: nowIso(), updatedBy: caller.username || caller.role };
      await db.collection(THEMES).replaceOne({ _id: doc._id as any }, doc, { upsert: true });
      return res.json({ success: true, theme: { preset, primary, accent } });
    } catch {
      return fail(res, "Could not save the theme.");
    }
  });

  // ---------------- Support: bot ----------------
  app.post("/api/support/bot", (req, res) => {
    if (!auth(req, res)) return;
    return res.json({ success: true, ...answerSupportQuestion(req.body?.message) });
  });

  // ---------------- Support: live chat (hotel side) ----------------
  const findOpenChat = async (db: any, hotelId: string) => {
    const list = await db.collection(CHATS).find({ hotelId }).toArray();
    return list
      .filter((c: any) => c.status !== "closed")
      .sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] || null;
  };

  app.get("/api/support/chat", async (req, res) => {
    const caller = hotelUser(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const chat = await findOpenChat(db, String(caller.hotelId));
      return res.json({ success: true, chat: chat ? chatFull(chat) : null });
    } catch {
      return fail(res, "Could not load the chat.");
    }
  });

  // Ask for a live agent (opens a chat in the SuperAdmin queue). Re-uses the open chat if there is one.
  app.post("/api/support/chat", async (req, res) => {
    const caller = hotelUser(req, res);
    if (!caller) return;
    const text = str(req.body?.message, MAX_MESSAGE_CHARS) || "I need help from a live agent.";
    try {
      const db = await getMongoDatabase();
      const existing = await findOpenChat(db, String(caller.hotelId));
      if (existing) return res.json({ success: true, chat: chatFull(existing) });
      const at = nowIso();
      const chat = {
        _id: newId("CHAT"),
        hotelId: String(caller.hotelId),
        hotelName: str(req.body?.hotelName, 120) || String(caller.hotelId),
        userName: str(req.body?.userName, 80) || caller.username || "Hotel user",
        status: "waiting",
        assignedTo: "",
        createdAt: at,
        updatedAt: at,
        agentReadAt: "",
        hotelReadAt: at,
        messages: [{ id: newId("MSG"), from: "hotel", name: str(req.body?.userName, 80) || caller.username || "Hotel", text, at }],
      };
      await db.collection(CHATS).insertOne(chat as any);
      persistNotificationsBatch?.(db, [
        {
          id: `NTF-CHAT-${chat._id}`,
          hotelId: "SUPERADMIN",
          recipientRole: "SuperAdmin",
          title: `Live chat request: ${chat.hotelName}`,
          message: `${chat.userName}: ${text.slice(0, 120)}`,
          type: "system",
          severity: "warning",
          linkPath: "/superadmin/support",
          entityId: chat._id,
          dedupeKey: `SUPERADMIN:chat:${chat._id}`,
        },
      ])?.catch?.(() => {});
      return res.status(201).json({ success: true, chat: chatFull(chat) });
    } catch {
      return fail(res, "Could not start the chat.");
    }
  });

  const addMessage = async (req: Request, res: Response, asAgent: boolean) => {
    const caller = asAgent ? superAdmin(req, res) : hotelUser(req, res);
    if (!caller) return;
    const text = str(req.body?.message, MAX_MESSAGE_CHARS);
    if (!text) return res.status(400).json({ success: false, error: "Type a message." });
    try {
      const db = await getMongoDatabase();
      const id = String(req.params.id);
      const chat: any = await db.collection(CHATS).findOne({ _id: id as any });
      if (!chat || (!asAgent && chat.hotelId !== String(caller.hotelId))) return res.status(404).json({ success: false, error: "Chat not found." });
      if (chat.status === "closed") return res.status(409).json({ success: false, error: "This chat is closed." });
      const agentName = caller.username || "Support";
      if (asAgent && chat.assignedTo && chat.assignedTo !== agentName) {
        return res.status(409).json({ success: false, error: `${chat.assignedTo} is handling this chat.` });
      }
      if ((chat.messages || []).length >= MAX_MESSAGES) return res.status(409).json({ success: false, error: "This chat is full. Close it and start a new one." });
      const at = nowIso();
      const msg = { id: newId("MSG"), from: asAgent ? "agent" : "hotel", name: asAgent ? agentName : str(req.body?.userName, 80) || caller.username || "Hotel", text, at };
      const set: any = { updatedAt: at, ...(asAgent ? { agentReadAt: at } : { hotelReadAt: at }) };
      if (asAgent && !chat.assignedTo) Object.assign(set, { assignedTo: agentName, status: "active" });
      await db.collection(CHATS).updateOne({ _id: id as any }, { $push: { messages: msg }, $set: set } as any);
      const fresh = await db.collection(CHATS).findOne({ _id: id as any });
      // Bell + push: the hotel hears about support replies, support hears about new hotel messages.
      // The 60-second dedupe in persistNotificationsBatch keeps a fast conversation from spamming.
      persistNotificationsBatch?.(db, [
        asAgent
          ? {
              hotelId: chat.hotelId,
              recipientRole: "All",
              title: `DirectStay support replied`,
              message: `${agentName}: ${text.slice(0, 140)}`,
              type: "system",
              severity: "info",
              linkPath: "/admin",
              entityId: chat._id,
              dedupeKey: `chat-reply:${chat._id}`,
            }
          : {
              hotelId: "SUPERADMIN",
              recipientRole: "SuperAdmin",
              title: `New chat message: ${chat.hotelName}`,
              message: `${msg.name}: ${text.slice(0, 140)}`,
              type: "system",
              severity: "info",
              linkPath: "/superadmin/support",
              entityId: chat._id,
              dedupeKey: `chat-msg:${chat._id}`,
            },
      ])?.catch?.(() => {});
      return res.json({ success: true, chat: chatFull(fresh, asAgent ? agentName : undefined) });
    } catch {
      return fail(res, "Could not send the message.");
    }
  };
  app.post("/api/support/chat/:id/messages", (req, res) => addMessage(req, res, false));

  app.post("/api/support/chat/:id/close", async (req, res) => {
    const caller = hotelUser(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const id = String(req.params.id);
      const chat: any = await db.collection(CHATS).findOne({ _id: id as any });
      if (!chat || chat.hotelId !== String(caller.hotelId)) return res.status(404).json({ success: false, error: "Chat not found." });
      await db.collection(CHATS).updateOne({ _id: id as any }, { $set: { status: "closed", closedBy: "hotel", updatedAt: nowIso() } });
      return res.json({ success: true });
    } catch {
      return fail(res, "Could not close the chat.");
    }
  });

  // ---------------- Support: live chat (SuperAdmin side) ----------------
  app.get("/api/superadmin/support/chats", async (req, res) => {
    if (!superAdmin(req, res)) return;
    try {
      const db = await getMongoDatabase();
      const status = String(req.query.status || "open");
      const all = await db.collection(CHATS).find({}).toArray();
      const list = all
        .filter((c: any) => (status === "all" ? true : status === "closed" ? c.status === "closed" : c.status !== "closed"))
        .sort((a: any, b: any) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .slice(0, 200)
        .map(chatSummary);
      return res.json({ success: true, chats: list, waiting: list.filter((c: any) => c.status === "waiting").length });
    } catch {
      return fail(res, "Could not load chats.");
    }
  });

  app.get("/api/superadmin/support/chats/:id", async (req, res) => {
    const caller = superAdmin(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const id = String(req.params.id);
      const chat: any = await db.collection(CHATS).findOne({ _id: id as any });
      if (!chat) return res.status(404).json({ success: false, error: "Chat not found." });
      await db.collection(CHATS).updateOne({ _id: id as any }, { $set: { agentReadAt: nowIso() } });
      return res.json({ success: true, chat: chatFull(chat, caller.username || "Support") });
    } catch {
      return fail(res, "Could not load the chat.");
    }
  });

  // First available agent takes the chat; others then see who is handling it.
  app.post("/api/superadmin/support/chats/:id/accept", async (req, res) => {
    const caller = superAdmin(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const id = String(req.params.id);
      const agentName = caller.username || "Support";
      const r = await db.collection(CHATS).updateOne(
        { _id: id as any, status: "waiting" },
        { $set: { status: "active", assignedTo: agentName, updatedAt: nowIso(), agentReadAt: nowIso() } },
      );
      const chat: any = await db.collection(CHATS).findOne({ _id: id as any });
      if (!chat) return res.status(404).json({ success: false, error: "Chat not found." });
      if (!r.modifiedCount && chat.assignedTo !== agentName) {
        return res.status(409).json({ success: false, error: chat.assignedTo ? `${chat.assignedTo} already took this chat.` : "This chat is closed.", chat: chatFull(chat, agentName) });
      }
      if (r.modifiedCount) {
        const at = nowIso();
        await db.collection(CHATS).updateOne(
          { _id: id as any },
          { $push: { messages: { id: newId("MSG"), from: "system", name: "DirectStay", text: `${agentName} joined the chat.`, at } } } as any,
        );
      }
      const fresh = await db.collection(CHATS).findOne({ _id: id as any });
      return res.json({ success: true, chat: chatFull(fresh, agentName) });
    } catch {
      return fail(res, "Could not accept the chat.");
    }
  });

  app.post("/api/superadmin/support/chats/:id/messages", (req, res) => addMessage(req, res, true));

  app.post("/api/superadmin/support/chats/:id/close", async (req, res) => {
    const caller = superAdmin(req, res);
    if (!caller) return;
    try {
      const db = await getMongoDatabase();
      const id = String(req.params.id);
      const at = nowIso();
      await db.collection(CHATS).updateOne(
        { _id: id as any },
        {
          $set: { status: "closed", closedBy: caller.username || "Support", updatedAt: at },
          $push: { messages: { id: newId("MSG"), from: "system", name: "DirectStay", text: "Chat closed by support.", at } },
        } as any,
      );
      return res.json({ success: true });
    } catch {
      return fail(res, "Could not close the chat.");
    }
  });
}
