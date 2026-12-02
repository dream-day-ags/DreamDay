import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  FileText,
  Calendar,
  ClipboardList,
  ImageIcon,
  Package,
  FolderTree,
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  ChevronRight
} from 'lucide-react';
import AvisoAdminModal from '../legal/AvisoAdminModal';
import marca from '../../config/marca';
import './AdminLayout.css';

export default function AdminLayout() {
  const { admin, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    cerrarSesion();
    navigate('/admin/login');
  };

  const closeSidebar = () => setSidebarOpen(false);

  const rol = admin?.rol || 'user';

  // ── Navegación dinámica según rol (RBAC — 4 roles) ────────
  const todosLosItems = [
    { to: '/admin/dashboard',      icon: <LayoutDashboard size={20} />, label: 'Dashboard',       roles: ['superadmin', 'admin', 'editor', 'user'] },
    { to: '/admin/cotizaciones',   icon: <FileText size={20} />,        label: 'Cotizaciones',    roles: ['superadmin', 'admin', 'editor'] },
    { to: '/admin/orden-del-dia',  icon: <ClipboardList size={20} />,   label: 'Orden del día',   roles: ['superadmin', 'admin', 'editor'] },
    { to: '/admin/disponibilidad', icon: <Calendar size={20} />,        label: 'Disponibilidad',  roles: ['superadmin', 'admin'] },
    { to: '/admin/categorias',     icon: <FolderTree size={20} />,      label: 'Categorías',      roles: ['superadmin', 'admin'] },
    { to: '/admin/servicios',      icon: <Package size={20} />,         label: 'Servicios',       roles: ['superadmin', 'admin'] },
    { to: '/admin/imagenes',       icon: <ImageIcon size={20} />,       label: 'Imágenes',        roles: ['superadmin', 'admin'] },
    { to: '/admin/settings',       icon: <Settings size={20} />,        label: 'Configuración',   roles: ['superadmin', 'admin', 'editor', 'user'] },
    { to: '/admin/usuarios',       icon: <Users size={20} />,           label: 'Usuarios',        roles: ['superadmin'] },
  ];

  const navItems = todosLosItems.filter(item => item.roles.includes(rol));

  const rolLabel = {
    superadmin: 'Super Admin',
    admin: 'Administrador',
    editor: 'Editor',
    user: 'Usuario'
  };

  return (
    <div className="admin-container">
      {sidebarOpen && <div className="admin-overlay" onClick={closeSidebar}></div>}

      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <img src="/logo.png" alt="" className="admin-logo" />
          <span className="admin-brand">{marca.nombre}</span>
          <span className="admin-brand-sub">Panel Admin</span>
          <button className="admin-sidebar-close" onClick={closeSidebar}>
            <X size={20} />
          </button>
        </div>

        <nav className="admin-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              {item.icon}
              <span>{item.label}</span>
              <ChevronRight size={16} className="admin-nav-arrow" />
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-info">
            <div className="admin-user-avatar">
              {admin?.nombre?.[0] || 'A'}
            </div>
            <div className="admin-user-details">
              <span className="admin-user-name">{admin?.nombre || 'Admin'}</span>
              <span className="admin-user-role">{rolLabel[rol] || rol}</span>
            </div>
          </div>
          <button className="admin-logout-btn" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-btn" onClick={() => setSidebarOpen(true)}>
            <Menu size={24} />
          </button>
          <img src="/logo.png" alt="" className="admin-topbar-logo" />
          <span className="admin-topbar-brand">{marca.nombre}</span>
          <div className="admin-topbar-spacer"></div>
        </header>

        <main className="admin-content">
          <Outlet />
          <AvisoAdminModal />
        </main>
      </div>
    </div>
  );
}
