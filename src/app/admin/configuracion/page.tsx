import { generatePeriodsAction, saveSettingsAction, updatePeriodAmountAction } from "@/lib/actions";
import { getSettings, listPeriods, listYears } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/money";
import { Card, Empty, Field, inputClass } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const params = await searchParams;
  const [settings, years] = await Promise.all([getSettings(), listYears()]);
  const year = Number(params.year) || years[0] || new Date().getFullYear();
  const periods = await listPeriods(year);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuración</h1>
        <p className="mt-1 text-sm text-slate-500">
          Datos de la sociedad y generación de las quincenas del año.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Datos de la sociedad">
          <ActionForm action={saveSettingsAction} submitLabel="Guardar configuración">
            <div className="space-y-3">
              <Field label="Nombre de la sociedad">
                <input
                  name="societyName"
                  defaultValue={settings.societyName}
                  className={inputClass}
                  required
                />
              </Field>
              <Field
                label="Cuota quincenal por defecto"
                hint="Se usa al generar las quincenas de un año nuevo"
              >
                <input
                  name="defaultFee"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={settings.defaultFee.toFixed(2)}
                  className={inputClass}
                  required
                />
              </Field>
            </div>
          </ActionForm>
        </Card>

        <Card
          title="Generar quincenas de un año"
          subtitle="Crea las 24 quincenas con su fecha de vencimiento"
        >
          <ActionForm
            action={generatePeriodsAction}
            submitLabel="Generar quincenas"
            resetOnSuccess
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Año">
                <input
                  name="year"
                  type="number"
                  min={2000}
                  max={2100}
                  defaultValue={new Date().getFullYear()}
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Monto de la cuota">
                <input
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={settings.defaultFee.toFixed(2)}
                  className={inputClass}
                  required
                />
              </Field>
            </div>
            <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
              Las quincenas ya existentes no se modifican. Luego puedes ajustar el
              monto de cada una en la tabla de abajo.
            </p>
          </ActionForm>
        </Card>
      </div>

      <Card
        title={`Quincenas del año ${year}`}
        subtitle="Monto de la cuota de cada quincena"
        padded={false}
      >
        <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-3">
          {years.map((y) => (
            <a
              key={y}
              href={`/admin/configuracion?year=${y}`}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              {y}
            </a>
          ))}
        </div>
        {periods.length === 0 ? (
          <div className="p-5">
            <Empty>No hay quincenas generadas para {year}.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nº</th>
                  <th className="px-4 py-3">Quincena</th>
                  <th className="px-4 py-3">Vence</th>
                  <th className="px-4 py-3">Monto actual</th>
                  <th className="px-4 py-3">Nuevo monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {periods.map((period) => (
                  <tr key={period.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">#{period.term}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{period.label}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(period.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatMoney(period.amountCents)}
                    </td>
                    <td className="px-4 py-3">
                      <form action={updatePeriodAmountAction} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={period.id} />
                        <input
                          name="amount"
                          type="number"
                          step="0.01"
                          min="0"
                          defaultValue={(period.amountCents / 100).toFixed(2)}
                          className="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                          aria-label={`Nuevo monto quincena ${period.term}`}
                        />
                        <SubmitButton variant="soft">Actualizar</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="text-xs text-slate-400">
        El monto de cada quincena se aplica a los pagos nuevos marcados en la
        planilla de cuotas.
      </p>
    </div>
  );
}
