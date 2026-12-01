import DataTable from "react-data-table-component";
import { Link } from "react-router-dom";

import { useCallback, useState } from "react";

import { useAuth } from "../../context/AuthContext";

import LoadingModal from "../../components/Loading/LoadingModal";
import NuevoUsuarioModal from "../../components/modal/NuevoUsuarioModal.tsx";
import EditarUsuarioModal from "../../components/modal/Editarusuariomodal.tsx";
import PermisosExtraModal from "../../components/modal/PermisosExtraModal.tsx";
import { useUsuarios } from "../../hooks/rolesypermisos/useUsuariosHook.ts";
import { fechaHora } from '../../utils/formato';

interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: string;
  caja: string | null;
  estado: boolean;
  ultimo_acceso: string | null;
  pin_actualizado_at?: string | null;
  permisos_extra?: string[];
}

export default function Usuarios() {
  const { user, hasPermission } = useAuth();
  // Permisos extra de una sola persona (solo quien gestiona roles)
  const [permisosDe, setPermisosDe] = useState<number | null>(null);
  const cerrarPermisos = useCallback(() => setPermisosDe(null), []);
  const {
    filteredData,
    loading,
    filterText,
    setFilterText,
    isNewUserModalOpen,
    setIsNewUserModalOpen,
    isCreating,
    handleCreateUsuario,
    isEditModalOpen,
    selectedUsuarioId,
    isUpdating,
    handleEdit,
    handleCloseEditModal,
    handleUpdateUsuario,
    handleResetearPin,
    recargar,
  } = useUsuarios();

  const columns = [
    {
      name: "ID",
      selector: (row: Usuario) => row.id,
      sortable: true,
      width: "80px",
    },
    {
      name: "Nombre",
      selector: (row: Usuario) => row.nombre,
      sortable: true,
    },
    {
      name: "Rol",
      selector: (row: Usuario) => row.rol,
      sortable: true,
      width: "150px",
    },
    {
      name: "Permisos extra",
      width: "140px",
      cell: (row: Usuario) => (row.permisos_extra?.length
        ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700" title={row.permisos_extra.join(", ")}>{row.permisos_extra.length} extra</span>
        : <span className="text-xs text-gray-400">—</span>),
    },
    {
      name: "Caja",
      selector: (row: Usuario) => row.caja ?? "—",
      sortable: true,
      width: "160px",
    },
    {
      name: "Correo",
      selector: (row: Usuario) => row.correo,
    },
    {
      name: "Estado",
      width: "120px",
      sortable: true,
      cell: (row: Usuario) => (
          <span
              className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                  row.estado
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
              }`}
          >
          {row.estado ? "Activo" : "Inactivo"}
        </span>
      ),
    },
    {
      name: "Último acceso",
      width: "170px",
      sortable: true,
      selector: (row: Usuario) => row.ultimo_acceso ?? "",
      cell: (row: Usuario) => (
          <span className="text-sm text-gray-600">
            {row.ultimo_acceso ? fechaHora(row.ultimo_acceso) : "Nunca"}
          </span>
      ),
    },
    {
      name: "PIN",
      width: "150px",
      sortable: true,
      selector: (row: Usuario) => row.pin_actualizado_at ?? "",
      cell: (row: Usuario) => (
          <div className="flex flex-col">
            <span className="text-sm text-gray-600" title="Fecha en que se estableció o cambió el PIN">
              {row.pin_actualizado_at ? fechaHora(row.pin_actualizado_at) : "Sin PIN"}
            </span>
            {/* Cada quien crea su propio PIN (con su contraseña), por eso solo sale en tu fila */}
            {row.id === user?.id ? (
                <Link to="/mi-cuenta" className="text-xs font-medium text-blue-600 hover:underline">
                  {row.pin_actualizado_at ? "Cambiar mi PIN" : "Crear mi PIN"}
                </Link>
            ) : row.pin_actualizado_at && (
                <button type="button" onClick={() => handleResetearPin(row)} className="text-left text-xs font-medium text-red-600 hover:underline">
                  Borrar PIN (lo olvidó)
                </button>
            )}
          </div>
      ),
    },
    {
      name: "Acciones",
      width: "200px",
      cell: (row: Usuario) => (
          <div className="flex justify-center gap-2">
            <button
                onClick={() => handleEdit(row)}
                className="px-3 py-1.5 text-sm text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition"
            >
              Editar
            </button>
            {hasPermission('roles.gestionar') && row.rol !== 'admin' && (
                <button onClick={() => setPermisosDe(row.id)}
                    className="px-3 py-1.5 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition">
                  Permisos
                </button>
            )}
          </div>
      ),
    },
  ];

  return (
      <>
        <LoadingModal isOpen={loading} text="Cargando usuarios..." />

        <NuevoUsuarioModal
            isOpen={isNewUserModalOpen}
            onClose={() => setIsNewUserModalOpen(false)}
            onConfirm={handleCreateUsuario}
            isCreating={isCreating}
        />

        <EditarUsuarioModal
            isOpen={isEditModalOpen}
            onClose={handleCloseEditModal}
            onConfirm={handleUpdateUsuario}
            usuarioId={selectedUsuarioId}
            isUpdating={isUpdating}
        />

        <PermisosExtraModal usuarioId={permisosDe} onClose={cerrarPermisos} onGuardado={recargar} />

        <div className="p-6">
          <div className="mb-6">
            <div className="mb-4 flex items-center gap-3">
              <button
                  onClick={() => setIsNewUserModalOpen(true)}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition"
              >
                + Crear Usuario
              </button>
              <div>
                <h1 className="text-2xl font-semibold text-gray-800">Usuarios</h1>
                <p className="text-sm text-gray-500">
                  {filteredData.length} usuarios en total
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end mb-4">
            <input
                type="text"
                placeholder="Buscar..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="h-[42px] w-[300px] rounded-lg border border-gray-300 px-4 text-sm text-gray-800 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition"
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
            <DataTable
                columns={columns}
                data={filteredData}
                pagination
                striped
                highlightOnHover
                responsive
                noDataComponent={
                  <div className="py-6 text-sm text-gray-500">
                    No hay registros para mostrar
                  </div>
                }
                paginationComponentOptions={{
                  rowsPerPageText: "Filas por página",
                  rangeSeparatorText: "de",
                  selectAllRowsItem: true,
                  selectAllRowsItemText: "Todos",
                }}
            />
          </div>
        </div>
      </>
  );
}