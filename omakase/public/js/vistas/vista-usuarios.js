// Vista Usuarios y roles (Gestor): listado, alta, cambio de rol/estado y restablecer contraseña.

import { listarUsuarios, crearUsuario, actualizarUsuario, restablecerPassword } from "../api/api.js";
import { mostrarExito, mostrarError } from "../componentes/notificaciones.js";
import { abrirModal, cerrarModal } from "../componentes/modal.js";
import { insigniaEstado } from "../componentes/insignia.js";
import { crear, limpiar, campo, mientrasEspera } from "../util/dom.js";
import { botonIcono } from "../util/iconos.js";

const ROLES = ["ADMINISTRADOR", "GESTOR", "MESERO", "COCINERO", "CAJERO"];
const NOMBRE_ROL = {
    ADMINISTRADOR: "Administrador",
    GESTOR: "Gestor",
    MESERO: "Mesero",
    COCINERO: "Cocinero",
    CAJERO: "Cajero"
};
const TEXTO_BASE = "Administra los roles y el estado de acceso del personal.";

function insigniaRol(rol) {
    return crear("span", { class: `insignia insignia--${String(rol).toLowerCase()}` }, NOMBRE_ROL[rol] ?? rol);
}

export function montar(contenedor, usuarioActual = null) {
    let activa = true;

    const cuerpo = crear("tbody");
    const resumen = crear("p", { class: "texto-secundario" }, TEXTO_BASE);

    // ------------------------------------------------------------ formulario de alta
    const nombre = crear("input", { type: "text", id: "usr-nombre", required: true, minlength: "3", maxlength: "100", autocomplete: "off", placeholder: "Ana Pérez López" });
    const correo = crear("input", { type: "email", id: "usr-correo", required: true, maxlength: "120", autocomplete: "off", placeholder: "ana@omakase.local" });
    const usuario = crear("input", { type: "text", id: "usr-usuario", required: true, minlength: "3", maxlength: "30", pattern: "[A-Za-z0-9_.\\-]{3,30}", autocomplete: "off", placeholder: "ana_mesero", title: "3 a 30 caracteres: letras, números, punto, guion o guion bajo" });
    const password = crear("input", { type: "password", id: "usr-password", required: true, minlength: "8", maxlength: "128", autocomplete: "new-password", placeholder: "Mínimo 8 caracteres" });
    const rol = crear("select", { id: "usr-rol" },
        ROLES.map((r) => crear("option", { value: r }, NOMBRE_ROL[r])));
    rol.value = "MESERO";
    const botonCrear = crear("button", { type: "submit", class: "boton boton--primario" }, "Crear usuario");

    const formulario = crear("form", { class: "formulario formulario--compacto", onsubmit: guardarUsuario },
        crear("h3", { class: "tarjeta__subtitulo" }, "Registrar usuario"),
        crear("div", { class: "formulario__campos" },
            campo("Nombre completo", nombre),
            campo("Correo", correo),
            campo("Usuario", usuario),
            campo("Contraseña", password),
            campo("Rol", rol),
            crear("div", { class: "formulario__accion" }, botonCrear)),
        crear("p", { class: "texto-secundario" }, "La cuenta se crea activa. Las cuentas registradas desde la página pública aparecen inactivas hasta que las apruebes."));

    contenedor.appendChild(crear("section", { class: "vista" },
        crear("div", { class: "vista__encabezado" }, crear("h2", { class: "vista__titulo" }, "Usuarios y roles")),
        crear("section", { class: "tarjeta" },
            crear("div", { class: "pila" }, resumen),
            tabla(["Usuario", "Nombre", "Correo", "Rol", "Estado", "Acciones"], cuerpo),
            crear("hr", { class: "separador" }),
            formulario)));

    cargar();

    return () => { activa = false; };

    // ------------------------------------------------------------ carga de datos

    function mensajeFila(texto, clase = "texto-secundario") {
        limpiar(cuerpo).appendChild(crear("tr", {}, crear("td", { colspan: 6, class: clase }, texto)));
    }

    async function cargar() {
        if (!cuerpo.firstChild) {
            mensajeFila("Cargando usuarios…", "cargando");
        }
        try {
            const usuarios = await listarUsuarios();
            if (!activa) return;
            limpiar(cuerpo);
            if (usuarios.length === 0) {
                mensajeFila("No hay usuarios registrados.");
                return;
            }
            // Las cuentas inactivas (por aprobar) van primero.
            usuarios.sort((a, b) => Number(a.activo) - Number(b.activo) || a.id - b.id);

            const inactivas = usuarios.filter((u) => !u.activo).length;
            resumen.textContent = inactivas > 0
                ? `Hay ${inactivas} cuenta(s) inactiva(s). Edítalas para activarlas y asignarles su rol.`
                : TEXTO_BASE;

            for (const usr of usuarios) {
                cuerpo.appendChild(crear("tr", {},
                    crear("td", {}, usr.usuario),
                    crear("td", {}, usr.nombre),
                    crear("td", {}, usr.correo),
                    crear("td", {}, insigniaRol(usr.rol)),
                    crear("td", {}, insigniaEstado(usr.activo ? "ACTIVO" : "INACTIVO")),
                    crear("td", { class: "acciones" },
                        crear("div", { class: "fila fila--iconos" },
                            botonIcono("editar", `Editar rol y estado de ${usr.usuario}`, () => editarUsuario(usr)),
                            botonIcono("llave", `Restablecer contraseña de ${usr.usuario}`, () => cambiarPassword(usr))))));
            }
        } catch (error) {
            if (!activa) return;
            mensajeFila("No se pudieron cargar los usuarios.");
            mostrarError(error);
        }
    }

    // ------------------------------------------------------------ acciones

    function guardarUsuario(evento) {
        evento.preventDefault();
        mientrasEspera(botonCrear, async () => {
            try {
                const creado = await crearUsuario({
                    nombre: nombre.value.trim(),
                    correo: correo.value.trim(),
                    usuario: usuario.value.trim(),
                    password: password.value,
                    rol: rol.value
                });
                formulario.reset();
                rol.value = "MESERO";
                mostrarExito(`Usuario "${creado.usuario}" creado`);
                await cargar();
            } catch (error) {
                mostrarError(error);
            }
        });
    }

    function editarUsuario(usr) {
        const esPropio = usuarioActual && Number(usuarioActual.id) === Number(usr.id);
        const rolSelect = crear("select", { id: "editar-usr-rol", disabled: esPropio },
            ROLES.map((r) => crear("option", { value: r }, NOMBRE_ROL[r])));
        rolSelect.value = usr.rol;
        const activo = crear("input", { type: "checkbox", id: "editar-usr-activo", checked: Boolean(usr.activo), disabled: esPropio });

        abrirModal({
            titulo: `Usuario: ${usr.usuario}`,
            contenido: crear("form", { class: "formulario", onsubmit: (e) => e.preventDefault() },
                crear("p", { class: "texto-secundario" }, `${usr.nombre} (${usr.correo})`),
                campo("Rol asignado", rolSelect),
                crear("label", { class: "casilla", for: "editar-usr-activo" }, activo, "Cuenta activa"),
                esPropio ? crear("p", { class: "texto-secundario" }, "No puedes cambiar tu propio rol ni desactivar tu propia cuenta.") : null),
            acciones: [
                { texto: "Volver", tipo: "secundario" },
                esPropio ? null : {
                    texto: "Guardar cambios",
                    tipo: "primario",
                    alHacerClic: async () => {
                        try {
                            await actualizarUsuario(usr.id, { rol: rolSelect.value, activo: activo.checked });
                            cerrarModal();
                            mostrarExito(`Usuario "${usr.usuario}" actualizado`);
                            await cargar();
                        } catch (error) {
                            mostrarError(error);
                        }
                    }
                }
            ].filter(Boolean)
        });
    }

    function cambiarPassword(usr) {
        const nueva = crear("input", { type: "password", id: "nueva-password", required: true, minlength: "8", maxlength: "128", autocomplete: "new-password", placeholder: "Mínimo 8 caracteres" });

        abrirModal({
            titulo: `Restablecer contraseña: ${usr.usuario}`,
            contenido: crear("form", { class: "formulario", onsubmit: (e) => e.preventDefault() },
                crear("p", { class: "texto-secundario" }, `${usr.nombre} (${usr.correo})`),
                campo("Nueva contraseña", nueva)),
            acciones: [
                { texto: "Volver", tipo: "secundario" },
                {
                    texto: "Restablecer",
                    tipo: "primario",
                    alHacerClic: async () => {
                        if (nueva.value.length < 8) {
                            mostrarError(new Error("La contraseña debe tener al menos 8 caracteres."));
                            return;
                        }
                        try {
                            await restablecerPassword(usr.id, { password: nueva.value });
                            cerrarModal();
                            mostrarExito(`Contraseña de "${usr.usuario}" restablecida`);
                        } catch (error) {
                            mostrarError(error);
                        }
                    }
                }
            ]
        });
    }
}

function tabla(encabezados, cuerpo) {
    return crear("div", { class: "tabla-contenedor" },
        crear("table", { class: "tabla" },
            crear("thead", {}, crear("tr", {},
                encabezados.map((texto) => crear("th", { scope: "col" }, texto)))),
            cuerpo));
}