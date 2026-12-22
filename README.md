# 🏡 Sociedad Familiar — Control de cuotas, caja y actividades

Aplicación web fullstack (Next.js 16 App Router + PostgreSQL con Drizzle ORM) para
administrar una sociedad familiar:

- **Cuotas quincenales**: 24 quincenas por año, planilla de pagos por socio, morosidad
  y registro de pagos manuales (efectivo / transferencia / QR).
- **Caja social**: libro de ingresos y gastos con saldo, resumen mensual y trazabilidad
  del origen de cada movimiento (cuota, actividad o manual).
- **Actividades**: bingo, venta de refrescos/comida, rifas, etc. Controla el *fondo* que
  sale de la caja, lo recaudado, los gastos y la **reposición de caja** al finalizar.
- **Dos secciones**: `/admin` (administradores, edición total) y `/portal` (socios,
  solo lectura).

## Cuentas de demostración

| Rol  | Usuario | Contraseña  |
| ---- | ------- | ----------- |
| Admin | `admin` | `admin1234` |
| Socio | `maria` | `socio1234` |

La base de datos se auto-inicializa con socios, quincenas, pagos y una actividad de
ejemplo al abrir `/login` o `/api/health` si está vacía.

## Estructura

```
src/db/schema.ts        Tablas Drizzle (members, users, sessions, fee_periods,
                        payments, activities, activity_txns, ledger, settings)
src/lib/auth.ts         Sesiones con cookie httpOnly + scrypt para contraseñas
src/lib/queries.ts      Consultas agregadas (saldo, planilla, resumen mensual)
src/lib/actions.ts      Server Actions (CRUD de socios, cuotas, caja, actividades…)
src/app/admin/**        Panel de administración
src/app/portal/**       Portal de socios (solo lectura)
```

Los montos se guardan en **centavos** (`integer`) para evitar errores de redondeo.

## Desarrollo local

```bash
npm install
# .env -> DATABASE_URL=postgresql://usuario:clave@host:5432/base
npx drizzle-kit push     # crea las tablas
npm run dev
```

## Despliegue en Vercel + Neon

📖 **Guía paso a paso para principiantes: ver [`DEPLOY.md`](./DEPLOY.md)** (crear la base en
Neon, subir el código a GitHub, importar el proyecto en Vercel, primer arranque, dominio
propio y solución de problemas).

Resumen rápido:

1. Crea el proyecto en [neon.tech](https://neon.tech) y copia el *connection string*
   (incluye `?sslmode=require`).
2. Crea `.env` a partir de `.env.example` y pega ahí tu cadena de Neon.
3. Crea las tablas en Neon:

   ```bash
   npx drizzle-kit push
   ```

   (el archivo `drizzle.config.ts` ya lee `DATABASE_URL` del entorno).
4. Sube el código a GitHub e importa el repositorio en Vercel.
5. En Vercel → **Settings → Environment Variables** añade:

   ```
   DATABASE_URL = postgresql://usuario:clave@ep-xxx-pooler.aws.neon.tech/neondb?sslmode=require
   ```

6. Abre `/login`, entra con `admin / admin1234` y **cambia la contraseña** en
   *Administración → Usuarios → Cambiar contraseña de un usuario*.

> Las sesiones se guardan en la base de datos, por lo que funcionan sin problemas en
> las funciones serverless de Vercel....
