import { db, usersTable, contactsTable, dealsTable, activitiesTable } from "@workspace/db";
import { eq, isNull, and } from "drizzle-orm";
import bcrypt from "bcryptjs";

const SEED_EMAIL = "demo@example.com";
const SEED_PASSWORD = "password123";

async function seed() {
  console.log("🌱  Starting database seed...\n");

  // ── 1. Upsert demo user ──────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  let [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, SEED_EMAIL))
    .limit(1);

  if (!user) {
    [user] = await db
      .insert(usersTable)
      .values({ email: SEED_EMAIL, passwordHash })
      .returning();
    console.log(`✅  Created user: ${user.email}`);
  } else {
    console.log(`ℹ️   User already exists: ${user.email}`);
  }

  const userId = user.id;

  // ── 2. Wipe existing seed data for a clean re-seed ───────────────────────
  const existingContacts = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.userId, userId), isNull(contactsTable.deletedAt)));

  if (existingContacts.length > 0) {
    const contactIds = existingContacts.map((c) => c.id);
    for (const contactId of contactIds) {
      await db
        .update(contactsTable)
        .set({ deletedAt: new Date() })
        .where(eq(contactsTable.id, contactId));
    }
    console.log(`🧹  Soft-deleted ${contactIds.length} existing contact(s) for re-seed`);
  }

  // ── 3. Contacts ──────────────────────────────────────────────────────────
  const contactRows = [
    {
      userId,
      name: "Alice Johnson",
      email: "alice@acme.com",
      phone: "+1-555-0101",
      company: "Acme Corp",
      tags: ["enterprise", "priority"],
    },
    {
      userId,
      name: "Bob Smith",
      email: "bob@techco.io",
      phone: "+1-555-0202",
      company: "TechCo",
      tags: ["startup"],
    },
    {
      userId,
      name: "Carol Davis",
      email: "carol@globalfirm.com",
      phone: "+1-555-0303",
      company: "Global Firm",
      tags: ["enterprise", "finance"],
    },
    {
      userId,
      name: "David Park",
      email: "david@growthco.com",
      phone: "+1-555-0404",
      company: "GrowthCo",
      tags: ["startup", "growth"],
    },
    {
      userId,
      name: "Elena Russo",
      email: "elena@mediahub.io",
      phone: "+1-555-0505",
      company: "MediaHub",
      tags: ["smb"],
    },
  ];

  const contacts = await db.insert(contactsTable).values(contactRows).returning();
  const [alice, bob, carol, david, elena] = contacts;
  console.log(`✅  Created ${contacts.length} contacts`);

  // ── 4. Deals ─────────────────────────────────────────────────────────────
  const dealRows = [
    {
      userId,
      contactId: alice.id,
      title: "Acme Enterprise License",
      value: "45000.00",
      stage: "proposal",
    },
    {
      userId,
      contactId: alice.id,
      title: "Acme Support Package",
      value: "8500.00",
      stage: "lead",
    },
    {
      userId,
      contactId: bob.id,
      title: "TechCo SaaS Subscription",
      value: "12000.00",
      stage: "qualified",
    },
    {
      userId,
      contactId: carol.id,
      title: "Global Firm Consulting",
      value: "85000.00",
      stage: "negotiation",
    },
    {
      userId,
      contactId: david.id,
      title: "GrowthCo Startup Plan",
      value: "4800.00",
      stage: "won",
    },
    {
      userId,
      contactId: elena.id,
      title: "MediaHub Pilot",
      value: "6000.00",
      stage: "lost",
    },
  ];

  const deals = await db.insert(dealsTable).values(dealRows).returning();
  const [aliceDeal1, , bobDeal, carolDeal] = deals;
  console.log(`✅  Created ${deals.length} deals`);

  // ── 5. Activities ────────────────────────────────────────────────────────
  const activityRows = [
    {
      userId,
      contactId: alice.id,
      dealId: null,
      type: "call" as const,
      body: "Initial discovery call with Alice. She's very interested in the enterprise plan. Needs pricing breakdown for 500 seats. Follow up next week.",
    },
    {
      userId,
      contactId: alice.id,
      dealId: aliceDeal1.id,
      type: "email" as const,
      body: "Sent proposal document with pricing breakdown for 500 seats. Included a 15% multi-year discount option.",
    },
    {
      userId,
      contactId: alice.id,
      dealId: null,
      type: "note" as const,
      body: "Alice confirmed that decision makers are herself and the CTO. Budget approved for Q2. Aim to close before end of month.",
    },
    {
      userId,
      contactId: bob.id,
      dealId: bobDeal.id,
      type: "note" as const,
      body: "Bob is the lead engineer evaluating our product for their SaaS startup. Technical integration looks straightforward.",
    },
    {
      userId,
      contactId: bob.id,
      dealId: null,
      type: "call" as const,
      body: "Walkthrough of the API docs with Bob's team. They had questions about rate limits and webhook reliability.",
    },
    {
      userId,
      contactId: carol.id,
      dealId: carolDeal.id,
      type: "email" as const,
      body: "Sent revised contract terms to Carol following legal review. Awaiting sign-off from procurement.",
    },
    {
      userId,
      contactId: carol.id,
      dealId: null,
      type: "call" as const,
      body: "Negotiation call with Carol and their CFO. Main sticking point is SLA uptime guarantee — proposing 99.95%.",
    },
    {
      userId,
      contactId: david.id,
      dealId: null,
      type: "note" as const,
      body: "David's team onboarded successfully. Very happy with the product. Potential upsell to Growth plan in 6 months.",
    },
    {
      userId,
      contactId: elena.id,
      dealId: null,
      type: "note" as const,
      body: "Elena decided to go with a competitor. Main reason: competitor offered a free pilot period. Keep in pipeline for renewal conversation in 12 months.",
    },
  ];

  const activities = await db.insert(activitiesTable).values(activityRows).returning();
  console.log(`✅  Created ${activities.length} activities`);

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log("\n🎉  Seed complete!\n");
  console.log("  Login credentials:");
  console.log(`    Email:    ${SEED_EMAIL}`);
  console.log(`    Password: ${SEED_PASSWORD}`);
  console.log("\n  Data created:");
  console.log(`    Contacts:   ${contacts.length}`);
  console.log(`    Deals:      ${deals.length}`);
  console.log(`    Activities: ${activities.length}`);

  process.exit(0);
}

seed().catch((err) => {
  console.error("❌  Seed failed:", err);
  process.exit(1);
});
