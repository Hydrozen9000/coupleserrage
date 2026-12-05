// Vérifie les résultats affichés par les pages, en les comparant à des valeurs de référence
// calculées autrement que dans les pages (constantes publiées, formules recalculées ici).
//
// Utilisation :  node tests/verifier.js        (nécessite Playwright et Chromium)
// Variable facultative : CHROMIUM=/chemin/vers/chromium

const path = require("path");
const { chromium } = require("playwright");

const racine = process.env.SITE || ("file://" + path.resolve(__dirname, "..") + "/");
const nombre = (t) => Number(String(t).replace(/\s/g, "").replace(",", ".").match(/-?\d+(\.\d+)?(e-?\d+)?/i)[0]);

const resultats = [];
function verifier(nom, obtenu, attendu, tolerance = 0.01) {
  // tolérance relative (1 % par défaut) ; pour un texte, égalité stricte
  const ok = typeof attendu === "string"
    ? String(obtenu).trim() === attendu
    : Math.abs(obtenu - attendu) <= Math.abs(attendu) * tolerance + 1e-12;
  resultats.push({ nom, obtenu, attendu, ok });
}

(async () => {
  const navigateur = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const ouvrir = async (page) => {
    const p = await navigateur.newPage();
    p.on("pageerror", (e) => resultats.push({ nom: "Erreur JavaScript sur " + page, obtenu: e.message, attendu: "aucune", ok: false }));
    await p.goto(racine + page);
    return p;
  };

  // ---- 1. Calculette de couple : sections résistantes publiées (ISO 898-1, tableau As) ----
  // Couple = K × d × taux × Rp × As ; As tabulée (mm²), indépendante du calcul de la page.
  {
    const p = await ouvrir("index.html");
    const cas = [
      ["M8", 8, "8.8", 36.6, 580], ["M10", 10, "8.8", 58.0, 580], ["M12", 12, "10.9", 84.3, 830],
      ["M16", 16, "8.8", 157, 580], ["M20", 20, "8.8", 245, 600]
    ];
    for (const [nom, d, classe, as, rp] of cas) {
      await p.selectOption("#systeme", "metrique");
      await p.selectOption("#diametre", String(d));
      await p.selectOption("#pas", "0");
      await p.selectOption("#classe", classe);
      await p.selectOption("#frottement", "0.20");
      await p.selectOption("#charge", "0.75");
      const attendu = (0.2 * d * 0.75 * rp * as) / 1000;
      verifier("Couple " + nom + " " + classe + " (N·m)", nombre(await p.innerText("#couple-nm")), attendu, 0.02);
    }
    // Pouce : 1/2"-13 UNC grade 5, As = 0,1419 in² = 91,55 mm², 585 MPa
    await p.selectOption("#systeme", "pouce");
    await p.selectOption("#diametre", "4");
    await p.selectOption("#pas", "0");
    await p.selectOption("#classe", "SAE grade 5");
    await p.selectOption("#frottement", "0.20");
    await p.selectOption("#charge", "0.75");
    const nm = (0.2 * 12.7 * 0.75 * 585 * 91.55) / 1000;
    verifier('Couple 1/2"-13 UNC grade 5 (N·m)', nombre(await p.innerText("#couple-nm")), nm, 0.02);
    verifier('Couple 1/2"-13 UNC grade 5 (lbf·ft)', nombre(await p.innerText("#couple-lbf")), nm * 0.737562, 0.02);
    // Le seuil de la classe 8.8 : 580 MPa jusqu'à M16, 600 MPa au-delà
    await p.selectOption("#systeme", "metrique");
    await p.selectOption("#diametre", "20");
    await p.selectOption("#classe", "8.8");
    verifier("8.8 au-dessus de M16 : contrainte d'épreuve", nombre((await p.innerText("#detail")).match(/épreuve (\d+)/)[1]), 600);
    await p.close();
  }

  // ---- 2. Convertisseur : facteurs de conversion exacts ou publiés ----
  {
    const p = await ouvrir("outils/convertisseur.html");
    const lire = async (nomUnite) => {
      const lignes = (await p.innerText("#tableau")).split("\n").map((l) => l.split("\t"));
      return nombre(lignes.find((l) => l[0] === nomUnite)[1]);
    };
    await p.selectOption("#grandeur", { index: 1 }); // pression, unité de départ : bar
    await p.fill("#valeur", "1");
    verifier("1 bar en Pa", await lire("Pa"), 100000);
    verifier("1 bar en psi", await lire("psi"), 14.5038, 0.001);
    await p.selectOption("#grandeur", { index: 0 }); // couple
    await p.fill("#valeur", "1");
    verifier("1 N·m en daN·m", await lire("daN·m"), 0.1);
    verifier("1 N·m en lbf·ft", await lire("lbf·ft"), 0.737562, 0.001);
    await p.selectOption("#grandeur", { index: 4 }); // puissance
    await p.selectOption("#unite", { index: 2 });    // ch
    verifier("1 ch en W", await lire("W"), 735.49875, 0.001);
    await p.close();
  }

  // ---- 3. Clé ou douille : tailles normalisées (ISO 272 / ISO 4762) ----
  {
    const p = await ouvrir("outils/cle-douille.html");
    for (const [d, hex, chc] of [["6", 10, 5], ["8", 13, 6], ["10", 16, 8], ["12", 18, 10], ["16", 24, 14], ["20", 30, 17]]) {
      await p.selectOption("#diametre", d);
      await p.selectOption("#tete", "0");
      verifier("Clé hexagonale M" + d + " (mm)", nombre(await p.innerText("#cle")), hex);
      await p.selectOption("#tete", "1");
      verifier("Clé six pans creux M" + d + " (mm)", nombre(await p.innerText("#cle")), chc);
    }
    await p.close();
  }

  // ---- 3 bis. Clés en pouces : ASME B18.2.1 (vis) et B18.2.2 (écrous), lues sur AmesWeb et Engineering ToolBox ----
  {
    const p = await ouvrir("outils/cle-douille.html");
    await p.selectOption("#systeme", "pouce");
    const vis = ['7/16"', '1/2"', '9/16"', '5/8"', '3/4"', '13/16"', '15/16"', '1-1/8"', '1-5/16"', '1-1/2"'];
    const ecrou = ['7/16"', '1/2"', '9/16"', '11/16"', '3/4"', '7/8"', '15/16"', '1-1/8"', '1-5/16"', '1-1/2"'];
    for (let i = 0; i < 10; i++) {
      await p.selectOption("#diametre", String(i));
      await p.selectOption("#tete", "0");
      verifier("Clé vis hexagonale, diamètre n° " + i, await p.innerText("#cle"), vis[i]);
      await p.selectOption("#tete", "1");
      verifier("Clé écrou hexagonal, diamètre n° " + i, await p.innerText("#cle"), ecrou[i]);
    }
    // Six pans creux (ASME B18.3, taille J lue sur AmesWeb ; le 9/16" n'existe pas dans la norme)
    const creux = ['3/16"', '1/4"', '5/16"', '3/8"', '3/8"', "–", '1/2"', '5/8"', '3/4"', '3/4"'];
    for (let i = 0; i < 10; i++) {
      await p.selectOption("#diametre", String(i));
      await p.selectOption("#tete", "2");
      verifier("Clé six pans creux, diamètre n° " + i, await p.innerText("#cle"), creux[i]);
    }
    await p.close();
  }

  // ---- 3 ter. Tolérances et ajustements ISO 286 : écarts de référence connus (µm), à confirmer sur la norme ----
  {
    const p = await ouvrir("outils/ajustements.html");
    // [diamètre, lettre alésage, IT alésage, lettre arbre, IT arbre, écarts alésage, écarts arbre]
    const cas = [
      [25, "H", 7, "g", 6, "+21 / 0", "−7 / −20"], [25, "H", 7, "f", 7, "+21 / 0", "−20 / −41"],
      [25, "H", 7, "h", 6, "+21 / 0", "0 / −13"], [25, "H", 7, "k", 6, "+21 / 0", "+15 / +2"],
      [25, "H", 7, "m", 6, "+21 / 0", "+21 / +8"], [25, "H", 7, "n", 6, "+21 / 0", "+28 / +15"],
      [25, "H", 7, "p", 6, "+21 / 0", "+35 / +22"], [25, "H", 9, "d", 9, "+52 / 0", "−65 / −117"],
      [25, "K", 7, "h", 6, "+6 / −15", "0 / −13"], [25, "N", 7, "h", 6, "−7 / −28", "0 / −13"],
      [25, "P", 7, "h", 6, "−14 / −35", "0 / −13"], [25, "F", 7, "h", 6, "+41 / +20", "0 / −13"],
      [25, "G", 7, "h", 6, "+28 / +7", "0 / −13"], [25, "K", 8, "h", 7, "+10 / −23", "0 / −21"],
      [10, "H", 7, "g", 6, "+15 / 0", "−5 / −14"], [10, "H", 7, "f", 7, "+15 / 0", "−13 / −28"],
      [10, "H", 7, "k", 6, "+15 / 0", "+10 / +1"],
      [50, "H", 8, "f", 7, "+39 / 0", "−25 / −50"], [50, "H", 7, "p", 6, "+25 / 0", "+42 / +26"],
      [80, "H", 7, "n", 6, "+30 / 0", "+39 / +20"], [100, "H", 7, "m", 6, "+35 / 0", "+35 / +13"],
      [3, "H", 7, "g", 6, "+10 / 0", "−2 / −8"], [3, "K", 7, "h", 6, "0 / −10", "0 / −6"], [3, "M", 7, "h", 6, "−2 / −12", "0 / −6"]
    ];
    for (const [d, la, ia, lb, ib, ea, eb] of cas) {
      await p.fill("#nominal", String(d));
      await p.selectOption("#lettreA", la); await p.selectOption("#itA", String(ia));
      await p.selectOption("#lettreB", lb); await p.selectOption("#itB", String(ib));
      const lignes = (await p.innerText("#tableau")).split("\n").map((l) => l.split("\t"));
      verifier("Ø" + d + " alésage " + la + ia, lignes[1][1].trim(), ea);
      verifier("Ø" + d + " arbre " + lb + ib, lignes[2][1].trim(), eb);
    }
    await p.close();
  }

  // ---- 4. Perçage avant taraudage : diamètre du filet moins le pas (règle générale) ----
  {
    const p = await ouvrir("outils/percage-taraudage.html");
    const options = await p.$$eval("#filetage option", (o) => o.map((x) => [x.value, x.textContent]));
    for (const [valeur, nom] of options) {
      const m = nom.match(/^M(\d+)(?: fin)? \(pas ([\d,]+)\)/);
      if (!m) continue;
      await p.selectOption("#filetage", valeur);
      const attendu = Number(m[1]) - Number(m[2].replace(",", "."));
      verifier("Foret " + nom + " (mm)", nombre(await p.innerText("#foret")), attendu, 0.025);
    }
    await p.selectOption("#systeme", "pouce");
    const pouces = await p.$$eval("#filetage option", (o) => o.map((x) => [x.value, x.textContent]));
    for (const [valeur, nom] of pouces) {
      // Foret en mm attendu = diamètre − 25,4 / filets par pouce
      const m = nom.match(/^(\d+)(?:\/(\d+))?"-(\d+)/);
      const diam = (Number(m[1]) / Number(m[2] || 1)) * 25.4;
      await p.selectOption("#filetage", valeur);
      const mm = nombre((await p.innerText("#foret2")).replace("soit", ""));
      verifier("Foret " + nom + " (mm)", mm, diam - 25.4 / Number(m[3]), 0.04);
    }
    await p.close();
  }

  // ---- 4 bis. Les pages s'ouvrent en métrique par défaut (pas en pouce) ----
  for (const page of ["index.html", "outils/cle-douille.html", "outils/percage-taraudage.html"]) {
    const p = await ouvrir(page);
    verifier("Système par défaut sur " + page, await p.$eval("#systeme", (s) => s.value), "metrique");
    await p.close();
  }

  // ---- 5. Vitesse de coupe : N = 1000 × Vc / (π × D) ----
  {
    const p = await ouvrir("outils/vitesse-coupe.html");
    await p.selectOption("#matiere", "0");
    await p.selectOption("#outil", "1");
    await p.fill("#diametre", "8");
    const vc = nombre((await p.innerText("#detail")).match(/: (\d+)/)[1]);
    verifier("Tours/min d'un foret de 8 mm dans l'acier doux", nombre(await p.innerText("#tours")), (1000 * vc) / (Math.PI * 8), 0.01);
    await p.fill("#diametre", "20");
    verifier("Tours/min d'un foret de 20 mm dans l'acier doux", nombre(await p.innerText("#tours")), (1000 * vc) / (Math.PI * 20), 0.01);
    await p.close();
  }

  // ---- 6. Transmission ----
  {
    const p = await ouvrir("outils/transmission.html");
    await p.selectOption("#type", { index: 0 });
    await p.fill("#z1", "20"); await p.fill("#z2", "60"); await p.fill("#z3", "0"); await p.fill("#z4", "0");
    await p.fill("#vitesse", "1500"); await p.fill("#couple", "10");
    verifier("Vitesse de sortie 20/60 à 1500 tr/min", nombre(await p.innerText("#sortie")), 500);
    verifier("Couple de sortie 20/60 (rendement 97 %)", nombre(await p.innerText("#csortie")), 10 * 3 * 0.97);
    await p.fill("#z3", "15"); await p.fill("#z4", "45");
    verifier("Vitesse de sortie, deux étages 1:3 puis 1:3", nombre(await p.innerText("#sortie")), 1500 / 9);
    await p.close();
  }

  // ---- 6 bis. Poulies et courroie : longueur L = 2C + π(D+d)/2 + (D−d)²/(4C), angle = 180° − 2·asin((D−d)/2C) ----
  {
    const p = await ouvrir("outils/courroie.html");
    await p.fill("#grande", "200"); await p.fill("#petite", "100"); await p.fill("#vitesse", "1450");
    await p.selectOption("#mode", "entraxe"); await p.fill("#valeur", "500");
    const L = 2 * 500 + (Math.PI * 300) / 2 + 100 ** 2 / (4 * 500);
    verifier("Longueur de courroie, entraxe 500 mm (mm)", nombre(await p.innerText("#longueur")), L, 0.001);
    verifier("Angle d'enroulement, entraxe 500 mm (°)", nombre(await p.innerText("#angle")), 180 - 2 * (Math.asin(100 / 1000) * 180) / Math.PI, 0.001);
    verifier("Vitesse de la grande poulie (tr/min)", nombre(await p.innerText("#sortie")), 725, 0.001);
    verifier("Vitesse de la courroie (m/s)", nombre(await p.innerText("#vcourroie")), (Math.PI * 100 * 1450) / 60000, 0.002);
    // Aller-retour : à partir de la longueur trouvée, on doit retrouver l'entraxe
    await p.selectOption("#mode", "longueur"); await p.fill("#valeur", String(L));
    verifier("Entraxe retrouvé à partir de la longueur (mm)", nombre((await p.innerText("#ligne-entraxe")).replace("Entraxe", "")), 500, 0.001);
    await p.selectOption("#sens", "grande");
    verifier("Poulie motrice = la grande : vitesse de sortie (tr/min)", nombre(await p.innerText("#sortie")), 1450, 0.001);
    await p.fill("#valeur", "200");  // courroie trop courte
    verifier("Courroie trop courte : message d'erreur", (await p.innerText("#alerte")).includes("Impossible") ? "oui" : "non", "oui");
    await p.close();
  }

  // ---- 6 ter. Roulement : L10 = a1 × (C/P)^p (millions de tours), heures = L10 × 10^6 / (60 n) ----
  {
    const p = await ouvrir("outils/roulement.html");
    await p.selectOption("#mode", "duree"); await p.selectOption("#type", { index: 0 }); await p.selectOption("#fiabilite", { index: 0 });
    await p.fill("#C", "30.7"); await p.fill("#P", "5"); await p.fill("#n", "1500");
    const l10 = Math.pow(30.7 / 5, 3);
    verifier("Roulement à billes : L10 (millions de tours)", nombre((await p.innerText("#secondaire"))), l10, 0.001);
    verifier("Roulement à billes : durée (h)", nombre(await p.innerText("#principal")), (l10 * 1e6) / (60 * 1500), 0.001);
    await p.selectOption("#type", { index: 1 }); await p.fill("#C", "50"); await p.fill("#P", "10"); await p.fill("#n", "1000");
    verifier("Roulement à rouleaux : L10 (millions de tours)", nombre((await p.innerText("#secondaire"))), Math.pow(5, 10 / 3), 0.002);
    await p.selectOption("#type", { index: 0 }); await p.selectOption("#fiabilite", { index: 1 }); await p.fill("#C", "30.7"); await p.fill("#P", "5"); await p.fill("#n", "1500");
    verifier("Fiabilité 95 % : L10 corrigé (millions de tours)", nombre((await p.innerText("#secondaire"))), 0.64 * l10, 0.001);
    // Sens inverse : capacité nécessaire pour 20 000 h à 1500 tr/min sous 5 kN, billes, 90 %
    await p.selectOption("#fiabilite", { index: 0 }); await p.selectOption("#mode", "capacite"); await p.fill("#heures", "20000");
    verifier("Capacité nécessaire pour 20 000 h (kN)", nombre((await p.innerText("#principal")).replace("C ≥", "")), 5 * Math.cbrt((60 * 1500 * 20000) / 1e6), 0.002);
    await p.close();
  }

  // ---- 6 quater. Masse d'une pièce : masse = section × longueur × masse volumique (valeurs recalculées en mètres) ----
  {
    const p = await ouvrir("outils/masse.html");
    const noms = await p.$$eval("#matiere option", (o) => o.map((x) => x.textContent));
    const formesNoms = await p.$$eval("#forme option", (o) => o.map((x) => x.textContent));
    const regler = async (matiere, forme, a, b, L, q) => {
      await p.selectOption("#matiere", { label: matiere }); await p.selectOption("#forme", { label: forme });
      await p.fill("#a", String(a)); if (b !== null) await p.fill("#b", String(b));
      await p.fill("#longueur", String(L)); await p.fill("#quantite", String(q));
    };
    const masse = async () => nombre(await p.innerText("#masse"));
    await regler("Acier", "Barre ronde", 20, null, 1000, 1);
    verifier("Barre ronde Ø20 acier, 1 m (kg)", await masse(), Math.PI * 0.01 ** 2 * 1 * 7850, 0.001);
    await regler("Aluminium", "Plat ou tôle", 50, 10, 2000, 1);
    verifier("Plat 50×10 aluminium, 2 m (kg)", await masse(), 0.05 * 0.01 * 2 * 2700, 0.001);
    await regler("Acier", "Tube rond", 60, 3, 1000, 1);
    verifier("Tube Ø60 e3 acier, 1 m (kg)", await masse(), (Math.PI / 4) * (0.06 ** 2 - 0.054 ** 2) * 7850, 0.001);
    await regler("Acier", "Barre hexagonale", 24, null, 1000, 1);
    verifier("Barre hexagonale s24 acier, 1 m (kg)", await masse(), (Math.sqrt(3) / 2) * 0.024 ** 2 * 7850, 0.001);
    await regler("Acier inoxydable", "Barre carrée", 30, null, 500, 3);
    verifier("3 barres carrées 30 inox, 0,5 m (kg)", await masse(), 3 * 0.03 ** 2 * 0.5 * 7900, 0.001);
    await regler("Cuivre", "Tube carré", 40, 2, 1000, 1);
    verifier("Tube carré 40 e2 cuivre, 1 m (kg)", await masse(), (0.04 ** 2 - 0.036 ** 2) * 8960, 0.001);
    await regler("Acier", "Tube rond", 20, 10, 1000, 1);
    verifier("Tube trop épais : message d'erreur", (await p.innerText("#detail")).includes("moitié") ? "oui" : "non", "oui");
    await p.close();
  }

  // ---- 7. Vérin : F = p × S ----
  {
    const p = await ouvrir("outils/verin.html");
    await p.selectOption("#type", "hyd");
    await p.fill("#alesage", "50"); await p.fill("#tige", "28"); await p.fill("#pression", "150"); await p.fill("#course", "200");
    const s = (Math.PI / 4) * 50 * 50, st = s - (Math.PI / 4) * 28 * 28;
    verifier("Poussée Ø50 à 150 bar (daN, rendement 90 %)", nombre(await p.innerText("#poussee")), (0.1 * 150 * s * 0.9) / 10, 0.002);
    verifier("Traction Ø50/28 à 150 bar (daN)", nombre(await p.innerText("#traction")), (0.1 * 150 * st * 0.9) / 10, 0.002);
    await p.close();
  }

  // ---- 8. Formules : relations de physique recalculées ----
  {
    const p = await ouvrir("outils/formules.html");
    const r = async (i) => nombre((await p.innerText("#r" + i)).split("=")[1]);
    verifier("P = p × Q : 150 bar × 40 L/min (kW)", await r(0), (150 * 40) / 600);
    verifier("F = p × S : 150 bar × 19,6 cm² (daN)", await r(2), (150e5 * 19.6e-4) / 10);
    verifier("Pompe : 20 cm³/tr × 1500 tr/min × 95 % (L/min)", await r(3), (20 * 1500 * 0.95) / 1000);
    verifier("Ohm : U = 10 Ω × 2 A (V)", await r(4), 20);
    verifier("Continu : 12 V × 5 A (W)", await r(5), 60);
    verifier("Monophasé : 230 V × 10 A × 0,85 (W)", await r(6), 230 * 10 * 0.85);
    verifier("Triphasé : √3 × 400 V × 10 A × 0,85 (W)", await r(7), Math.sqrt(3) * 400 * 10 * 0.85);
    verifier("Mécanique : 100 N·m à 1500 tr/min (kW)", await r(8), (100 * 1500) / 9549);
    verifier("P = F × v : 2000 N × 1,5 m/s (kW)", await r(9), 3);
    await p.close();
  }

  await navigateur.close();

  const echecs = resultats.filter((x) => !x.ok);
  resultats.forEach((x) => console.log((x.ok ? "OK   " : "ÉCHEC") + "  " + x.nom + "  obtenu " + x.obtenu + "  attendu " + x.attendu));
  console.log("\n" + (resultats.length - echecs.length) + " / " + resultats.length + " vérifications réussies");
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
