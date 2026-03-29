import { Router, type IRouter } from "express";
import { db, activitiesTable, contactsTable, dealsTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { CreateActivityBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth.js";

const router: IRouter = Router();

router.use(requireAuth);

router.post("/", async (req, res) => {
  const parsed = CreateActivityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "validation_error", message: "Invalid input", fields: parsed.error.flatten().fieldErrors });
    return;
  }

  const { contactId, dealId, type, body } = parsed.data;
  const userId = req.user!.userId;

  if (!contactId && !dealId) {
    res.status(422).json({ error: "validation_error", message: "At least one of contact_id or deal_id is required", fields: { contactId: ["Required if dealId not provided"], dealId: ["Required if contactId not provided"] } });
    return;
  }

  if (contactId) {
    const [contact] = await db
      .select()
      .from(contactsTable)
      .where(and(eq(contactsTable.id, contactId), eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)))
      .limit(1);
    if (!contact) {
      res.status(404).json({ error: "not_found", message: "Contact not found" });
      return;
    }
  }

  if (dealId) {
    const [deal] = await db.select().from(dealsTable).where(and(eq(dealsTable.id, dealId), eq(dealsTable.userId, userId))).limit(1);
    if (!deal) {
      res.status(404).json({ error: "not_found", message: "Deal not found" });
      return;
    }
  }

  const [activity] = await db
    .insert(activitiesTable)
    .values({ userId, contactId: contactId ?? null, dealId: dealId ?? null, type, body })
    .returning();

  res.status(201).json({
    id: activity.id,
    userId: activity.userId,
    contactId: activity.contactId ?? null,
    dealId: activity.dealId ?? null,
    type: activity.type,
    body: activity.body,
    createdAt: activity.createdAt,
  });
});

export default router;
