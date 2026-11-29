// Comportamiento común de las páginas públicas: el enlace de acceso pasa a "Mi panel" si ya hay sesión.

import { obtenerSesionActual } from "../api/api.js";
import { rutaInicio } from "../auth/sesion.js";

async function ajustarAcceso() {
    const enlace = document.getElementById("enlace-acceso");
    if (!enlace) return;
    try {
        const usuario = await obtenerSesionActual();
        if (usuario && usuario.rol) {
            const texto = enlace.querySelector(".pestana__nombre");
            if (texto) texto.textContent = "Mi panel";
            enlace.href = rutaInicio(usuario.rol);
        }
    } catch {
        // Sin sesión: el enlace sigue llevando a login.html.
    }
}

ajustarAcceso();