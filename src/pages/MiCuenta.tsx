import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import PageHeader from "../components/common/PageHeader";
import FormField, { inputClass } from "../components/form/FormField";
import { useAuth } from "../context/AuthContext";
import { cambiarMiCodigoSeguridad, cambiarMiPin, getMiCuenta } from "../services/api";
import { mensajeError, fechaCorta } from "../utils/formato";

// "2026-11-04 14:30" → "04/11/2026 a las 14:30"
const fechaHora = (f: string) => `${fechaCorta(f)} a las ${f.slice(11, 16)}`;

// Datos del usuario, su PIN para entrar y (quien autoriza) su código de seguridad
export default function MiCuenta() {
    const { user } = useAuth();
    const [pinInfo, setPinInfo] = useState<{ tiene_pin: boolean; pin_actualizado_at: string | null } | null>(null);
    const [form, setForm] = useState({ password_actual: "", pin: "", pin_confirmation: "" });
    const [guardando, setGuardando] = useState(false);

    // El código de seguridad solo lo necesita quien autoriza (el administrador)
    const [codigoInfo, setCodigoInfo] = useState<{ autoriza: boolean; tiene: boolean; actualizado: string | null } | null>(null);

    useEffect(() => {
        getMiCuenta().then((d) => {
            setPinInfo({ tiene_pin: d.tiene_pin, pin_actualizado_at: d.pin_actualizado_at });
            setCodigoInfo({
                autoriza: d.roles.includes("admin") || d.permissions.includes("pos.anular"),
                tiene: d.tiene_codigo_seguridad, actualizado: d.codigo_seguridad_actualizado_at,
            });
        }).catch(() => null);
    }, []);

    const soloNumeros = (v: string) => v.replace(/\D/g, "").slice(0, 6);
    const listo = form.password_actual && form.pin.length >= 4 && form.pin === form.pin_confirmation;

    const guardar = async (e: React.FormEvent) => {
        e.preventDefault();
        setGuardando(true);
        try {
            const res = await cambiarMiPin(form);
            setPinInfo({ tiene_pin: true, pin_actualizado_at: res.pin_actualizado_at });
            setForm({ password_actual: "", pin: "", pin_confirmation: "" });
            toast.success(res.message);
        } catch (err) {
            toast.error(mensajeError(err, "No se pudo guardar el PIN"));
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="p-6">
            <PageHeader title="Mi cuenta" subtitle="Tus datos, tu PIN y tu código de seguridad" />

            <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-6">
                    <h2 className="font-semibold text-gray-800">Datos</h2>
                    <dl className="space-y-2 text-sm">
                        <div><dt className="text-gray-500">Nombre</dt><dd className="font-medium text-gray-800">{user?.nombre}</dd></div>
                        <div><dt className="text-gray-500">Correo</dt><dd className="font-medium text-gray-800">{user?.email}</dd></div>
                        <div><dt className="text-gray-500">Rol</dt><dd className="font-medium text-gray-800">{user?.roles?.join(", ") || "—"}</dd></div>
                    </dl>
                </section>

                <form onSubmit={guardar} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
                    <div>
                        <h2 className="font-semibold text-gray-800">PIN para entrar</h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Con él entras a la tablet bloqueada sin correo ni contraseña. Para autorizar lo que pide el mesero
                            se usa el código de seguridad (si ya lo creaste).
                        </p>
                        <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${pinInfo?.tiene_pin ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
                            {pinInfo === null ? "Cargando..." : pinInfo.tiene_pin && pinInfo.pin_actualizado_at
                                ? `PIN establecido el ${fechaHora(pinInfo.pin_actualizado_at)}`
                                : pinInfo.tiene_pin ? "Tienes un PIN" : "Todavía no tienes PIN: mientras tanto se autoriza con tu contraseña"}
                        </p>
                    </div>

                    <FormField label="Tu contraseña actual" required>
                        <input type="password" className={inputClass} autoComplete="current-password" value={form.password_actual}
                            onChange={(e) => setForm({ ...form, password_actual: e.target.value })} />
                    </FormField>
                    <div className="grid grid-cols-2 gap-3">
                        <FormField label={pinInfo?.tiene_pin ? "PIN nuevo" : "PIN"} required hint="4 a 6 números">
                            <input type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={form.pin}
                                onChange={(e) => setForm({ ...form, pin: soloNumeros(e.target.value) })} />
                        </FormField>
                        <FormField label="Repite el PIN" required>
                            <input type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={form.pin_confirmation}
                                onChange={(e) => setForm({ ...form, pin_confirmation: soloNumeros(e.target.value) })} />
                        </FormField>
                    </div>
                    {form.pin_confirmation && form.pin !== form.pin_confirmation && <p className="text-sm text-red-600">Los PIN no coinciden</p>}

                    <div className="flex justify-end">
                        <button type="submit" disabled={!listo || guardando}
                            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                            {guardando ? "Guardando..." : pinInfo?.tiene_pin ? "Cambiar PIN" : "Guardar PIN"}
                        </button>
                    </div>
                </form>

                {codigoInfo?.autoriza && <CodigoSeguridad info={codigoInfo} onGuardado={(f) => setCodigoInfo({ ...codigoInfo, tiene: true, actualizado: f })} />}
            </div>
        </div>
    );
}

/**
 * Código de seguridad: con él quien autoriza (el administrador) aprueba en el equipo del mesero
 * anular un gasto o una venta, cancelar lo enviado o dar más descuento. Es distinto del PIN de entrar;
 * desde que existe, ni ese PIN ni la contraseña sirven para autorizar.
 */
function CodigoSeguridad({ info, onGuardado }: { info: { tiene: boolean; actualizado: string | null }; onGuardado: (f: string) => void }) {
    const [form, setForm] = useState({ password_actual: "", codigo: "", codigo_confirmation: "" });
    const [guardando, setGuardando] = useState(false);
    const soloNumeros = (v: string) => v.replace(/\D/g, "").slice(0, 8);
    const listo = form.password_actual && form.codigo.length >= 4 && form.codigo === form.codigo_confirmation;

    const guardar = async (e: React.FormEvent) => {
        e.preventDefault();
        setGuardando(true);
        try {
            const res = await cambiarMiCodigoSeguridad(form);
            onGuardado(res.codigo_seguridad_actualizado_at);
            setForm({ password_actual: "", codigo: "", codigo_confirmation: "" });
            toast.success(res.message);
        } catch (err) {
            toast.error(mensajeError(err, "No se pudo guardar el código de seguridad"));
        } finally {
            setGuardando(false);
        }
    };

    return (
        <form onSubmit={guardar} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 lg:col-span-2">
            <div>
                <h2 className="font-semibold text-gray-800">Código de seguridad</h2>
                <p className="mt-1 text-sm text-gray-500">
                    Lo escribes en la tablet del mesero para autorizar: anular un gasto o una venta, cancelar algo ya enviado
                    o dar más descuento del permitido. No es el PIN para entrar: los meseros no lo deben conocer.
                </p>
                <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${info.tiene ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
                    {info.tiene && info.actualizado ? `Código establecido el ${fechaHora(info.actualizado)}`
                        : info.tiene ? "Tienes un código de seguridad"
                        : "Todavía no tienes código de seguridad: mientras tanto se autoriza con tu PIN de entrar"}
                </p>
            </div>

            <FormField label="Tu contraseña actual" required>
                <input type="password" className={inputClass} autoComplete="current-password" value={form.password_actual}
                    onChange={(e) => setForm({ ...form, password_actual: e.target.value })} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
                <FormField label={info.tiene ? "Código nuevo" : "Código"} required hint="4 a 8 números, distinto de tu PIN">
                    <input type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={form.codigo}
                        onChange={(e) => setForm({ ...form, codigo: soloNumeros(e.target.value) })} />
                </FormField>
                <FormField label="Repite el código" required>
                    <input type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={form.codigo_confirmation}
                        onChange={(e) => setForm({ ...form, codigo_confirmation: soloNumeros(e.target.value) })} />
                </FormField>
            </div>
            {form.codigo_confirmation && form.codigo !== form.codigo_confirmation && <p className="text-sm text-red-600">Los códigos no coinciden</p>}

            <div className="flex justify-end">
                <button type="submit" disabled={!listo || guardando}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                    {guardando ? "Guardando..." : info.tiene ? "Cambiar código" : "Guardar código"}
                </button>
            </div>
        </form>
    );
}
