// Punto di ingresso del gioco.

import { validateData } from './sim/validateData.js';
import { startApp } from './ui/app.js';

// Controllo di coerenza dei dati: in caso di problemi li segnala in console (utile durante lo sviluppo)
validateData().forEach((e) => console.error('[dati]', e));

startApp(document.getElementById('app'));
