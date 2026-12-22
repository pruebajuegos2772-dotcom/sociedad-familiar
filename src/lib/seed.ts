import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  activityTxns,
  feePeriods,
  ledger,
  members,
  payments,
  settings,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { TERMS_PER_YEAR, termLabel, termRange } from "@/lib/periods";

let seeding: Promise<void> | null = null;

async function tableCount(name: string): Promise<number> {
  const res = await db.execute<{ n: string }>(
    sql.raw(`select count(*)::text as n from ${name}`),
  );
  const rows = (res as unknown as { rows: { n: string }[] }).rows ?? [];
  return Number(rows[0]?.n ?? 0);
}

async function getSetting(key: string, fallback: string): Promise<string> {
  const rows = await db
    .select()
    .from(settings)
    .where(sql`${settings.key} = ${key}`)
    .limit(1);
  return rows[0]?.value ?? fallback;
}

async function runSeed(): Promise<void> {
  // Configuración base
  await db
    .insert(settings)
    .values([
      { key: "society_name", value: "Sociedad Familiar Los Andes" },
      { key: "default_fee", value: "50" },
    ])
    .onConflictDoNothing();

  const defaultFee = await getSetting("default_fee", "50");
  const feeCents = Math.round(Number(defaultFee) * 100) || 5000;

  // Socios de ejemplo
  if ((await tableCount("members")) === 0) {
    const inserted = await db
      .insert(members)
      .values([
        {
          firstName: "Carlos",
          lastName: "Mamani Quispe",
          docId: "1234567",
          phone: "70012345",
          email: "carlos@example.com",
          shareNumber: 1,
          joinedAt: "2019-03-10",
        },
        {
          firstName: "María",
          lastName: "Fernández Rojas",
          docId: "2345678",
          phone: "70054321",
          email: "maria@example.com",
          shareNumber: 2,
          joinedAt: "2019-03-10",
        },
        {
          firstName: "Jorge",
          lastName: "Salazar Vidal",
          docId: "3456789",
          phone: "70111222",
          shareNumber: 3,
          joinedAt: "2020-08-02",
        },
        {
          firstName: "Lucía",
          lastName: "Ortega Pinto",
          docId: "4567890",
          phone: "70222333",
          shareNumber: 4,
          joinedAt: "2021-01-15",
        },
        {
          firstName: "Andrés",
          lastName: "Villca Huanca",
          docId: "5678901",
          phone: "70333444",
          shareNumber: 5,
          joinedAt: "2022-05-20",
        },
      ])
      .returning({
        id: members.id,
        firstName: members.firstName,
        lastName: members.lastName,
      });

    // Usuarios
    await db.insert(users).values([
      {
        username: "admin",
        passwordHash: hashPassword("admin1234"),
        role: "admin",
      },
      {
        username: "maria",
        passwordHash: hashPassword("socio1234"),
        role: "socio",
        memberId: inserted[1]?.id ?? null,
      },
    ]);

    // Quincenas del año en curso y del anterior
    const now = new Date();
    const years = [now.getFullYear() - 1, now.getFullYear()];
    const periodRows: {
      year: number;
      term: number;
      label: string;
      amountCents: number;
      dueDate: string;
    }[] = [];
    for (const year of years) {
      for (let term = 1; term <= TERMS_PER_YEAR; term += 1) {
        periodRows.push({
          year,
          term,
          label: termLabel(term),
          amountCents: feeCents,
          dueDate: termRange(term, year).end,
        });
      }
    }
    await db.insert(feePeriods).values(periodRows).onConflictDoNothing();

    const allPeriods = await db.select().from(feePeriods);
    const prevYear = now.getFullYear() - 1;
    const pastPeriods = allPeriods.filter((p) => p.year <= prevYear);
    const currentYearPeriods = allPeriods
      .filter((p) => p.year === now.getFullYear())
      .sort((a, b) => a.term - b.term);
    const today = now.toISOString().slice(0, 10);
    const alreadyDue = currentYearPeriods.filter((p) => p.dueDate <= today);

    const paymentRows: {
      memberId: number;
      periodId: number;
      amountCents: number;
      paidAt: string;
      method: string;
    }[] = [];
    inserted.forEach((member, index) => {
      const coverage = index === 4 ? 0.75 : 1;
      for (const period of pastPeriods) {
        paymentRows.push({
          memberId: member.id,
          periodId: period.id,
          amountCents: period.amountCents,
          paidAt: period.dueDate,
          method: index % 2 === 0 ? "efectivo" : "transferencia",
        });
      }
      const limit = Math.floor(alreadyDue.length * coverage);
      for (const period of alreadyDue.slice(0, limit)) {
        paymentRows.push({
          memberId: member.id,
          periodId: period.id,
          amountCents: period.amountCents,
          paidAt: period.dueDate,
          method: "efectivo",
        });
      }
    });
    if (paymentRows.length) {
      const paymentRecords = await db
        .insert(payments)
        .values(paymentRows)
        .onConflictDoNothing()
        .returning({
          id: payments.id,
          memberId: payments.memberId,
          periodId: payments.periodId,
          amountCents: payments.amountCents,
          paidAt: payments.paidAt,
        });

      const memberById = new Map(inserted.map((m) => [m.id, m]));
      const periodById = new Map(allPeriods.map((p) => [p.id, p]));
      const ledgerRows = paymentRecords
        .map((payment) => {
          const member = memberById.get(payment.memberId);
          const period = periodById.get(payment.periodId);
          if (!member || !period) return null;
          return {
            occurredAt: payment.paidAt,
            type: "ingreso",
            category: "cuotas",
            concept: `Cuota quincenal - ${period.label} ${period.year} - ${member.firstName} ${member.lastName}`,
            amountCents: payment.amountCents,
            source: "cuota",
            memberId: payment.memberId,
            paymentId: payment.id,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (ledgerRows.length) {
        await db.insert(ledger).values(ledgerRows);
      }
    }

    // Actividad de ejemplo ya cerrada
    const activity = await db
      .insert(activities)
      .values({
        name: "Bingo Familiar de Octubre",
        kind: "bingo",
        description:
          "Bingo benéfico con venta de refrescos y comida en el salón communal.",
        location: "Salón communal de la familia",
        responsible: "María Fernández",
        startsAt: new Date(now.getFullYear(), 9, 12, 15, 0),
        status: "cerrada",
        floatCents: 30000,
        floatReleased: 1,
        incomeCents: 245000,
        expenseCents: 128000,
        cashReturnedCents: 141500,
        closedAt: new Date(now.getFullYear(), 9, 12, 22, 0),
      })
      .returning({ id: activities.id });

    const activityId = activity[0]?.id;
    if (activityId) {
      await db.insert(activityTxns).values([
        {
          activityId,
          type: "ingreso",
          concept: "Venta de cartones de bingo",
          amountCents: 150000,
          occurredAt: `${now.getFullYear()}-10-12`,
        },
        {
          activityId,
          type: "ingreso",
          concept: "Venta de refrescos",
          amountCents: 65000,
          occurredAt: `${now.getFullYear()}-10-12`,
        },
        {
          activityId,
          type: "ingreso",
          concept: "Venta de comida (piqueo)",
          amountCents: 30000,
          occurredAt: `${now.getFullYear()}-10-12`,
        },
        {
          activityId,
          type: "gasto",
          concept: "Compra de premios",
          amountCents: 55000,
          occurredAt: `${now.getFullYear()}-10-11`,
        },
        {
          activityId,
          type: "gasto",
          concept: "Refrescos y hielo",
          amountCents: 43000,
          occurredAt: `${now.getFullYear()}-10-11`,
        },
        {
          activityId,
          type: "gasto",
          concept: "Insumos de cocina",
          amountCents: 30000,
          occurredAt: `${now.getFullYear()}-10-12`,
        },
      ]);

      await db.insert(ledger).values([
        {
          occurredAt: `${now.getFullYear()}-10-11`,
          type: "gasto",
          category: "actividad",
          concept: "Fondo entregado para Bingo Familiar de Octubre",
          amountCents: 30000,
          source: "actividad",
          activityId,
        },
        {
          occurredAt: `${now.getFullYear()}-10-13`,
          type: "ingreso",
          category: "actividad",
          concept: "Reposición de caja - Bingo Familiar de Octubre",
          amountCents: 141500,
          source: "actividad",
          activityId,
        },
      ]);
    }
  }

  // Saldo de apertura de la caja
  if ((await tableCount("ledger")) === 0) {
    const now = new Date();
    const y = now.getFullYear() - 1;
    await db.insert(ledger).values([
      {
        occurredAt: `${y}-01-05`,
        type: "ingreso",
        category: "otros",
        concept: "Saldo inicial de la caja de la sociedad",
        amountCents: 50000,
        source: "manual",
      },
    ]);
  }
}

export async function ensureSeedData(): Promise<void> {
  if (!seeding) {
    seeding = runSeed().catch((error) => {
      seeding = null;
      throw error;
    });
  }
  try {
    await seeding;
  } catch {
    // Ignoramos errores de seed para no romper la app si la BD no está lista.
  }
}
