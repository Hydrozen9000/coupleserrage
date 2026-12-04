// Petits outils partagés par toutes les pages
const $ = (id) => document.getElementById(id);

// Nombre à la française : virgule décimale, espace entre les milliers
function fmt(nombre, decimales) {
  if (!isFinite(nombre)) return "–";
  return nombre
    .toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    .replace(/ | /g, " ");
}

// Lit un champ numérique ; accepte la virgule
function lire(id) {
  return Number(String($(id).value).replace(",", "."));
}
