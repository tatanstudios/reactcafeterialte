import { useEffect, useState } from "react";

interface Props {
    isOpen: boolean;
    titulo: string;
    descripcion?: string;
    textoConfirmar?: string;
    colorConfirmar?: string;
    isLoading?: boolean;
    // pidePin: además del motivo, quien lo hace escribe su propio PIN (abrir el cajón)
    pidePin?: boolean;
    onClose: () => void;
    onConfirm: (motivo: string, pin: string) => void;
}

// Pide un motivo obligatorio antes de una acción que queda en auditoría (anular, reabrir...)
export default function MotivoModal({
    isOpen, titulo, descripcion, textoConfirmar = "Confirmar", colorConfirmar = "bg-red-600 hover:bg-red-700",
    isLoading = false, pidePin = false, onClose, onConfirm,
}: Props) {
    const [motivo, setMotivo] = useState("");
    const [pin, setPin] = useState("");

    useEffect(() => {
        if (isOpen) { setMotivo(""); setPin(""); }
    }, [isOpen]);

    if (!isOpen) return null;

    const listo = !!motivo.trim() && (!pidePin || pin.trim().length >= 4);

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[9999] p-4">
            <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl space-y-4">
                <div>
                    <h2 className="text-lg font-semibold">{titulo}</h2>
                    {descripcion && <p className="text-sm text-gray-500 mt-1">{descripcion}</p>}
                </div>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={300} autoFocus
                    placeholder="Motivo (obligatorio)"
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-400 focus:outline-none resize-none" />
                {pidePin && (
                    <input type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.slice(0, 100))}
                        placeholder="Tu PIN (o tu contraseña si no tienes PIN)"
                        className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-400 focus:outline-none" />
                )}
                <div className="flex justify-end gap-2">
                    <button type="button" onClick={onClose} disabled={isLoading}
                        className="px-4 py-2.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition disabled:opacity-50">
                        Cancelar
                    </button>
                    <button type="button" onClick={() => onConfirm(motivo.trim(), pin.trim())} disabled={isLoading || !listo}
                        className={`px-4 py-2.5 text-sm text-white rounded-lg transition disabled:opacity-50 ${colorConfirmar}`}>
                        {isLoading ? "Procesando..." : textoConfirmar}
                    </button>
                </div>
            </div>
        </div>
    );
}
