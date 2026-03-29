import { Router, type IRouter } from "express";
import { db, contactsTable, dealsTable, activitiesTable } from "@workspace/db";
import { eq, and, isNull, ilike, sql, inArray } from "drizzle-orm";
import {
  CreateContactBody,
  UpdateContactBody,
  AddTagsBody,
  ListContactsQueryParams,
  ListContactActivitiesQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "../lib/auth.js";

const router: IRouter = Router();

router.use(requireAuth);

function serializeContact(c: typeof contactsTable.$inferSelect) {
  return {
    id: c.id,
    userId: c.userId,
    name: c.name,
    email: c.email,
    phone: c.phone ?? null,
    company: c.company ?? null,
    tags: c.tags ?? [],
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

router.get("/", async (req, res) => {
  const parsed = ListContactsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid query params" });
    return;
  }
  const { search, tag, page, limit } = parsed.data;
  const userId = req.user!.userId;
  const offset = ((page ?? 1) - 1) * (limit ?? 20);
  const lim = limit ?? 20;

  const conditions = [eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)];

  if (search) {
    conditions.push(
      sql`(${contactsTable.name} ILIKE ${`%${search}%`} OR ${contactsTable.email} ILIKE ${`%${search}%`} OR ${contactsTable.company} ILIKE ${`%${search}%`})`
    );
  }

  if (tag) {
    conditions.push(sql`${tag} = ANY(${contactsTable.tags})`);
  }

  const where = and(...conditions);

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(contactsTable).where(where);
  const rows = await db.select().from(contactsTable).where(where).limit(lim).offset(offset).orderBy(contactsTable.createdAt);

  res.json({
    data: rows.map(serializeContact),
    meta: { page: page ?? 1, limit: lim, total: count },
  });
});

router.post("/", async (req, res) => {
  const parsed = CreateContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }
  const { name, email, phone, company, tags } = parsed.data;
  const userId = req.user!.userId;

  const [contact] = await db
    .insert(contactsTable)
    .values({ userId, name, email, phone: phone ?? null, company: company ?? null, tags: tags ?? [] })
    .returning();

  res.status(201).json(serializeContact(contact));
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, id), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!contact) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  const deals = await db.select().from(dealsTable).where(eq(dealsTable.contactId, id)).orderBy(dealsTable.createdAt);

  const dealIds = deals.map((d) => d.id);
  let recentActivities;
  if (dealIds.length > 0) {
    recentActivities = await db
      .select()
      .from(activitiesTable)
      .where(
        sql`(${activitiesTable.contactId} = ${id} OR ${activitiesTable.dealId} IN ${sql`(${sql.join(dealIds.map((did) => sql`${did}`), sql`, `)})`})`
      )
      .orderBy(sql`${activitiesTable.createdAt} DESC`)
      .limit(5);
  } else {
    recentActivities = await db
      .select()
      .from(activitiesTable)
      .where(eq(activitiesTable.contactId, id))
      .orderBy(sql`${activitiesTable.createdAt} DESC`)
      .limit(5);
  }

  res.json({
    ...serializeContact(contact),
    deals: deals.map((d) => ({
      id: d.id,
      contactId: d.contactId,
      userId: d.userId,
      title: d.title,
      value: d.value ? parseFloat(d.value) : null,
      stage: d.stage,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    })),
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      userId: a.userId,
      contactId: a.contactId ?? null,
      dealId: a.dealId ?? null,
      type: a.type,
      body: a.body,
      createdAt: a.createdAt,
    })),
  });
});

router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const parsed = UpdateContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }

  const [existing] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, id), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  const updates: Partial<typeof contactsTable.$inferInsert> = {
    updatedAt: new Date(),
  };
  const data = parsed.data;
  if (data.name !== undefined) updates.name = data.name;
  if (data.email !== undefined) updates.email = data.email;
  if ("phone" in data) updates.phone = data.phone ?? null;
  if ("company" in data) updates.company = data.company ?? null;
  if (data.tags !== undefined) updates.tags = data.tags;

  const [updated] = await db.update(contactsTable).set(updates).where(eq(contactsTable.id, id)).returning();
  res.json(serializeContact(updated));
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const [existing] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, id), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  await db.update(contactsTable).set({ deletedAt: new Date() }).where(eq(contactsTable.id, id));
  res.status(204).send();
});

router.post("/:id/tags", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const parsed = AddTagsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }

  const [existing] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, id), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  const mergedTags = Array.from(new Set([...(existing.tags ?? []), ...parsed.data.tags]));
  const [updated] = await db
    .update(contactsTable)
    .set({ tags: mergedTags, updatedAt: new Date() })
    .where(eq(contactsTable.id, id))
    .returning();

  res.json(serializeContact(updated));
});

router.get("/:id/activities", async (req, res) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  const parsed = ListContactActivitiesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid query params" });
    return;
  }
  const { page, limit } = parsed.data;

  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, id), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
    .limit(1);

  if (!contact) {
    res.status(404).json({ error: "not_found", message: "Contact not found" });
    return;
  }

  const lim = limit ?? 20;
  const offset = ((page ?? 1) - 1) * lim;

  const deals = await db.select({ id: dealsTable.id }).from(dealsTable).where(eq(dealsTable.contactId, id));
  const dealIds = deals.map((d) => d.id);

  let activities;
  let total: number;

  if (dealIds.length > 0) {
    const whereClause = sql`(${activitiesTable.contactId} = ${id} OR ${activitiesTable.dealId} IN ${sql`(${sql.join(dealIds.map((did) => sql`${did}`), sql`, `)})`})`;
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(activitiesTable).where(whereClause);
    total = count;
    activities = await db
      .select()
      .from(activitiesTable)
      .where(whereClause)
      .orderBy(sql`${activitiesTable.createdAt} DESC`)
      .limit(lim)
      .offset(offset);
  } else {
    const whereClause = eq(activitiesTable.contactId, id);
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(activitiesTable).where(whereClause);
    total = count;
    activities = await db
      .select()
      .from(activitiesTable)
      .where(whereClause)
      .orderBy(sql`${activitiesTable.createdAt} DESC`)
      .limit(lim)
      .offset(offset);
  }

  res.json({
    data: activities.map((a) => ({
      id: a.id,
      userId: a.userId,
      contactId: a.contactId ?? null,
      dealId: a.dealId ?? null,
      type: a.type,
      body: a.body,
      createdAt: a.createdAt,
    })),
    meta: { page: page ?? 1, limit: lim, total },
  });
});

export default router;
