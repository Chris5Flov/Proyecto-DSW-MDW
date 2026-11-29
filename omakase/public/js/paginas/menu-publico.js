// Carta pública de OMAKASE: platos agrupados por categoría, con precio final (IVA incluido).

import { listarMenuPublico } from "../api/api.js";
import { crear, limpiar } from "../util/dom.js";
import { formatoDinero } from "../util/formato.js";

const ORDEN_CATEGORIAS = ["Del mar", "Platos fuertes", "Antojitos", "Postres", "Bebidas"];

const carta = document.getElementById("carta");
const indice = document.getElementById("indice-categorias");

iniciar();

async function iniciar() {
    limpiar(carta).appendChild(crear("p", { class: "cargando" }, "Cargando la carta…"));
    try {
        pintar(await listarMenuPublico());
    } catch {
        limpiar(carta).appendChild(crear("p", { class: "texto-secundario" }, "No se pudo cargar la carta. Intenta de nuevo en unos minutos."));
    }
}

function pintar(platos) {
    limpiar(carta);
    limpiar(indice);
    if (platos.length === 0) {
        carta.appendChild(crear("p", { class: "texto-secundario" }, "La carta se está actualizando. Vuelve pronto."));
        return;
    }

    const grupos = new Map();
    for (const plato of platos) {
        const categoria = plato.categoria || "Otros";
        if (!grupos.has(categoria)) grupos.set(categoria, []);
        grupos.get(categoria).push(plato);
    }
    const rango = (categoria) => {
        const i = ORDEN_CATEGORIAS.indexOf(categoria);
        if (i !== -1) return i;
        return categoria === "Otros" ? 1000 : 100;
    };
    const categorias = [...grupos.keys()].sort((a, b) => rango(a) - rango(b) || a.localeCompare(b, "es"));

    for (const categoria of categorias) {
        const id = idCategoria(categoria);
        indice.appendChild(crear("li", {}, crear("a", { class: "chip", href: `#${id}` }, categoria)));
        carta.appendChild(crear("section", { class: "carta__categoria", id, "aria-labelledby": `${id}-titulo` },
            crear("h3", { class: "carta__titulo", id: `${id}-titulo` }, categoria),
            crear("ul", { class: "carta__lista" }, grupos.get(categoria).map(fichaPlato))));
    }
}

function fichaPlato(plato) {
    return crear("li", { class: "plato-carta" },
        fotoPlato(plato),
        crear("div", { class: "plato-carta__cuerpo" },
            crear("span", { class: "plato-carta__nombre" }, plato.nombre),
            crear("span", { class: "plato-carta__precio" }, formatoDinero(plato.precio))));
}

function fotoPlato(plato) {
    const sinFoto = () => crear("div", { class: "plato-carta__sin-foto" }, "Sin foto");
    if (!plato.imagen) return sinFoto();
    const img = crear("img", { class: "plato-carta__foto", src: plato.imagen, alt: plato.nombre, loading: "lazy", width: "400", height: "300" });
    img.addEventListener("error", () => img.replaceWith(sinFoto()));
    return img;
}

function idCategoria(texto) {
    const base = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return `cat-${base || "otros"}`;
}