import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import PageHeader from "../../../components/common/PageHeader";
import { eliminarTrabajo, eliminarTrabajosConError, getTrabajosImpresion, reintentarTrabajo } from "../../../services/impresion";
import { TrabajoImpresionInterface } from "../../../types/interfaces";
import { fechaHora, mensajeError } from "../../../utils/formato";

/**
 * Impresiones con error, para quien tiene «impresoras.errores» (el mesero): ve las comandas y
 * tickets que no salieron, los reintenta o los borra. No configura impresoras.
 */
export default function ImpresionesConError() {
    const [trabajos, setTrabajos] = useState<TrabajoImpresionInterface[] | null>(null);
    const [reintentando, setReintentando] = useState<number | null>(null);

    const cargar = useCallback(() => {
        getTrabajosImpresion({ estado: "error" })
            .then((res) => setTrabajos(res.trabajos))
            .catch((err) => { toast.error(mensajeError(err, "No se pudieron cargar")); setTrabajos([]); });
    }, []);
    useEffect(cargar, [cargar]);

    const reintentar = async (t: TrabajoImpresionInterface) => {
        setReintentando(t.id);
        try {
            const res = await reintentarTrabajo(t.id);
            if (res.impreso) toast.success("Impreso");
            else toast(res.message);
        } catch (err) {
            toast.error(mensajeError(err, "No se pudo reintentar"));
        } finally {
            setReintentando(null);
            cargar();
        }
    };

    const borrar = async (t?: TrabajoImpresionInterface) => {
        setReintentando(t?.id ?? 0);
        try {
            const res = t ? await eliminarTrabajo(t.id) : await eliminarTrabajosConError();
            toast.success(res.message);
        } catch (err) {
            toast.error(mensajeError(err, "No se pudo borrar"));
        } finally {
            setReintentando(null);
            cargar();
        }
    };

    return (
        <div className="p-4 sm:p-6">
            <PageHeader title="Impresiones con error" subtitle="Comandas y tickets que no salieron: revisa la impresora y reintenta" />
            <div className="mt-4 rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
                    <h2 className="font-semibold text-gray-800">Pendientes de reintentar</h2>
                    <div className="flex items-center gap-4">
                        {(trabajos?.length ?? 0) > 1 && (
                            <button type="button" onClick={() => borrar()} disabled={reintentando !== null}
                                className="text-sm font-medium text-red-600 hover:underline disabled:opacity-50">Borrar todos</button>
                        )}
                        <button type="button" onClick={cargar} className="text-sm font-medium text-blue-700 hover:underline">Actualizar</button>
                    </div>
                </div>
                {trabajos === null && <p className="px-5 py-6 text-sm text-gray-500">Cargando...</p>}
                {trabajos?.length === 0 && <p className="px-5 py-6 text-sm text-gray-500">Sin errores de impresión 👍</p>}
                <div className="divide-y divide-gray-100">
                    {(trabajos ?? []).map((t) => (
                        <div key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-gray-800">{t.tipo_texto} · {t.impresora ?? "sin impresora"}</p>
                                <p className="text-xs text-red-600">{t.error}</p>
                                <p className="text-xs text-gray-400">{fechaHora(t.fecha)} · {t.intentos} intento(s){t.usuario ? ` · ${t.usuario}` : ""}</p>
                            </div>
                            <button type="button" onClick={() => reintentar(t)} disabled={reintentando !== null}
                                className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50">
                                {reintentando === t.id ? "Enviando..." : "Reintentar"}
                            </button>
                            <button type="button" onClick={() => borrar(t)} disabled={reintentando !== null}
                                className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                                Borrar
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
