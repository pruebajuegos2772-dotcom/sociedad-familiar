# 🚀 Guía completa: subir el proyecto a Git y desplegarlo en Vercel + Neon

Esta guía está pensada para quien nunca ha desplegado nada. Sigue los pasos en orden.

---

## 0. Qué necesitas instalado

- **Node.js 20 o superior** → `node -v`
- **Git** → `git --version`
- Una cuenta en **GitHub** (https://github.com)
- Una cuenta en **Neon** (https://neon.tech) — aquí vivirá la base de datos
- Una cuenta en **Vercel** (https://vercel.com) — aquí vivirá el sitio

En Windows usa *Git Bash* o *PowerShell*; en Mac/Linux la Terminal normal.

---

## 1. Crear la base de datos en Neon

1. Entra a https://neon.tech y crea una cuenta (puedes usar "Sign in with GitHub").
2. Pulsa **Create project**. Nombre: `sociedad-familiar`. Región: la más cercana
   (por ejemplo *AWS US East* o *AWS Frankfurt*). **Create**.
3. En el panel, busca la tarjeta **Connection string** y pulsa **Copy**. Es algo así:

   ```
   postgresql://neondb_owner:xXxXxXxX@ep-cool-name-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

4. **Guárdala en un lugar seguro.** Es tu contraseña de base de datos: no la compartas
   ni la subas a GitHub.

> Neon tiene un plan gratuito suficiente para una sociedad familiar. Las bases gratuitas
> se "duermen" tras un tiempo de inactividad y tardan ~0,5 s en despertar: es normal.

---

## 2. Preparar el proyecto en tu computadora

```bash
cd ruta/al/proyecto
npm install
```

Crea el archivo `.env` en la raíz (está en `.gitignore`, así que **no** se sube a GitHub):

```bash
cp .env.example .env
```

Ábrelo y pega tu cadena de Neon:

```
DATABASE_URL=postgresql://neondb_owner:xxxx@ep-xxx.aws.neon.tech/neondb?sslmode=require
```

> Si usas Neon con *pooled connection* (recomendado para Vercel), añade `-pooler`
> al host: `ep-xxx-pooler.us-east-2.aws.neon.tech`. Ambas funcionan; la *pooled*
> evita quedarte sin conexiones en las funciones serverless.

Prueba que conecta y crea las tablas:

```bash
npx drizzle-kit push
```

Deberías ver `[✓] Changes applied`. Esto crea las 9 tablas: `members`, `users`,
`sessions`, `fee_periods`, `payments`, `activities`, `activity_txns`, `ledger`,
`settings`.

Arranca en local para verificar:

```bash
npm run dev
# abre http://localhost:3000
```

La primera vez que abras `/login` (o `/api/health`) la app **se auto-inicializa** con
socios, quincenas y una actividad de ejemplo. Ese seed solo corre si la base está vacía.

---

## 3. Subir el código a GitHub

```bash
# 1) Iniciar Git en la carpeta
git init

# 2) Decirle a Git quién eres (una sola vez por computadora)
git config user.name "Tu Nombre"
git config user.email "tu-correo@ejemplo.com"

# 3) Preparar los archivos
git add .

# 4) Verificar que .env NO esté en la lista (¡muy importante!)
git status

# 5) Primer commit
git commit -m "Primer commit: gestión de cuotas, caja y actividades"

# 6) Rama principal
git branch -M main
```

### Crear el repositorio remoto y empujar

**Opción A — con GitHub CLI** (https://cli.github.com):

```bash
gh auth login
gh repo create sociedad-familiar --private --source=. --push
```

**Opción B — desde la web:**

1. Ve a https://github.com/new
2. Repository name: `sociedad-familiar`
3. Marca **Private** (recomendado: hay datos de tu familia).
4. **NO** marques "Add a README" ni "Add .gitignore" (ya los tienes).
5. Pulsa **Create repository**.
6. Copia los comandos que GitHub te muestra y ejecútalos:

```bash
git remote add origin https://github.com/TU-USUARIO/sociedad-familiar.git
git push -u origin main
```

Te pedirá usuario y contraseña: la contraseña es un **Personal Access Token**, no tu
contraseña de GitHub. Genéralo en https://github.com/settings/tokens → *Generate new
token (classic)* → marca el permiso `repo`. (O simplemente usa GitHub CLI, opción A,
que lo hace todo solo.)

---

## 4. Desplegar en Vercel

1. Ve a https://vercel.com/new y entra con **Continue with GitHub**.
2. En la lista de repositorios, busca `sociedad-familiar` y pulsa **Import**.
3. Vercel detecta Next.js automáticamente. **No cambies** Build Command ni Output.
4. Antes de pulsar Deploy, abre el triángulo **Environment Variables** y agrega:

   | Name          | Value                                                      |
   | ------------- | ---------------------------------------------------------- |
   | `DATABASE_URL` | `postgresql://...neon.tech/neondb?sslmode=require` |

   Déjala marcada para *Production*, *Preview* y *Development*.
5. Pulsa **Deploy**. Espera ~1 minuto.
6. Cuando termine, Vercel te da la URL, por ejemplo
   `https://sociedad-familiar.vercel.app`.

### Si olvidaste la variable de entorno

Dashboard → tu proyecto → **Settings → Environment Variables** → añade `DATABASE_URL` →
luego **Deployments → ⋯ → Redeploy** (marca *Use existing Build Cache* desmarcado no es
necesario, pero un redeploy sí).

---

## 5. Primer arranque en producción

1. Abre tu URL + `/login`.
2. Entra con las cuentas de demostración:
   - Administrador: `admin` / `admin1234`
   - Socio: `maria` / `socio1234`
3. **Cambia las contraseñas inmediatamente:**
   Administración → Usuarios → *"Cambiar contraseña de un usuario"*.
4. Administración → Configuración:
   - Pon el **nombre real de tu sociedad**.
   - Pon la **cuota quincenal** real (ej. `50`).
   - Pulsa *Guardar configuración* y luego *Generar quincenas* para el año actual.
5. Administración → Socios: borra los socios de ejemplo y agrega los reales.
6. Administración → Caja: registra un ingreso de *"Saldo inicial de la caja"* para que
   el saldo de partida sea correcto.
7. Crea usuarios para los socios (rol **Socio**, solo lectura) y vincúlalos a su ficha.

> El seed de demostración solo se ejecuta si las tablas están vacías. Si ya guardaste
> datos reales, no se sobreescribirá nada.

---

## 6. Actualizar el sitio después de cambios

```bash
git add .
git commit -m "Agrega reporte mensual"
git push
```

Vercel despliega automáticamente en cada `push` a `main`. No hace falta nada más.

Para probar cambios sin tocar la versión pública:

```bash
git checkout -b prueba-reporte
git push -u origin prueba-reporte
```

Vercel crea un **Preview URL** único para esa rama. Cuando estés conforme, haz un
*Pull Request* a `main` y al aprobarlo se despliega a producción.

---

## 7. Dominio propio (opcional)

1. Compra el dominio (Namecheap, GoDaddy, NIC de tu país…).
2. Vercel → tu proyecto → **Settings → Domains → Add** → escribe `sociedad.com`.
3. Vercel te muestra los registros DNS a crear (normalmente un `CNAME` a
   `cname.vercel-dns.com`, o `A 76.76.21.21` para el dominio raíz).
4. Crea esos registros en el panel de tu proveedor y espera la propagación
   (de minutos a unas horas). El HTTPS es automático.

---

## 8. Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| `DATABASE_URL is required` en el log de Vercel | La variable no está definida en Vercel. Settings → Environment Variables → Redeploy. |
| `Error: connect ETIMEDOUT` / `ssl required` | URL de Neon incompleta. Debe terminar en `?sslmode=require`. |
| `password authentication failed` | Contraseña mal copiada. En Neon puedes **Reset password** y volver a copiar la cadena. |
| Funciona en la primera carga y luego da error de *too many connections* | Usa el host **pooled** de Neon (`...-pooler.aws.neon.tech`). |
| `/login` se ve pero al entrar da error 500 | Falta `npx drizzle-kit push` en la base de Neon: las tablas no existen. |
| Cambié el schema y no veo los cambios | Ejecuta `npx drizzle-kit push` con la `DATABASE_URL` de Neon y haz `git push`. |
| El seed de ejemplo no aparece | Solo corre si la base está vacía; vacía las tablas o ingresa datos manualmente. |
| `git push` rechazado | Haz primero `git pull --rebase origin main` y vuelve a intentarlo. |

---

## 9. Copia de seguridad (muy recomendado)

Descarga un respaldo de la base cuando quieras:

```bash
pg_dump --no-owner --no-privileges "postgresql://...neon.tech/neondb?sslmode=require" > backup-sociedad.sql
```

Guardarlo cada mes en tu computadora o en Drive te protege de borrados accidentales.

---

## 10. Resumen de seguridad

- `.env` está en `.gitignore`: **nunca** sube tus claves a GitHub.
- Si publicaste una clave por error: cámbiala en Neon (*Reset password*) y actualiza
  `DATABASE_URL` en Vercel.
- Las contraseñas de usuarios se guardan con `scrypt` + salt, nunca en texto plano.
- Las sesiones viven en la base de datos (cookie `httpOnly`), por eso funcionan bien en
  las funciones serverless de Vercel.
- Solo los usuarios con rol **admin** pueden modificar datos; los socios solo leen.
