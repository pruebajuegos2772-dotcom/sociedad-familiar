import { sql } from "drizzle-orm";
import {
  date,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

/** Socios de la sociedad familiar */
export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  docId: text("doc_id"),
  phone: text("phone"),
  email: text("email"),
  shareNumber: integer("share_number"),
  joinedAt: date("joined_at")
    .notNull()
    .default(sql`CURRENT_DATE`),
  status: text("status").notNull().default("activo"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Usuarios con acceso al sitio (admin o socio) */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("socio"),
  memberId: integer("member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Sesiones por cookie */
export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Quincenas (24 por año) con el monto de la cuota */
export const feePeriods = pgTable(
  "fee_periods",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    term: integer("term").notNull(),
    label: text("label").notNull(),
    amountCents: integer("amount_cents").notNull(),
    dueDate: date("due_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("fee_periods_year_term_unique").on(t.year, t.term)],
);

/** Pagos de cuota por socio y quincena */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    periodId: integer("period_id")
      .notNull()
      .references(() => feePeriods.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    paidAt: date("paid_at")
      .notNull()
      .default(sql`CURRENT_DATE`),
    method: text("method").notNull().default("efectivo"),
    note: text("note"),
    createdBy: integer("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("payments_member_period_unique").on(t.memberId, t.periodId)],
);

/** Actividades: bingo, venta de refrescos, comida, etc. */
export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("recaudacion"),
  description: text("description"),
  location: text("location"),
  responsible: text("responsible"),
  startsAt: timestamp("starts_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  status: text("status").notNull().default("planificada"),
  /** Fondo/capital entregado desde la caja de la sociedad */
  floatCents: integer("float_cents").notNull().default(0),
  floatReleased: integer("float_released").notNull().default(0),
  incomeCents: integer("income_cents").notNull().default(0),
  expenseCents: integer("expense_cents").notNull().default(0),
  cashReturnedCents: integer("cash_returned_cents").notNull().default(0),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Movimientos internos de la actividad (lo que se vendió / se gastó) */
export const activityTxns = pgTable("activity_txns", {
  id: serial("id").primaryKey(),
  activityId: integer("activity_id")
    .notNull()
    .references(() => activities.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  concept: text("concept").notNull(),
  amountCents: integer("amount_cents").notNull(),
  occurredAt: date("occurred_at")
    .notNull()
    .default(sql`CURRENT_DATE`),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Libro de caja de la sociedad */
export const ledger = pgTable("ledger", {
  id: serial("id").primaryKey(),
  occurredAt: date("occurred_at")
    .notNull()
    .default(sql`CURRENT_DATE`),
  type: text("type").notNull(),
  category: text("category").notNull().default("otros"),
  concept: text("concept").notNull(),
  amountCents: integer("amount_cents").notNull(),
  source: text("source").notNull().default("manual"),
  memberId: integer("member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  activityId: integer("activity_id").references(() => activities.id, {
    onDelete: "set null",
  }),
  paymentId: integer("payment_id"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Configuración simple clave/valor */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Member = typeof members.$inferSelect;
export type User = typeof users.$inferSelect;
export type FeePeriod = typeof feePeriods.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type ActivityTxn = typeof activityTxns.$inferSelect;
export type LedgerEntry = typeof ledger.$inferSelect;
