import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { Outlet } from "react-router";
import AppHeader from "./AppHeader";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";
import BloqueoPantalla from "../components/common/BloqueoPantalla";

const LayoutContent: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  return (
    <>
    <div id="contenido-app" className="min-h-screen xl:flex">
      <div>
        <AppSidebar />
        <Backdrop />
      </div>
      <div
        // min-w-0: sin esto la columna crece al ancho de la tabla más ancha y se desplaza toda la
        // página (con el header). Así el scroll horizontal queda dentro de cada tabla.
        className={`flex-1 min-w-0 transition-all duration-300 ease-in-out ${
          isExpanded || isHovered ? "lg:ml-[290px]" : "lg:ml-[90px]"
        } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        {/* Sin margen ni ancho máximo: cada página trae su p-6 y el contenido usa todo el ancho, como en KOLO */}
        <div className="w-full">
          <Outlet />
        </div>
      </div>
    </div>
    <BloqueoPantalla />
    </>
  );
};

const AppLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <LayoutContent />
    </SidebarProvider>
  );
};

export default AppLayout;
