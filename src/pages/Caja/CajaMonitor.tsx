import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import MovimientoCajaModal, { MovimientoCajaForm } from '../../components/caja/MovimientoCajaModal';
import ComandasTurnoModal from '../../components/caja/ComandasTurnoModal';
import { useAuth } from '../../context/AuthContext';
import { useCaja } from '../../context/CajaContext';
import { getMonitorCajas, registrarMovimientoCaja } from '../../services/caja';
import { MonitorCajaInterface, MonitorCajasResponseInterface, MonitorMetodoInterface } from '../../types/caja';
import { dinero, fechaHora, mensajeError } from '../../utils/formato';
import { CargandoPagina } from '../../components/ui/loading/Cargando';

const CADA_SEGUNDOS = 30;

const Diferencia = ({ valor }: { valor: number | null }) => {
    if (valor === null) return <span className="text-gray-400">—</span>;
    if (Math.abs(valor) < 0.005) return <StatusBadge tone="success">Cuadra</StatusBadge>;
    return valor < 0
        ? <StatusBadge tone="danger">Faltante {dinero(-valor)}</StatusBadge>
        : <StatusBadge tone="warning">Sobrante {dinero(valor)}</StatusBadge>;
};

const Metodos = ({ metodos }: { metodos: MonitorMetodoInterface[] }) => (
    <div className="divide-y divide-gray-100">
        {metodos.length === 0 && <p className="py-2 text-sm text-gray-400">Sin movimientos</p>}
        {metodos.map(m => (
            <div key={m.metodo_pago_id ?? m.nombre} className="flex items-center justify-between py-1.5 text-sm">
                <span className="text-gray-700">
                    {m.nombre}
                    {m.salidas > 0 && <span className="ml-1 text-xs text-gray-400">(entró {dinero(m.entradas)} · salió {dinero(m.salidas)})</span>}
                </span>
                <span className={`font-medium ${m.neto < 0 ? 'text-red-600' : 'text-gray-800'}`}>{dinero(m.neto)}</span>
            </div>
        ))}
    </div>
);

type TipoMovimiento = 'ingreso' | 'egreso';

// onMovimiento: solo con «caja.movimientos» o «caja.pedir_movimientos» (sin el primero la API pide el código del administrador)
// onComandas: ver las comandas enviadas en el turno abierto y reimprimirlas
function TarjetaCaja({ caja, onMovimiento, onComandas }: { caja: MonitorCajaInterface; onMovimiento?: (tipo: TipoMovimiento) => void; onComandas: () => void }) {
    const t = caja.turno;

    return (
        <div className={`rounded-xl border bg-white p-5 shadow-sm ${t ? 'border-green-200' : 'border-gray-200'}`}>
            <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-semibold text-gray-800">{caja.nombre}</h3>
                    {t
                        ? <p className="text-sm text-gray-500">Abrió {t.usuario_apertura} · {fechaHora(t.abierto_at)}</p>
                        : <p className="text-sm text-gray-500">{caja.ultimo_cierre ? `Cerró ${caja.ultimo_cierre.cerro} · ${fechaHora(caja.ultimo_cierre.cerrado_at)}` : 'Nunca se ha abierto'}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                    {t ? <StatusBadge tone="success">Abierta</StatusBadge> : <StatusBadge>Cerrada</StatusBadge>}
                    {!caja.activo && <StatusBadge tone="warning">Desactivada</StatusBadge>}
                </div>
            </div>

            <div className="mb-4 rounded-lg bg-gray-50 p-3">
                <p className="text-xs text-gray-500">{t ? 'Efectivo que debería haber en la gaveta' : 'Efectivo que quedó en la gaveta'}</p>
                <p className="text-2xl font-semibold text-gray-900">{caja.efectivo_en_gaveta !== null ? dinero(caja.efectivo_en_gaveta) : '—'}</p>
                {t && <p className="text-xs text-gray-500">Fondo {dinero(t.fondo_inicial)} + efectivo que entró − lo que salió</p>}
            </div>

            {t ? (
                <>
                    <div className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                        <div><p className="text-xs text-gray-500">Ventas</p><p className="font-semibold text-blue-700">{dinero(t.ventas)}</p><p className="text-xs text-gray-400">{t.num_ventas} ticket(s)</p></div>
                        <div><p className="text-xs text-gray-500">Ingresos</p><p className="font-semibold text-green-700">{dinero(t.ingresos)}</p></div>
                        <div><p className="text-xs text-gray-500">Egresos y gastos</p><p className="font-semibold text-red-600">{dinero(t.egresos)}</p></div>
                        <div><p className="text-xs text-gray-500">Devoluciones</p><p className="font-semibold text-gray-700">{dinero(t.devoluciones)}</p></div>
                    </div>

                    {onMovimiento && (
                        <div className="mb-4 flex gap-2">
                            <button type="button" onClick={() => onMovimiento('ingreso')}
                                className="flex-1 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700">+ Ingreso</button>
                            <button type="button" onClick={() => onMovimiento('egreso')}
                                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">− Egreso</button>
                        </div>
                    )}

                    <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Por forma de pago</p>
                    <Metodos metodos={t.por_metodo} />

                    {t.ventas_por_usuario.length > 0 && (
                        <>
                            <p className="mb-1 mt-4 text-xs font-semibold uppercase text-gray-500">Ventas por empleado</p>
                            <div className="divide-y divide-gray-100">
                                {t.ventas_por_usuario.map((u, i) => (
                                    <div key={i} className="flex justify-between py-1.5 text-sm">
                                        <span className="text-gray-700">{u.usuario ?? '—'} <span className="text-xs text-gray-400">({u.cantidad})</span></span>
                                        <span className="font-medium text-gray-800">{dinero(u.total)}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
                        <span>
                            {t.ultimo_arqueo
                                ? <>Último arqueo {fechaHora(t.ultimo_arqueo.fecha)}: contó {dinero(t.ultimo_arqueo.total_contado)} <Diferencia valor={t.ultimo_arqueo.diferencia} /></>
                                : 'Sin arqueos en este turno'}
                        </span>
                        <div className="flex gap-2">
                            <button type="button" onClick={onComandas} className="rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-700 hover:bg-amber-100">Comandas enviadas</button>
                            <Link to={`/caja/turnos/${t.id}`} className="rounded-md bg-blue-50 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100">Ver movimientos</Link>
                        </div>
                    </div>
                </>
            ) : caja.ultimo_cierre && (
                <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Último turno: ventas {dinero(caja.ultimo_cierre.total_ventas)} · <Diferencia valor={caja.ultimo_cierre.diferencia} /></span>
                    <Link to={`/caja/turnos/${caja.ultimo_cierre.id}`} className="rounded-md bg-blue-50 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100">Ver</Link>
                </div>
            )}
        </div>
    );
}

// Monitor de cajas: el administrador ve en vivo cómo va el dinero de todas las cajas
export default function CajaMonitor() {
    const [datos, setDatos] = useState<MonitorCajasResponseInterface | null>(null);
    const [cargando, setCargando] = useState(false);
    const { hasPermission } = useAuth();
    const { catalogos } = useCaja();
    const pideMovimientos = hasPermission('caja.movimientos') || hasPermission('caja.pedir_movimientos');
    // Ingreso o egreso en el turno abierto de cualquier caja
    const [movimiento, setMovimiento] = useState<{ caja: MonitorCajaInterface; tipo: TipoMovimiento } | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [comandasDe, setComandasDe] = useState<{ id: number; caja: string } | null>(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            setDatos(await getMonitorCajas());
        } catch (error) {
            toast.error(mensajeError(error, 'Error al cargar las cajas'));
        } finally {
            setCargando(false);
        }
    }, []);

    // Se actualiza solo mientras la página está abierta
    useEffect(() => {
        cargar();
        const id = setInterval(cargar, CADA_SEGUNDOS * 1000);
        return () => clearInterval(id);
    }, [cargar]);

    const registrar = async (form: MovimientoCajaForm) => {
        const turnoId = movimiento?.caja.turno?.id;
        if (!turnoId) return;
        setGuardando(true);
        try {
            const res = await registrarMovimientoCaja(turnoId, form);
            toast.success(res.message);
            setMovimiento(null);
            cargar();
        } catch (error) {
            toast.error(mensajeError(error, 'No se pudo registrar el movimiento'));
        } finally {
            setGuardando(false);
        }
    };

    if (!datos) return <CargandoPagina />;

    const r = datos.resumen;

    return (
        <div className="p-6">
            <MovimientoCajaModal
                tipo={movimiento?.tipo ?? null}
                metodos={catalogos?.metodos_pago ?? []}
                subtitulo={movimiento ? `${movimiento.caja.nombre} · turno de ${movimiento.caja.turno?.usuario_apertura ?? ''}` : undefined}
                isLoading={guardando}
                onClose={() => setMovimiento(null)}
                onConfirm={registrar}
            />
            <ComandasTurnoModal turno={comandasDe} onClose={() => setComandasDe(null)} />
            <PageHeader title="Monitor de cajas" subtitle="Cómo va el dinero de todas las cajas, en vivo" />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-500">Actualizado {datos.generado.slice(11, 16)} · se refresca cada {CADA_SEGUNDOS} s</p>
                <button onClick={cargar} disabled={cargando} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    {cargando ? 'Actualizando…' : 'Actualizar'}
                </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs text-gray-500">Ventas de hoy</p>
                    <p className="text-2xl font-semibold text-blue-700">{dinero(r.ventas_hoy)}</p>
                    <p className="text-xs text-gray-400">{r.num_ventas_hoy} ticket(s){r.devoluciones_hoy > 0 && ` · devoluciones ${dinero(r.devoluciones_hoy)}`}</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs text-gray-500">Efectivo en las cajas</p>
                    <p className="text-2xl font-semibold text-gray-900">{dinero(r.efectivo_en_cajas)}</p>
                    <p className="text-xs text-gray-400">Suma de todas las gavetas</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs text-gray-500">Cajas abiertas</p>
                    <p className="text-2xl font-semibold">{r.cajas_abiertas} <span className="text-base font-normal text-gray-400">de {r.cajas}</span></p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs text-gray-500">Otros movimientos de hoy</p>
                    <p className="text-sm"><span className="font-semibold text-green-700">+{dinero(r.ingresos_hoy)}</span> ingresos</p>
                    <p className="text-sm"><span className="font-semibold text-red-600">−{dinero(r.egresos_hoy)}</span> egresos y gastos</p>
                </div>
            </div>

            <div className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-2 font-semibold text-gray-800">Hoy por forma de pago (todas las cajas)</h3>
                <Metodos metodos={r.por_metodo_hoy} />
            </div>

            <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
                {datos.cajas.map(c => <TarjetaCaja key={c.id} caja={c}
                    onMovimiento={pideMovimientos ? (tipo) => setMovimiento({ caja: c, tipo }) : undefined}
                    onComandas={() => c.turno && setComandasDe({ id: c.turno.id, caja: c.nombre })} />)}
            </div>

            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center justify-between px-4 py-3">
                    <h3 className="font-semibold text-gray-800">Últimos cierres</h3>
                    <Link to="/caja/historial" className="text-sm text-blue-600 hover:underline">Ver historial completo</Link>
                </div>
                <table className="w-full min-w-[720px] text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                        <tr>
                            <th className="px-4 py-2 text-left">Turno</th>
                            <th className="px-4 py-2 text-left">Cerró</th>
                            <th className="px-4 py-2 text-right">Ventas</th>
                            <th className="px-4 py-2 text-right">Esperado</th>
                            <th className="px-4 py-2 text-right">Contado</th>
                            <th className="px-4 py-2 text-right">Diferencia</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {datos.cierres_recientes.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Todavía no hay cierres</td></tr>}
                        {datos.cierres_recientes.map(t => (
                            <tr key={t.id} className="hover:bg-gray-50">
                                <td className="px-4 py-2"><Link to={`/caja/turnos/${t.id}`} className="font-medium text-blue-600 hover:underline">#{t.id} · {t.caja}</Link></td>
                                <td className="px-4 py-2"><div className="text-gray-800">{t.usuario_cierre}</div><div className="text-xs text-gray-500">{fechaHora(t.cerrado_at)}</div></td>
                                <td className="px-4 py-2 text-right">{dinero(t.total_ventas)}</td>
                                <td className="px-4 py-2 text-right text-gray-600">{t.efectivo_esperado !== null ? dinero(t.efectivo_esperado) : '—'}</td>
                                <td className="px-4 py-2 text-right text-gray-600">{t.efectivo_contado !== null ? dinero(t.efectivo_contado) : '—'}</td>
                                <td className="px-4 py-2 text-right"><Diferencia valor={t.diferencia} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
