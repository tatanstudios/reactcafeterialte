// Después de registrar una compra o un gasto: número, total y de dónde salió el dinero, como
// al cobrar una venta. Solo se cierra con «Cerrar» (ni el clic fuera ni Escape la cierran).
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import { imprimirCompraServidor, imprimirGastoServidor } from '../../services/impresion';
import { dinero, mensajeError } from '../../utils/formato';

export interface DocumentoRegistrado {
    tipo: 'compra' | 'gasto';
    id: number;
    numero: string;
    total: number;
    filas: [string, string][];
}

interface Props {
    documento: DocumentoRegistrado | null;
    cajaId: number | null;
    onCerrar: () => void;
}

export default function DocumentoRegistradoModal({ documento, cajaId, onCerrar }: Props) {
    const [imprimiendo, setImprimiendo] = useState(false);
    const [impresa, setImpresa] = useState(false);

    const imprimir = async (doc: DocumentoRegistrado, copia: boolean) => {
        setImprimiendo(true);
        try {
            const pedir = doc.tipo === 'compra' ? imprimirCompraServidor : imprimirGastoServidor;
            const r = await pedir(doc.id, cajaId, copia);
            if (r.impreso) {
                setImpresa(true);
                toast.success(r.message);
            } else toast.error(r.message || 'No se imprimió');
        } catch (e) {
            toast.error(mensajeError(e, 'No se pudo imprimir'));
        } finally {
            setImprimiendo(false);
        }
    };

    // Al registrarse se imprime el ticket solo, como al cobrar una venta; el botón saca copias
    const clave = documento ? `${documento.tipo}-${documento.id}` : null;
    useEffect(() => {
        if (!documento) return;
        let vigente = true;
        const pedir = documento.tipo === 'compra' ? imprimirCompraServidor : imprimirGastoServidor;
        pedir(documento.id, cajaId, false)
            .then((r) => {
                if (!vigente) return;
                if (r.impreso) {
                    setImpresa(true);
                    toast.success(r.message);
                } else toast.error(r.message || 'No se imprimió');
            })
            .catch((e) => { if (vigente) toast.error(mensajeError(e, 'No se pudo imprimir')); });
        return () => { vigente = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);

    if (!documento) return null;

    const cerrar = () => {
        setImpresa(false);
        onCerrar();
    };

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999] p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-xl p-8 flex flex-col gap-3 text-center">
                <p className="text-sm font-semibold uppercase text-green-600">{documento.tipo === 'compra' ? 'Compra registrada' : 'Gasto registrado'}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{documento.numero}</p>
                <p className="text-gray-500">Total</p>
                <p className="text-6xl font-bold text-gray-900 dark:text-white">{dinero(documento.total)}</p>
                <div className="mt-2 border-t border-gray-200 dark:border-gray-700 pt-3 space-y-1 text-left text-sm text-gray-700 dark:text-gray-300">
                    {documento.filas.map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-3"><span>{k}</span><span className="font-semibold text-right">{v}</span></div>
                    ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => imprimir(documento, impresa)} disabled={imprimiendo}
                        className="rounded-xl border border-gray-300 dark:border-gray-600 px-4 py-3 font-semibold text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60">
                        {imprimiendo ? 'Imprimiendo…' : impresa ? 'Imprimir otra vez' : 'Imprimir ticket'}
                    </button>
                    <button type="button" onClick={cerrar} autoFocus
                        className="rounded-xl bg-brand-500 px-4 py-3 font-semibold text-white hover:bg-brand-600">
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
