// Script per preparar les imatges del ninotet.
// S'executa UNA vegada a l'ordinador (no forma part de l'app):
//     node scripts/retallar-ninot.js
//
// Què fa:
// 1. Obre els spritesheets del pack (quadrícules de dibuixos de 32x32).
// 2. Retalla el dibuix que volem (una fila i una columna concretes).
// 3. L'amplia x16 sense suavitzar (cada píxel es converteix en un quadrat de 16x16),
//    perquè el pixel art es vegi nítid al mòbil.
// 4. El guarda a assets/ninotet/ amb un nom clar.
// 5. Escriu assets/ninotet/imatges.js amb tots els require() de les imatges,
//    perquè l'app les pugui fer servir sense haver-los d'escriure a mà.

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs'); // ja ve instal·lat amb Expo

const MIDA_DIBUIX = 32; // cada dibuix del pack fa 32x32 píxels
const AMPLIACIO = 16; // 32 x 16 = 512 píxels finals (prou grans per a pantalles nítides)
const COLUMNA = 0; // primer fotograma de l'animació "Idle" (quiet)

const CARPETA_PACK = path.join(
  __dirname,
  '..',
  'assets',
  'ninots',
  '32x32 Customizable Character Pack',
  '32x32 Customizable Character Pack',
  'Idle'
);
const CARPETA_SORTIDA = path.join(__dirname, '..', 'assets', 'ninotet');

// Quines capes volem. "files" són les variants (color/estil), comptant des de 0.
// - files: 'totes'  -> totes les files del spritesheet: cabell-0.png, cabell-1.png...
// - files: [0]      -> una sola fila: es crea un sol fitxer, ulls.png
// El número del fitxer és el número de variant que guardarà l'app.
const CAPES = [
  // 5 tons de pell
  { nom: 'cos', fitxer: 'Character/Character_Idle_Front-Sheet.png', files: 'totes' },
  { nom: 'ulls', fitxer: 'Eyes/Eyes_Idle_Front-Sheet.png', files: [0] },
  // 25 = 5 pentinats x 5 colors (castany, pèl-roig, ros, negre, gris).
  // Fila = pentinat * 5 + color. Ex: pentinat 1 (monyos), color 2 (ros) -> fila 7
  { nom: 'cabell', fitxer: 'Hair/Hair_Idle_Front-Sheet.png', files: 'totes' },
  // 29: samarretes llises, camises amb corbata, ratlles, coll amb llaç, jaquetes, tirants
  { nom: 'samarreta', fitxer: 'Clothing/Clothing_Tops_Idle_Front-Sheet.png', files: 'totes' },
  // 14: dos models de pantalons en diferents colors
  { nom: 'pantalons', fitxer: 'Clothing/Clothing_Bottoms_Idle_Front-Sheet.png', files: 'totes' },
  // 10: dos models de sabates x 5 colors
  { nom: 'sabates', fitxer: 'Clothing/Clothing_Shoes_Idle_Front-Sheet.png', files: 'totes' },
];

// Crea tots els fitxers d'una capa i retorna la llista de noms creats
function processarCapa(capa) {
  const sheet = PNG.sync.read(fs.readFileSync(path.join(CARPETA_PACK, capa.fitxer)));

  // Si és 'totes', fem una llista [0, 1, 2, ...] amb tantes files com té el spritesheet
  let files = capa.files;
  if (files === 'totes') {
    const quantitatDeFiles = sheet.height / MIDA_DIBUIX;
    files = Array.from({ length: quantitatDeFiles }, (_, numero) => numero);
  }

  const nomsCreats = [];
  files.forEach((fila) => {
    // Amb una sola variant: "ulls.png". Amb diverses: "cos-0.png", "cos-1.png"...
    const nomFitxer = files.length === 1 ? `${capa.nom}.png` : `${capa.nom}-${fila}.png`;
    retallarIAmpliar(sheet, fila, nomFitxer);
    nomsCreats.push(nomFitxer);
  });
  console.log(`✔ ${capa.nom}: ${nomsCreats.length} imatges`);
  return nomsCreats;
}

// Escriu assets/ninotet/imatges.js amb una llista de require() per cada capa.
// require() necessita el nom del fitxer escrit tal qual (no accepta variables),
// per això és més còmode que l'escrigui aquest script que no pas fer-ho a mà.
function escriureFitxerImatges(nomsPerCapa) {
  let text = '';
  text += '// ⚠️ FITXER GENERAT AUTOMÀTICAMENT per scripts/retallar-ninot.js\n';
  text += "// No l'editis a mà: els canvis es perdrien en tornar a executar l'script.\n";
  text += '//\n';
  text += '// Cada capa és una llista d\'imatges. La posició a la llista és el número de variant.\n\n';
  text += 'export const IMATGES_NINOTET = {\n';
  for (const [nomCapa, noms] of Object.entries(nomsPerCapa)) {
    text += `  ${nomCapa}: [\n`;
    for (const nom of noms) {
      text += `    require('./${nom}'),\n`;
    }
    text += '  ],\n';
  }
  text += '};\n';

  fs.writeFileSync(path.join(CARPETA_SORTIDA, 'imatges.js'), text);
  console.log('✔ imatges.js');
}

// Retalla el dibuix de la fila indicada, l'amplia i el guarda
function retallarIAmpliar(sheet, fila, nomFitxer) {
  const midaFinal = MIDA_DIBUIX * AMPLIACIO;
  const imatgeNova = new PNG({ width: midaFinal, height: midaFinal });

  // On comença el dibuix dins del spritesheet
  const iniciX = COLUMNA * MIDA_DIBUIX;
  const iniciY = fila * MIDA_DIBUIX;

  // Recorrem cada píxel de la imatge nova i copiem el píxel original corresponent.
  // Math.floor(x / AMPLIACIO) fa que 16 píxels seguits agafin el mateix píxel original.
  for (let y = 0; y < midaFinal; y++) {
    for (let x = 0; x < midaFinal; x++) {
      const xOriginal = iniciX + Math.floor(x / AMPLIACIO);
      const yOriginal = iniciY + Math.floor(y / AMPLIACIO);
      // Cada píxel ocupa 4 posicions a "data": vermell, verd, blau i transparència
      const posOriginal = (yOriginal * sheet.width + xOriginal) * 4;
      const posNova = (y * midaFinal + x) * 4;
      for (let canal = 0; canal < 4; canal++) {
        imatgeNova.data[posNova + canal] = sheet.data[posOriginal + canal];
      }
    }
  }

  const rutaSortida = path.join(CARPETA_SORTIDA, nomFitxer);
  fs.writeFileSync(rutaSortida, PNG.sync.write(imatgeNova));
}

// --- Programa principal ---
fs.mkdirSync(CARPETA_SORTIDA, { recursive: true });

// Processem cada capa i apuntem quins fitxers ha creat:
// { cos: ['cos-0.png', ...], ulls: ['ulls.png'], ... }
const nomsPerCapa = {};
CAPES.forEach((capa) => {
  nomsPerCapa[capa.nom] = processarCapa(capa);
});

escriureFitxerImatges(nomsPerCapa);
