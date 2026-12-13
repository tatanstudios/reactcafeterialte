import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import { ComandasTurnoResponse, FiltrosComandasTurno, getComandasTurno, reimprimirComandaCaja } from '../../services/caja';
import { getConfiguracionNegocio } from '../../services/configuracion';
import { ComandaInterface } from '../../types/mesas';
import { imprimirComandasNavegador } from '../../utils/imprimirComandas';
import { fechaHora, mensajeError } from '../../utils/formato';

const cantidad = (n: number) => String(Math.round(n * 1000) / 1000);
const selectClass = 'h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-blue-400 focus:outline-none';

interface Props {
    // Turno de la caja (abierto o no): se ven las comandas enviadas mientras estuvo abierto
    turno: { id: number; caja: string } | null;
    onClose: () => void;
}

// Comandas que se enviaron a cocina o barra en el turno: por mesa, área, mesero o producto, y reimprimirlas
export default function ComandasTurnoModal({ turno, onClose }: Props) {
    return turno ? <Contenido key={turno.id} turno={turno} onClose={onClose} /> : null;
}

function Contenido({ turno, onClose }: { turno: NonNullable<Props['turno']>; onClose: () => void }) {
    const [filtros, setFiltros] = useState<FiltrosComandasTurno>({ terminal_id: '', area_id: '', usuario_id: '', estado: '', buscar: '' });
    const [buscar, setBuscar] = useState('');
    const [datos, setDatos] = useState<ComandasTurnoResponse | null>(null);
    const [cargando, setCargando] = useState(false);
    const [imprimiendo, setImprimiendo] = useState<number | null>(null);
    const [negocio, setNegocio] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            setDatos(await getComandasTurno(turno.id, filtros));
        } catch (e) {
            toast.error(mensajeError(e, 'No se pudieron cargar las comandas'));
        } finally {
            setCargando(false);
        }
    }, [turno.id, filtros]);

    useEffect(() => { cargar(); }, [cargar]);
    useEffect(() => { getConfiguracionNegocio().then((n) => setNegocio(n?.nombre ?? null)).catch(() => null); }, []);
    // El buscador espera a que dejen de escribir
    useEffect(() => {
        const id = setTimeout(() => setFiltros((f) => (f.buscar === buscar.trim() ? f : { ...f, buscar: buscar.trim() })), 400);
        return () => clearTimeout(id);
    }, [buscar]);

    const cambiar = (c: Partial<FiltrosComandasTurno>) => setFiltros((f) => ({ ...f, ...c }));
    const hayFiltros = !!(filtros.terminal_id || filtros.area_id || filtros.usuario_id || filtros.estado || filtros.buscar);

    // Sale en la impresora de su área como COPIA; sin impresora, por el navegador
    const reimprimir = async (c: ComandaInterface) => {
        setImprimiendo(c.id);
        try {
            const r = await reimprimirComandaCaja(c.id);
            if (r.impreso) toast.success(`Comanda #${c.numero}: ${r.message}`);
            else imprimirComandasNavegador([r.comanda], true, negocio);
        } catch (e) {
            toast.error(mensajeError(e, 'No se pudo reimprimir'));
        } finally {
            setImprimiendo(null);
        }
    };

    const f = datos?.filtros;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-3">
            <div className="flex max-h-[94vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-xl">
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
                    <div>
                        <h2 className="text-xl font-semibold">Comandas enviadas · {turno.caja}</h2>
                        <p className="text-sm text-gray-500">
                            Turno #{turno.id}{datos?.turno.abierto_at ? ` · desde ${fechaHora(datos.turno.abierto_at)}` : ''}
                            {datos?.turno.cerrado_at ? ` hasta ${fechaHora(datos.turno.cerrado_at)}` : ''}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg px-3 py-1 text-2xl leading-none text-gray-400 hover:bg-gray-100" aria-label="Cerrar">×</button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-6 py-3">
                    <select className={selectClass} value={filtros.terminal_id} onChange={(e) => cambiar({ terminal_id: e.target.value ? Number(e.target.value) : '' })} aria-label="Mesa">
                        <option value="">Todas las mesas</option>
                        {f?.terminales.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    </select>
                    <select className={selectClass} value={filtros.area_id} onChange={(e) => cambiar({ area_id: e.target.value ? Number(e.target.value) : '' })} aria-label="Área">
                        <option value="">Todas las áreas</option>
                        {f?.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                    </select>
                    <select className={selectClass} value={filtros.usuario_id} onChange={(e) => cambiar({ usuario_id: e.target.value ? Number(e.target.value) : '' })} aria-label="Mesero">
                        <option value="">Todos los meseros</option>
                        {f?.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                    </select>
                    <select className={selectClass} value={filtros.estado} onChange={(e) => cambiar({ estado: e.target.value as FiltrosComandasTurno['estado'] })} aria-label="Estado">
                        <option value="">Todas</option>
                        <option value="activas">Sin cancelar</option>
                        <option value="cancelada">Canceladas</option>
                    </select>
                    <input className={`${selectClass} min-w-[180px] flex-1`} value={buscar} onChange={(e) => setBuscar(e.target.value)}
                        placeholder="Número, producto, sabor o nota" />
                    {hayFiltros && (
                        <button type="button" onClick={() => { setBuscar(''); setFiltros({ terminal_id: '', area_id: '', usuario_id: '', estado: '', buscar: '' }); }}
                            className="text-sm text-blue-600 hover:underline">Quitar filtros</button>
                    )}
                    <button type="button" onClick={cargar} disabled={cargando}
                        className="ml-auto rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                        {cargando ? 'Cargando…' : 'Actualizar'}
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto bg-gray-50 p-4">
                    {!datos && <p className="p-6 text-center text-gray-500">Cargando…</p>}
                    {datos && datos.comandas.length === 0 && (
                        <p className="p-6 text-center text-gray-500">{hayFiltros ? 'Ninguna comanda coincide con los filtros' : 'En este turno no se ha enviado ninguna comanda'}</p>
                    )}
                    {datos && datos.comandas.length > 0 && (
                        <>
                            <p className="mb-2 text-sm text-gray-500">{datos.comandas.length} comanda(s){datos.comandas.length >= 300 ? ' (las 300 más recientes)' : ''}</p>
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {datos.comandas.map((c) => {
                                    const anulada = c.estado === 'cancelada';
                                    return (
                                        <section key={c.id} className={`flex flex-col overflow-hidden rounded-xl border-2 bg-white ${anulada ? 'opacity-60' : ''}`} style={{ borderColor: c.color }}>
                                            <header className="px-4 py-2 text-white" style={{ backgroundColor: c.color }}>
                                                <div className="flex justify-between font-semibold"><span>#{c.numero} · {c.terminal}</span><span>{c.area ?? 'General'}</span></div>
                                                <div className="flex justify-between text-xs opacity-90">
                                                    <span>{fechaHora(c.enviada_at)}</span>
                                                    <span>{[c.cuenta ?? (c.cuentas ?? []).join(', '), c.usuario].filter(Boolean).join(' · ')}</span>
                                                </div>
                                            </header>
                                            <ul className="flex-1 divide-y divide-gray-100">
                                                {c.items.map((i) => (
                                                    <li key={i.id} className="px-4 py-2 text-sm">
                                                        <p className="text-gray-900">
                                                            <span className={i.cancelado ? 'line-through opacity-50' : ''}>{cantidad(i.cantidad)}  {i.nombre}</span>
                                                            {!c.cuenta && i.cuenta && <span className="ml-1 text-xs font-semibold text-blue-700">· {i.cuenta}</span>}
                                                            {i.cancelado && !anulada && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700">Cancelado</span>}
                                                        </p>
                                                        {i.modificadores.map((m) => <p key={m} className="pl-4 text-xs text-gray-500">+ {m}</p>)}
                                                        {(i.ajustes ?? []).map((t) => <p key={t} className="pl-4 text-xs font-semibold text-red-700">! {t}</p>)}
                                                        {i.notas && <p className="pl-4 text-xs italic text-gray-500">{i.notas}</p>}
                                                    </li>
                                                ))}
                                            </ul>
                                            <footer className="flex items-center justify-between gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2">
                                                <span className={`text-sm font-medium ${anulada ? 'text-red-600' : 'text-gray-600'}`}>{anulada ? 'Cancelada' : 'Enviada'}</span>
                                                {!anulada && (
                                                    <button type="button" disabled={imprimiendo === c.id} onClick={() => reimprimir(c)}
                                                        className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50">
                                                        {imprimiendo === c.id ? 'Imprimiendo…' : '🖨 Reimprimir'}
                                                    </button>
                                                )}
                                            </footer>
                                        </section>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
