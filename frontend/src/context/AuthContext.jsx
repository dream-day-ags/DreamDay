import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { leerTokens, guardarTokens, borrarTokens, CLAVE_REFRESH } from '../services/tokenStorage';
import frontendLogger from '../utils/frontendLogger';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  // Al montar: restaurar sesión si hay tokens guardados.
  // Si el access token expiró, el interceptor de api.js lo renueva solo.
  useEffect(() => {
    if (leerTokens().refresh) {
      cargarUsuario();
    } else {
      setLoading(false);
    }

    // Sincronizar pestañas: logout en otra pestaña → salir aquí;
    // login en otra pestaña → entrar aquí también
    const alCambiarStorage = (e) => {
      if (e.key !== CLAVE_REFRESH && e.key !== null) return;
      if (!e.newValue) {
        setAdmin(null);
      } else if (!e.oldValue) {
        cargarUsuario();
      }
    };
    window.addEventListener('storage', alCambiarStorage);
    return () => window.removeEventListener('storage', alCambiarStorage);
  }, []);

  const cargarUsuario = async () => {
    try {
      const res = await api.get('/auth/me');
      setAdmin(res.data.data);
      frontendLogger.info('Sesión restaurada');
    } catch {
      // Si la sesión terminó, api.js ya borró los tokens
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  };

  const guardarSesion = (data) => {
    guardarTokens(data.accessToken, data.refreshToken);
    setAdmin(data.usuario);
  };

  // Login — paso 1. "recordar" = sesión de 30 días en vez de 7
  const iniciarSesion = async (email, password, recordar = false) => {
    const res = await api.post('/auth/login', { email, password, recordar });
    const data = res.data.data;

    // Si requiere MFA: retornar info para que LoginPage muestre el paso 2
    if (data.mfaRequerido) return data;

    guardarSesion(data);
    frontendLogger.info('Login exitoso');
    return data;
  };

  // Login — paso 2 (verificar OTP)
  const verificarMFA = async (usuarioId, codigo, recordar = false) => {
    const res = await api.post('/auth/mfa/verificar', { usuarioId, codigo, recordar });
    const data = res.data.data;
    guardarSesion(data);
    return data;
  };

  // Cerrar sesión
  const cerrarSesion = async () => {
    try {
      if (leerTokens().access) await api.post('/auth/logout');
    } catch {
      // Aunque falle el logout en el servidor, se borra la sesión local
    }
    borrarTokens();
    setAdmin(null);
    frontendLogger.info('Sesión cerrada');
  };

  return (
    <AuthContext.Provider value={{ admin, loading, iniciarSesion, verificarMFA, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
