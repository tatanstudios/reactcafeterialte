import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import { getListadoCompras, guardarListadoCompras, ProductoListadoCompras } from "../../services/compras";
import { mensajeError } from "../../utils/formato";

/**
 * Listado de compras: los productos que puede comprar quien no tiene «Comprar cualquier
 * producto» (el mesero). Solo esos le salen al registrar una compra.
 */
export default function ListadoComprasModal({ abierto, onClose }: { abierto: boolean; onClose: () => void }) {
    const [productos, setProductos] = useState<ProductoListadoCompras[] | null>(null);
    const [elegidos, setElegidos] = useState<Set<number>>(new Set());
    const [buscar, setBuscar] = useState("");
    const [soloElegidos, setSoloElegidos] = useState(false);
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        if (!abierto) return;
        setProductos(null);
        setBuscar("");
        setSoloElegidos(false);
        getListadoCompras()
            .then((p) => { setProductos(p); setElegidos(new Set(p.filter((x) => x.en_listado).map((x) => x.id))); })
            .catch((err) => { toast.error(mensajeError(err, "No se pudo cargar el listado")); onClose(); });
    }, [abierto, onClose]);

    const visibles = useMemo(() => {
        const t = buscar.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
        return (productos ?? []).filter((p) => (!soloElegidos || elegidos.has(p.id))
            && (!t || `${p.nombre} ${p.categorias.join(" ")}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(t)));
    }, [productos, buscar, soloElegidos, elegidos]);

    if (!abierto) return null;

    const alternar = (id: number) => setElegidos((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });

    const guardar = async () => {
        setGuardando(true);
        try {
            await guardarListadoCompras([...elegidos]);
            toast.success("Listado de compras guardado");
            onClose();
        } catch (err) {
            toast.error(mensajeError(err, "No se pudo guardar"));
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
                <div className="border-b border-gray-100 p-5">
                    <h2 className="text-lg font-semibold">Listado de compras</h2>
                    <p className="mt-1 text-sm text-gray-500">Los productos marcados son los que el mesero puede agregar al registrar una compra.</p>
                    <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto o categoría"
                        className="mt-3 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-blue-400 focus:outline-none" />
                    {productos && (
                        <div className="mt-3 flex gap-2">
                            {([[false, `Todos (${productos.length})`], [true, `En el listado (${elegidos.size})`]] as const).map(([v, texto]) => (
                                <button key={String(v)} type="button" onClick={() => setSoloElegidos(v)}
                                    className={`rounded-full border px-3 py-1.5 text-sm font-medium ${soloElegidos === v ? "border-gray-800 bg-gray-800 text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
                                    {texto}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <div className="flex-1 space-y-1.5 overflow-y-auto p-5">
                    {!productos && <p className="text-sm text-gray-500">Cargando...</p>}
                    {visibles.map((p) => (
                        <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 ${elegidos.has(p.id) ? "border-blue-300 bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`}>
                            <input type="checkbox" checked={elegidos.has(p.id)} onChange={() => alternar(p.id)} className="h-4 w-4" />
                            <span className="flex-1">
                                <span className="block text-sm font-medium text-gray-800">{p.nombre}</span>
                                {(p.categorias.length > 0 || p.unidad) && (
                                    <span className="block text-xs text-gray-500">{[p.categorias.join(", "), p.unidad].filter(Boolean).join(" · ")}</span>
                                )}
                            </span>
                        </label>
                    ))}
                    {productos && visibles.length === 0 && (
                        <p className="text-sm text-gray-500">{soloElegidos ? "Todavía no hay productos en el listado." : "Ningún producto coincide."}</p>
                    )}
                </div>
                <div className="flex justify-end gap-2 border-t border-gray-100 p-4">
                    <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancelar</button>
                    <button type="button" onClick={guardar} disabled={!productos || guardando}
                        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                        {guardando ? "Guardando..." : `Guardar (${elegidos.size} en el listado)`}
                    </button>
                </div>
            </div>
        </div>
    );
}
