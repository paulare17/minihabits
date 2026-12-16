# minihabits

App mòbil de recordatoris on, quan compleixo tasques,
un ninotet guanya objectes per vestir-lo.
Recordatoris diaris.
Hi ha un calendari on es pot veure cada dia que s'ha complert cada hàbit, i un gràfic setmanal i mensual (i anual) on es va analitzant quins gràfics s'han complert i quins no.
Obrir app -> afegir hàbit que vols implantar -> vincular-ho a un ninotet
Cada dia que es cumpleix l'hàbit (se sap que s'ha complert perquè l'usuari entra i marca amb un check els hàbits que ha fet), s'acumulen punts i el ninotet guanya objectes.
S'envien recordatoris diaris, es pot vincular a una hora, a un lloc o més. Si no, salten automàticament.

## Versió 1 (el mínim) ✅ feta
- Crear un recordatori amb nom i hora
- Veure la llista de recordatoris
- Marcar-los com a fets (el check es reinicia cada dia)
- Cada hàbit marcat suma 1 ⭐, i amb els ⭐ el ninotet guanya objectes
- Personalitzar el ninotet: to de pell i color del cabell

## Versió 2 ✅ feta
- Esborrar hàbits: mantenir premut l'hàbit → confirmar.
  Els ⭐ que ja s'havien guanyat amb aquell hàbit es mantenen.
- Editar hàbits (nom, hora i rang): mantenir premut l'hàbit → Editar.
  Es fa servir el mateix formulari de crear, omplert amb les dades de l'hàbit.
- Triar l'ordre de la llista: **per hora**, **per ordre de creació** o **alfabètic**.
  L'elecció es guarda al mòbil.
- Rang horari opcional en crear/editar un hàbit: sempre hi ha hora d'inici, i es pot
  afegir una hora de fi (es veu "08:00 – 10:00"). Si la fi és abans que l'inici
  (ex: 22:00 – 01:00), s'accepta: vol dir que el rang passa per la mitjanit.
  En ordenar per hora, compta l'hora d'inici.

## Versió 3 (en curs)
- Dies de la setmana: cada hàbit pot tocar només alguns dies (per defecte, cada dia).
  Al formulari es trien amb botons Dl Dt Dc Dj Dv Ds Dg (com a mínim un).
  - La llista té dues seccions: **Avui** (es poden marcar) i **Altres dies**
    (en gris: no es poden marcar, però sí editar o esborrar).
  - A la targeta, sota el nom, es veuen els dies ("Dl · Dc · Dv") només si no és cada dia.
  - Els hàbits creats abans d'això són de cada dia.
- Peces del ninotet editables un cop desbloquejades (pentinat, samarreta, pantalons,
  sabates), amb totes les variants del pack. Es fa des del ✏️ amb fletxes ‹ ›.
  Les peces encara bloquejades surten amb un cadenat i els ⭐ que calen.
- Notificacions locals (`expo-notifications`):
  - Cada hàbit té un interruptor 🔔 / 🔕 (per defecte, amb avís). A la targeta surt 🔕
    només si no té avís.
  - Avís a l'hora d'inici ("⏰ Nom"). Si té rang, també a l'hora de fi ("⌛ Nom"),
    i si el rang passa la mitjanit, el de fi és l'endemà.
  - Si l'hàbit ja està marcat aquell dia, no sona.
  - Es programen els avisos dels **propers 7 dies** (màxim 60, per l'iPhone), i es
    tornen a calcular cada cop que s'obre l'app o canvien els hàbits o els checks.
    Si no s'obre l'app en 7 dies, deixen de sonar.
  - **Per polir:** a Android, amb la pantalla bloquejada, els avisos poden arribar tard
    (estalvi d'energia). Amb la pantalla encesa funcionen. L'hora exacta necessita el
    permís `SCHEDULE_EXACT_ALARM`, que Expo Go no té (caldria una *development build*).
- Calendari de dies complerts, en una pestanya pròpia:
  - Barra de pestanyes a baix (📋 Hàbits · 📅 Calendari), feta amb un `useState`
    (sense paquets de navegació).
  - Mes en quadrícula (Dl → Dg) amb ‹ › per canviar de mes. Avui té una vora fosca.
  - **Tots**: cada dia es pinta segons la part d'hàbits complerts:
    gris (0 %), lila clar (≤ 50 %), lila mitjà (< 100 %), lila fosc (100 %).
  - **Filtre per hàbit** (fila de botons que llisca): lila fosc = fet, gris = no fet,
    blanc = no tocava.
  - Tocant un dia: vora lila i, a sota, "Dimecres 16 de desembre" amb ✓ / ✗ per hàbit.
    Tornant-lo a tocar s'amaga.
  - Dies futurs i dies sense hàbits: en blanc i no es poden tocar.
  - Com es calcula què tocava cada dia: els hàbits que **existeixen ara**, **ja estaven
    creats** aquell dia (l'`id` és el moment de creació) i **toquen** aquell dia de la
    setmana. Els hàbits esborrats no surten; si es canvien els dies d'un hàbit, els dies
    passats es recalculen amb els dies nous.

## Ara NO
- Comptes d'usuari
- Botiga (més endavant, amb monedes)
- Que el ninotet creixi (descartat: el ninotet no creix, només guanya objectes)

## Més endavant
- Monedes i botiga: com que les variants de roba ja són gratis un cop desbloquejada
  la peça, la botiga vendria coses noves (accessoris, l'espasa del pack, fons…).
  Per decidir.
- Polir les notificacions a Android (que arribin a l'hora amb la pantalla bloquejada)
- Avisos per ubicació (quan arribes a un lloc)
- Gràfics setmanals, mensuals i anuals (poden reutilitzar `estadistiques.js`)
- Altres accions sobre hàbits proposades: pausar/arxivar, categories amb color,
  subtasques, comptador (ex: 8 gots d'aigua)

## Decisions preses

### Hàbits i punts
- Hi ha **un sol ninotet** per a tots els hàbits (de moment).
- Els checks són **per dia**: cada dia els hàbits tornen a sortir sense marcar.
- Es guarda l'**historial de cada dia** (quins hàbits s'han fet), no només "fet sí/no".
  Així el calendari i els gràfics del futur ja tindran les dades.
- **1 ⭐ per cada hàbit marcat cada dia.** Si es desmarca, es resta.
  Els ⭐ no es guarden a part: es calculen sumant l'historial.
- L'app comença buida (sense hàbits de prova).

### Ninotet
- El ninotet comença amb cos + ulls i guanya objectes per ⭐:

  | ⭐ | Objecte |
  |---|---|
  | 3 | Cabell (5 pentinats) |
  | 6 | Samarreta (29 variants: llises, camises, ratlles, jaquetes, tirants…) |
  | 10 | Pantalons (14 variants) |
  | 15 | Sabates (10 variants) |

- Sempre es pot triar entre **5 tons de pell** i **5 colors de cabell** (castany, pèl-roig,
  ros, negre, gris), amb cercles de colors.
- Cada peça desbloquejada es pot canviar de variant amb fletxes ‹ ›.
  Per defecte porta la d'abans: samarreta blava, pantalons blau fosc, sabates marrons.
- Tot es fa amb el botó ✏️ i es guarda al mòbil.
- Imatges del cabell: n'hi ha 25 (5 pentinats × 5 colors); la imatge és `pentinat × 5 + color`.
- Dibuixos: **32x32 Customizable Character Pack** d'itch.io, llicència **CC0**
  (domini públic: no cal atribució, es pot fer servir comercialment).
  El pack sencer és a `assets/ninots/`.
- El pack és pixel art en *spritesheets*. L'script `scripts/retallar-ninot.js` retalla
  totes les variants, les amplia x16 sense que quedin borrosos i les guarda a
  `assets/ninotet/`. També genera `assets/ninotet/imatges.js` amb tots els `require`
  (no s'edita a mà). Per canviar o afegir variants: editar l'script i executar
  `node scripts/retallar-ninot.js`.
- `assets/ninotet/cos.png`, `cabell.png`, `samarreta.png`, `pantalons.png` i
  `sabates.png` són de versions anteriors i ja no es fan servir, però **es mantenen**
  a propòsit.

## Tecnologia
- React Native amb Expo (SDK 58), en **JavaScript** (no TypeScript, per aprendre més fàcil)
- Dades guardades al mòbil amb `@react-native-async-storage/async-storage`
- Notificacions locals amb `expo-notifications` (la lògica és a `notificacions.js`)
- Selector d'hora amb `@react-native-community/datetimepicker`
  (versió 9: fa servir `onValueChange` i `onDismiss`, no `onChange`)
- Ninotet en PNG senzill amb capes (cos + objectes), amb el component `<Image>`
  (no cal `react-native-svg`)
- Per provar: Expo Go al mòbil + `npx expo start` (o `npx expo start -c` per netejar
  la memòria cau si alguna cosa no carrega)

### Fitxers del projecte
- `App.js`: la pantalla principal (hàbits, formulari, ninotet, pestanyes).
- `Calendari.js`: la pestanya del calendari.
- `estadistiques.js`: càlculs sobre l'historial, sense pantalla. Aquí hi ha `clauDeData`,
  l'**única** funció que fa el format de data "AAAA-MM-DD" de tota l'app.
- `notificacions.js`: preparar, calcular i programar els avisos.
- `scripts/retallar-ninot.js`: genera les imatges del ninotet i `assets/ninotet/imatges.js`.

### Notes
- Paquets nous sempre amb `npx expo install`, que tria versions compatibles amb Expo.
- No executar `npm audit fix --force`: pot trencar les versions d'Expo.
- Windows: cal permetre scripts a PowerShell perquè `npx` funcioni:
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (comprovar amb
  `Get-ExecutionPolicy -Scope CurrentUser`, ha de dir RemoteSigned).
- Notificacions (`expo-notifications`): a Expo Go només funcionen les **locals**
  (els `WARN` sobre *push* al terminal són normals). A Expo Go (Android) crear el canal
  pot fallar per un error intern d'Expo Go; per això va en un `try` a part i, si falla,
  s'usa el canal per defecte.
