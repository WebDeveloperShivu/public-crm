import { Router, type IRouter } from "express";
import { db, dealsTable, contactsTable } from "@workspace/db";
import { eq, and, isNull, sql, ilike } from "drizzle-orm";
import { CreateDealBody, UpdateDealBody, ListDealsQueryParams } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth.js";

const router: IRouter = Router();

router.use(requireAuth);

const VALID_STAGES = ["lead", "qualified", "proposal", "negotiation", "won", "lost"];

function serializeDeal(d: typeof dealsTable.$inferSelect) {
  return {
    id: d.id,
    contactId: d.contactId,
    userId: d.userId,
    title: d.title,
    value: d.value ? parseFloat(d.value) : null,
    stage: d.stage,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

router.get("/", async (req, res) => {
  const parsed = ListDealsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid query params" });
    return;
  }
  const { stage, contact_id, page, limit } = parsed.data;
  const userId = req.user!.userId;
  const lim = limit ?? 20;
  const offset = ((page ?? 1) - 1) * lim;

  const conditions = [eq(dealsTable.userId, userId)];
  if (stage) {
    conditions.push(sql`lower(${dealsTable.stage}) = ${stage.toLowerCase()}`);
  }
  if (contact_id) {
    conditions.push(eq(dealsTable.contactId, contact_id));
  }

  const where = and(...conditions);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(dealsTable).where(where);
  const rows = await db.select().from(dealsTable).where(where).limit(lim).offset(offset).orderBy(dealsTable.createdAt);

  res.json({
    data: rows.map(serializeDeal),
    meta: { page: page ?? 1, limit: lim, total: count },
  });
});

router.post("/", async (req, res) => {
  const parsed = CreateDealBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }
  const { contactId, title, value, stage } = parsed.data;
  const userId = req.user!.userId;

  if (!VALID_STAGES.includes(stage)) {
    res.status(422).json({ error: "validation_error", message: "Invalid stage", fields: { stage: ["Must be one of: lead, qualified, proposal, negotiation, won, lost"] } });
    return;
  }

  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, contactId), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!contact) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  const [deal] = await db
    .insert(dealsTable)
    .values({ userId, contactId, title, value: value !== undefined && value !== null ? String(value) : null, stage })
    .returning();

  res.status(201).json(serializeDeal(deal));
});

router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const parsed = UpdateDealBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }

  const { stage, value, title } = parsed.data;

  if (stage && !VALID_STAGES.includes(stage)) {
    res.status(422).json({ error: "validation_error", message: "Invalid stage", fields: { stage: ["Must be one of: lead, qualified, proposal, negotiation, won, lost"] } });
    return;
  }

  const [existing] = await db.select().from(dealsTable).where(and(eq(dealsTable.id, id), eq(dealsTable.userId, userId))).limit(1);
  if (!existing) {
    res.status(404).json({ error: "not_found", message: "Deal not found" });
    return;
  }

  const updates: Partial<typeof dealsTable.$inferInsert> = { updatedAt: new Date() };
  if (stage !== undefined) updates.stage = stage;
  if (value !== undefined) updates.value = value !== null ? String(value) : null;
  if (title !== undefined) updates.title = title;

  const [updated] = await db.update(dealsTable).set(updates).where(eq(dealsTable.id, id)).returning();
  res.json(serializeDeal(updated));
});

export default router;
