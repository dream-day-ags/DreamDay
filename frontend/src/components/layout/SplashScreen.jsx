import { useState, useEffect } from 'react';
import marca from '../../config/marca';
import './SplashScreen.css';

// Pantalla de bienvenida (Splash) que aparece al abrir la PWA.
function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [fade, setFade] = useState(false);

  useEffect(function () {
    const t1 = setTimeout(function () { setFade(true); }, 1500);
    const t2 = setTimeout(function () { setVisible(false); }, 2000);
    return function () { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  if (!visible) return null;
  return (
    <div className={'splash' + (fade ? ' splash--fade' : '')} role="status" aria-label="Cargando">
      <img src={marca.logo} alt="" className="splash-logo" />
      <h1 className="splash-brand">{marca.nombre}</h1>
      <p className="splash-tagline">{marca.eslogan}</p>
      <div className="splash-spinner" />
    </div>
  );
}

export default SplashScreen;
