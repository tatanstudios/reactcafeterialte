import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { getPermisosUsuario, guardarPermisosUsuario, PermisosUsuarioInterface } from "../../services/seguridad";
import { mensajeError } from "../../utils/formato";
import { sinTildes } from "../../utils/texto";

/**
 * Permisos extra de UNA persona, además de los de su rol: por ejemplo, darle a un mesero
 * las entradas de inventario sin dárselas a todos los meseros. Lo que ya da el rol sale
 * marcado y gris (se cambia en Roles y permisos).
 */
export default function PermisosExtraModal({ usuarioId, onClose, onGuardado }: { usuarioId: number | null; onClose: () => void; onGuardado: () => void }) {
    const [datos, setDatos] = useState<PermisosUsuarioInterface | null>(null);
    const [extra, setExtra] = useState<Set<string>>(new Set());
    const [guardando, setGuardando] = useState(false);
    const [buscar, setBuscar] = useState("");

    useEffect(() => {
        if (!usuarioId) return;
        setDatos(null);
        setBuscar("");
        getPermisosUsuario(usuarioId)
            .then((d) => {
                setDatos(d);
                setExtra(new Set(d.modulos.flatMap((m) => m.permisos.filter((p) => p.extra).map((p) => p.nombre))));
            })
            .catch((err) => { toast.error(mensajeError(err, "No se pudieron cargar los permisos")); onClose(); });
    }, [usuarioId, onClose]);

    if (!usuarioId) return null;

    const alternar = (nombre: string) => setExtra((s) => {
        const n = new Set(s);
        if (n.has(nombre)) n.delete(nombre); else n.add(nombre);
        return n;
    });

    const guardar = async () => {
        setGuardando(true);
        try {
            const r = await guardarPermisosUsuario(usuarioId, [...extra]);
            toast.success(r.message);
            onGuardado();
            onClose();
        } catch (err) {
            toast.error(mensajeError(err, "No se pudieron guardar los permisos"));
        } finally {
            setGuardando(false);
        }
    };

    // Sin tildes: «catalogo» encuentra «Catálogo»
    const t = sinTildes(buscar.trim());
    const modulos = (datos?.modulos ?? [])
        .map((m) => ({ ...m, permisos: m.permisos.filter((p) => !t || sinTildes(p.descripcion).includes(t) || sinTildes(m.modulo).includes(t)) }))
        .filter((m) => m.permisos.length > 0);

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
                <div className="border-b border-gray-100 p-5">
                    <h2 className="text-lg font-semibold">Permisos extra{datos ? ` de ${datos.usuario.nombre}` : ""}</h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Marca lo que solo esta persona puede hacer, además de su rol{datos?.usuario.rol ? ` (${datos.usuario.rol})` : ""}.
                        Lo gris ya se lo da su rol: eso se cambia en Roles y permisos y aplica a todos los de ese rol.
                    </p>
                    <input type="text" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar permiso (inventario, gastos...)"
                        className="mt-3 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-blue-400 focus:outline-none" />
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                    {!datos && <p className="text-sm text-gray-500">Cargando...</p>}
                    {datos?.usuario.es_admin && <p className="text-sm text-gray-600">El administrador tiene acceso total: no necesita permisos extra.</p>}
                    {datos && !datos.usuario.es_admin && modulos.map((m) => (
                        <div key={m.modulo}>
                            <h3 className="mb-1 text-xs font-semibold uppercase text-gray-500">{m.modulo}</h3>
                            {m.permisos.map((p) => (
                                <label key={p.nombre} title={p.ayuda ?? undefined}
                                    className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm ${p.del_rol ? "text-gray-400" : "cursor-pointer hover:bg-gray-50"}`}>
                                    <input type="checkbox" className="h-4 w-4" disabled={p.del_rol}
                                        checked={p.del_rol || extra.has(p.nombre)} onChange={() => alternar(p.nombre)} />
                                    <span className="flex-1">{p.descripcion}</span>
                                    {p.del_rol && <span className="text-xs">por su rol</span>}
                                    {!p.del_rol && extra.has(p.nombre) && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">extra</span>}
                                </label>
                            ))}
                        </div>
                    ))}
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-100 p-4">
                    <button type="button" onClick={onClose} disabled={guardando} className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm hover:bg-gray-200">Cancelar</button>
                    {datos && !datos.usuario.es_admin && (
                        <button type="button" onClick={guardar} disabled={guardando}
                            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                            {guardando ? "Guardando..." : `Guardar (${extra.size} extra)`}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
