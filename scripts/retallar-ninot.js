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
// - Si hi ha UNA fila, es crea un sol fitxer:      samarreta.png
// - Si n'hi ha VARIES, es crea un fitxer per cada: cos-0.png, cos-1.png...
// Per canviar un color, canvia el número de la fila i torna a executar l'script.
const CAPES = [
  // 5 tons de pell (el selector de l'app els fa servir tots)
  { nom: 'cos', fitxer: 'Character/Character_Idle_Front-Sheet.png', files: [0, 1, 2, 3, 4] },
  { nom: 'ulls', fitxer: 'Eyes/Eyes_Idle_Front-Sheet.png', files: [0] },
  // 5 colors del primer pentinat: castany, pèl-roig, ros, negre, gris
  { nom: 'cabell', fitxer: 'Hair/Hair_Idle_Front-Sheet.png', files: [0, 1, 2, 3, 4] },
  { nom: 'samarreta', fitxer: 'Clothing/Clothing_Tops_Idle_Front-Sheet.png', files: [2] }, // blava
  { nom: 'pantalons', fitxer: 'Clothing/Clothing_Bottoms_Idle_Front-Sheet.png', files: [10] }, // blau fosc
  { nom: 'sabates', fitxer: 'Clothing/Clothing_Shoes_Idle_Front-Sheet.png', files: [0] }, // marrons
];

// Crea tots els fitxers d'una capa (un per cada fila)
function processarCapa(capa) {
  const sheet = PNG.sync.read(fs.readFileSync(path.join(CARPETA_PACK, capa.fitxer)));
  capa.files.forEach((fila, posicio) => {
    // Amb una sola variant: "samarreta.png". Amb diverses: "cos-0.png", "cos-1.png"...
    const nomFitxer = capa.files.length === 1 ? `${capa.nom}.png` : `${capa.nom}-${posicio}.png`;
    retallarIAmpliar(sheet, fila, nomFitxer);
  });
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
  console.log(`✔ ${nomFitxer}`);
}

fs.mkdirSync(CARPETA_SORTIDA, { recursive: true });
CAPES.forEach(processarCapa);
