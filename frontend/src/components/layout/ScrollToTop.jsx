/* ============================================
   DREAM DAY — ScrollToTop
   
   Componente que fuerza scroll al inicio
   cada vez que cambia la ruta (navegación).
   Se coloca dentro del Router en App.jsx.
   ============================================ */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function ScrollToTop() {
  var location = useLocation();

  useEffect(function () {
    // Desactivar restauración automática del navegador
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    // Forzar scroll al inicio
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname]);

  return null;
}

export default ScrollToTop;
