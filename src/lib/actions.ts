"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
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
import {
  createSession,
  destroySession,
  hashPassword,
  requireAdmin,
  verifyPassword,
} from "@/lib/auth";
import { todayISO, toCents } from "@/lib/money";
import { TERMS_PER_YEAR, termLabel, termRange } from "@/lib/periods";
import { ensureSeedData } from "@/lib/seed";

export type ActionState = { ok: boolean; error?: string; message?: string };

function str(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function num(formData: FormData, key: string): number {
  const value = Number(str(formData, key));
  return Number.isFinite(value) ? value : 0;
}

function refresh() {
  for (const path of [
    "/admin",
    "/admin/socios",
    "/admin/cuotas",
    "/admin/caja",
    "/admin/actividades",
    "/admin/usuarios",
    "/admin/configuracion",
    "/portal",
    "/portal/cuotas",
    "/portal/caja",
    "/portal/actividades",
  ]) {
    revalidatePath(path);
  }
}

/* ------------------------------------------------------------------ */
/* Autenticación                                                       */
/* ------------------------------------------------------------------ */

export async function loginAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await ensureSeedData();
  const username = str(formData, "username").toLowerCase();
  const password = str(formData, "password");
  if (!username || !password) {
    return { ok: false, error: "Completa usuario y contraseña." };
  }
  const found = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  const user = found[0];
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { ok: false, error: "Usuario o contraseña incorrectos." };
  }
  await createSession(user.id);
  redirect(user.role === "admin" ? "/admin" : "/portal");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/* ------------------------------------------------------------------ */
/* Socios                                                             */
/* ------------------------------------------------------------------ */

export async function saveMemberAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = num(formData, "id");
  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  if (!firstName || !lastName) {
    return { ok: false, error: "El nombre y el apellido son obligatorios." };
  }
  const values = {
    firstName,
    lastName,
    docId: str(formData, "docId") || null,
    phone: str(formData, "phone") || null,
    email: str(formData, "email") || null,
    shareNumber: str(formData, "shareNumber") ? num(formData, "shareNumber") : null,
    joinedAt: str(formData, "joinedAt") || todayISO(),
    status: str(formData, "status") || "activo",
    notes: str(formData, "notes") || null,
  };
  try {
    if (id) {
      await db.update(members).set(values).where(eq(members.id, id));
    } else {
      await db.insert(members).values(values);
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo guardar el socio.",
    };
  }
  refresh();
  return { ok: true, message: id ? "Socio actualizado." : "Socio agregado." };
}

export async function toggleMemberStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  const status = str(formData, "status");
  if (id) {
    await db
      .update(members)
      .set({ status: status === "activo" ? "inactivo" : "activo" })
      .where(eq(members.id, id));
  }
  refresh();
}

export async function deleteMemberAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (id) {
    await db.delete(members).where(eq(members.id, id));
  }
  refresh();
}

/* ------------------------------------------------------------------ */
/* Usuarios                                                            */
/* ------------------------------------------------------------------ */

export async function saveUserAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = num(formData, "id");
  const username = str(formData, "username").toLowerCase();
  const password = str(formData, "password");
  const role = str(formData, "role") === "admin" ? "admin" : "socio";
  const memberId = num(formData, "memberId") || null;
  if (!username) return { ok: false, error: "El usuario es obligatorio." };
  if (!id && password.length < 6) {
    return { ok: false, error: "La contraseña debe tener al menos 6 caracteres." };
  }
  try {
    if (id) {
      const values: { username: string; role: string; memberId: number | null; passwordHash?: string } = {
        username,
        role,
        memberId,
      };
      if (password) values.passwordHash = hashPassword(password);
      await db.update(users).set(values).where(eq(users.id, id));
    } else {
      await db.insert(users).values({
        username,
        role,
        memberId,
        passwordHash: hashPassword(password),
      });
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error && error.message.includes("unique")
          ? "Ese nombre de usuario ya existe."
          : "No se pudo guardar el usuario.",
    };
  }
  refresh();
  return { ok: true, message: id ? "Usuario actualizado." : "Usuario creado." };
}

export async function deleteUserAction(formData: FormData): Promise<void> {
  const current = await requireAdmin();
  const id = num(formData, "id");
  if (id && id !== current.userId) {
    await db.delete(users).where(eq(users.id, id));
  }
  refresh();
}

/* ------------------------------------------------------------------ */
/* Configuración y quincenas                                           */
/* ------------------------------------------------------------------ */

export async function saveSettingsAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const entries: [string, string][] = [
    ["society_name", str(formData, "societyName")],
    ["currency", str(formData, "currency") || "Bs"],
    ["default_fee", String(num(formData, "defaultFee"))],
  ];
  for (const [key, value] of entries) {
    if (!value) continue;
    await db
      .insert(settings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: new Date() },
      });
  }
  refresh();
  return { ok: true, message: "Configuración guardada." };
}

export async function generatePeriodsAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const year = num(formData, "year");
  const amountCents = toCents(str(formData, "amount"));
  if (!year || year < 2000 || year > 2100) {
    return { ok: false, error: "Ingresa un año válido." };
  }
  if (amountCents <= 0) {
    return { ok: false, error: "Ingresa el monto de la cuota quincenal." };
  }
  const rows = [];
  for (let term = 1; term <= TERMS_PER_YEAR; term += 1) {
    rows.push({
      year,
      term,
      label: termLabel(term),
      amountCents,
      dueDate: termRange(term, year).end,
    });
  }
  await db.insert(feePeriods).values(rows).onConflictDoNothing();
  refresh();
  return { ok: true, message: `Quincenas del ${year} generadas.` };
}

export async function updatePeriodAmountAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  const amountCents = toCents(str(formData, "amount"));
  if (id && amountCents > 0) {
    await db.update(feePeriods).set({ amountCents }).where(eq(feePeriods.id, id));
  }
  refresh();
}

/* ------------------------------------------------------------------ */
/* Cuotas                                                              */
/* ------------------------------------------------------------------ */

async function insertPaymentCore(
  memberId: number,
  periodId: number,
  amountCents: number,
  method: string,
  paidAt: string,
  userId: number,
): Promise<void> {
  if (!memberId || !periodId || amountCents <= 0) return;

  const period = (
    await db.select().from(feePeriods).where(eq(feePeriods.id, periodId)).limit(1)
  )[0];
  const member = (
    await db.select().from(members).where(eq(members.id, memberId)).limit(1)
  )[0];
  if (!period || !member) return;

  const existing = (
    await db
      .select()
      .from(payments)
      .where(and(eq(payments.memberId, memberId), eq(payments.periodId, periodId)))
      .limit(1)
  )[0];

  let paymentId: number;
  if (existing) {
    await db
      .update(payments)
      .set({ amountCents, paidAt, method, createdBy: userId })
      .where(eq(payments.id, existing.id));
    paymentId = existing.id;
  } else {
    const inserted = await db
      .insert(payments)
      .values({ memberId, periodId, amountCents, paidAt, method, createdBy: userId })
      .returning({ id: payments.id });
    paymentId = inserted[0].id;
  }

  const concept = `Cuota quincenal - ${period.label} ${period.year} - ${member.firstName} ${member.lastName}`;
  await db.delete(ledger).where(eq(ledger.paymentId, paymentId));
  await db.insert(ledger).values({
    occurredAt: paidAt,
    type: "ingreso",
    category: "cuotas",
    concept,
    amountCents,
    source: "cuota",
    memberId,
    paymentId,
    createdBy: userId,
  });
}

export async function registerPaymentAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await insertPaymentCore(
    num(formData, "memberId"),
    num(formData, "periodId"),
    toCents(str(formData, "amount")),
    str(formData, "method") || "efectivo",
    str(formData, "paidAt") || todayISO(),
    admin.userId,
  );
  refresh();
}

export async function registerPaymentStateAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const memberId = num(formData, "memberId");
  const periodId = num(formData, "periodId");
  const amountCents = toCents(str(formData, "amount"));
  if (!memberId) return { ok: false, error: "Selecciona un socio." };
  if (!periodId) return { ok: false, error: "Selecciona la quincena." };
  if (amountCents <= 0) return { ok: false, error: "Ingresa un monto válido." };
  try {
    await insertPaymentCore(
      memberId,
      periodId,
      amountCents,
      str(formData, "method") || "efectivo",
      str(formData, "paidAt") || todayISO(),
      admin.userId,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo registrar el pago.",
    };
  }
  refresh();
  return { ok: true, message: "Pago registrado correctamente." };
}

/** Marca / desmarca el pago de una quincena para un socio. */
export async function togglePaymentAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const memberId = num(formData, "memberId");
  const periodId = num(formData, "periodId");
  const amountCents = toCents(str(formData, "amount"));
  if (!memberId || !periodId) return;

  const member = (
    await db.select().from(members).where(eq(members.id, memberId)).limit(1)
  )[0];
  const period = (
    await db.select().from(feePeriods).where(eq(feePeriods.id, periodId)).limit(1)
  )[0];
  if (!member || !period) return;

  const existing = (
    await db
      .select()
      .from(payments)
      .where(and(eq(payments.memberId, memberId), eq(payments.periodId, periodId)))
      .limit(1)
  )[0];

  if (existing) {
    await db.delete(ledger).where(eq(ledger.paymentId, existing.id));
    await db.delete(payments).where(eq(payments.id, existing.id));
    refresh();
    return;
  }

  const finalAmount = amountCents > 0 ? amountCents : period.amountCents;
  const paidAt = str(formData, "paidAt") || todayISO();
  const method = str(formData, "method") || "efectivo";
  const inserted = await db
    .insert(payments)
    .values({
      memberId,
      periodId,
      amountCents: finalAmount,
      paidAt,
      method,
      createdBy: admin.userId,
    })
    .returning({ id: payments.id });

  await db.insert(ledger).values({
    occurredAt: paidAt,
    type: "ingreso",
    category: "cuotas",
    concept: `Cuota quincenal - ${period.label} ${period.year} - ${member.firstName} ${member.lastName}`,
    amountCents: finalAmount,
    source: "cuota",
    memberId,
    paymentId: inserted[0].id,
    createdBy: admin.userId,
  });
  refresh();
}

export async function removePaymentAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  await db.delete(ledger).where(eq(ledger.paymentId, id));
  await db.delete(payments).where(eq(payments.id, id));
  refresh();
}

/* ------------------------------------------------------------------ */
/* Caja                                                                */
/* ------------------------------------------------------------------ */

export async function saveLedgerEntryAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = num(formData, "id");
  const type = str(formData, "type") === "gasto" ? "gasto" : "ingreso";
  const concept = str(formData, "concept");
  const amountCents = toCents(str(formData, "amount"));
  if (!concept) return { ok: false, error: "Escribe el concepto del movimiento." };
  if (amountCents <= 0) return { ok: false, error: "Ingresa un monto mayor a cero." };
  const values = {
    occurredAt: str(formData, "occurredAt") || todayISO(),
    type,
    category: str(formData, "category") || "otros",
    concept,
    amountCents,
    source: "manual",
    memberId: num(formData, "memberId") || null,
    activityId: num(formData, "activityId") || null,
    createdBy: admin.userId,
  };
  try {
    if (id) {
      await db.update(ledger).set(values).where(eq(ledger.id, id));
    } else {
      await db.insert(ledger).values(values);
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo registrar el movimiento.",
    };
  }
  refresh();
  return { ok: true, message: id ? "Movimiento actualizado." : "Movimiento registrado." };
}

export async function deleteLedgerEntryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (id) await db.delete(ledger).where(eq(ledger.id, id));
  refresh();
}

/* ------------------------------------------------------------------ */
/* Actividades                                                         */
/* ------------------------------------------------------------------ */

export async function saveActivityAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = num(formData, "id");
  const name = str(formData, "name");
  if (!name) return { ok: false, error: "Escribe el nombre de la actividad." };
  const startsAtRaw = str(formData, "startsAt");
  const startsAt = startsAtRaw ? new Date(`${startsAtRaw}T12:00:00`) : new Date();
  const values = {
    name,
    kind: str(formData, "kind") || "recaudacion",
    description: str(formData, "description") || null,
    location: str(formData, "location") || null,
    responsible: str(formData, "responsible") || null,
    startsAt: Number.isNaN(startsAt.getTime()) ? new Date() : startsAt,
    floatCents: toCents(str(formData, "floatAmount")),
  };
  try {
    if (id) {
      await db.update(activities).set(values).where(eq(activities.id, id));
    } else {
      await db.insert(activities).values({ ...values, status: "planificada" });
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo guardar la actividad.",
    };
  }
  refresh();
  return { ok: true, message: id ? "Actividad actualizada." : "Actividad creada." };
}

export async function deleteActivityAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (id) await db.delete(activities).where(eq(activities.id, id));
  refresh();
}

export async function addActivityTxnAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const activityId = num(formData, "activityId");
  const type = str(formData, "type") === "gasto" ? "gasto" : "ingreso";
  const concept = str(formData, "concept");
  const amountCents = toCents(str(formData, "amount"));
  if (!activityId) return { ok: false, error: "Actividad inválida." };
  if (!concept) return { ok: false, error: "Escribe el concepto." };
  if (amountCents <= 0) return { ok: false, error: "Ingresa un monto mayor a cero." };

  const activity = (
    await db.select().from(activities).where(eq(activities.id, activityId)).limit(1)
  )[0];
  if (!activity) return { ok: false, error: "La actividad no existe." };
  if (activity.status === "cerrada") {
    return { ok: false, error: "La actividad ya está cerrada." };
  }

  await db.insert(activityTxns).values({
    activityId,
    type,
    concept,
    amountCents,
    occurredAt: str(formData, "occurredAt") || todayISO(),
    note: str(formData, "note") || null,
  });

  await recalcActivity(activityId);
  refresh();
  return { ok: true, message: "Movimiento agregado a la actividad." };
}

export async function deleteActivityTxnAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  const txn = (
    await db.select().from(activityTxns).where(eq(activityTxns.id, id)).limit(1)
  )[0];
  if (!txn) return;
  await db.delete(activityTxns).where(eq(activityTxns.id, id));
  await recalcActivity(txn.activityId);
  refresh();
}

async function recalcActivity(activityId: number): Promise<void> {
  const rows = await db.execute<{ t: string; total: string }>(
    sql`select type as t, coalesce(sum(amount_cents),0)::text as total from activity_txns where activity_id = ${activityId} group by type`,
  );
  const data = (rows as unknown as { rows: { t: string; total: string }[] }).rows ?? [];
  let income = 0;
  let expense = 0;
  for (const row of data) {
    if (row.t === "ingreso") income = Number(row.total);
    else expense = Number(row.total);
  }
  await db
    .update(activities)
    .set({ incomeCents: income, expenseCents: expense })
    .where(eq(activities.id, activityId));
}

/** Entrega el fondo/capital de la sociedad para la actividad (salida de caja). */
export async function releaseFloatAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  const activity = (
    await db.select().from(activities).where(eq(activities.id, id)).limit(1)
  )[0];
  if (!activity || activity.floatReleased || activity.floatCents <= 0) return;
  await db.insert(ledger).values({
    occurredAt: todayISO(),
    type: "gasto",
    category: "actividad",
    concept: `Fondo entregado para la actividad: ${activity.name}`,
    amountCents: activity.floatCents,
    source: "actividad",
    activityId: id,
    createdBy: admin.userId,
  });
  await db.update(activities).set({ floatReleased: 1 }).where(eq(activities.id, id));
  refresh();
}

async function closeActivityCore(
  id: number,
  cashReturnedCents: number,
  userId: number,
): Promise<void> {
  const activity = (
    await db.select().from(activities).where(eq(activities.id, id)).limit(1)
  )[0];
  if (!activity) return;

  await db
    .delete(ledger)
    .where(and(eq(ledger.activityId, id), eq(ledger.category, "actividad")));

  if (activity.floatReleased && activity.floatCents > 0) {
    await db.insert(ledger).values({
      occurredAt: todayISO(),
      type: "gasto",
      category: "actividad",
      concept: `Fondo entregado para la actividad: ${activity.name}`,
      amountCents: activity.floatCents,
      source: "actividad",
      activityId: id,
      createdBy: userId,
    });
  }

  if (cashReturnedCents > 0) {
    await db.insert(ledger).values({
      occurredAt: todayISO(),
      type: "ingreso",
      category: "actividad",
      concept: `Reposición de caja de la actividad: ${activity.name}`,
      amountCents: cashReturnedCents,
      source: "actividad",
      activityId: id,
      createdBy: userId,
    });
  }

  await db
    .update(activities)
    .set({ status: "cerrada", cashReturnedCents, closedAt: new Date() })
    .where(eq(activities.id, id));
}

export async function closeActivityStateAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = num(formData, "id");
  if (!id) return { ok: false, error: "Actividad inválida." };
  const cashReturnedCents = toCents(str(formData, "cashReturned"));
  try {
    await closeActivityCore(id, cashReturnedCents, admin.userId);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo cerrar la actividad.",
    };
  }
  refresh();
  return {
    ok: true,
    message: `Actividad cerrada. Se registraron ${cashReturnedCents / 100} de reposición en la caja.`,
  };
}

export async function reopenActivityAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  if (!id) return;
  await db
    .delete(ledger)
    .where(and(eq(ledger.activityId, id), eq(ledger.category, "actividad")));
  await db
    .update(activities)
    .set({ status: "en_curso", cashReturnedCents: 0, closedAt: null })
    .where(eq(activities.id, id));
  refresh();
}

export async function setActivityStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = num(formData, "id");
  const status = str(formData, "status");
  if (id && ["planificada", "en_curso", "cerrada"].includes(status)) {
    await db.update(activities).set({ status }).where(eq(activities.id, id));
  }
  refresh();
}
