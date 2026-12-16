import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
// Totes les imatges del ninotet, per capes (fitxer generat per scripts/retallar-ninot.js)
import { IMATGES_NINOTET } from './assets/ninotet/imatges';
import Calendari from './Calendari';
import { clauDeData } from './estadistiques';
import { calcularAvisos, prepararNotificacions, programarAvisos } from './notificacions';

// Noms dels "calaixos" on guardem les dades dins del mòbil
const CLAU_RECORDATORIS = 'recordatoris';
const CLAU_COMPLETATS = 'completats';
const CLAU_APARENCA = 'aparenca';
const CLAU_ORDRE = 'ordre';

// Pestanyes de la barra de baix. "valor" és el que guardem; "text" el que es veu.
const PESTANYES = [
  { valor: 'habits', text: '📋 Hàbits' },
  { valor: 'calendari', text: '📅 Calendari' },
];

// Maneres d'ordenar la llista. "valor" és el que guardem; "text" el que es veu.
const OPCIONS_ORDRE = [
  { valor: 'hora', text: 'Hora' },
  { valor: 'creacio', text: 'Creació' },
  { valor: 'alfabetic', text: 'A-Z' },
];

// Retorna una còpia de la llista ordenada segons "ordre".
// [...llista] fa una còpia, perquè sort() canvia la llista on s'aplica
// i a React mai s'ha de modificar l'estat directament.
function ordenarRecordatoris(llista, ordre) {
  if (ordre === 'hora') {
    // Les hores són text amb zeros davant ("08:00", "13:30"),
    // així que ordenar-les alfabèticament ja les deixa en ordre d'hora.
    return [...llista].sort((a, b) => a.hora.localeCompare(b.hora));
  }
  if (ordre === 'alfabetic') {
    // 'ca' = regles del català: "Àpat" va amb les A, no al final
    return [...llista].sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
  }
  // 'creacio': la llista ja està en l'ordre en què es van afegir
  return llista;
}

// Cada recordatori té aquesta forma:
// { id: '1734300000000', nom: 'Beure aigua', hora: '08:00', horaFi: '10:00', dies: [1, 3, 5] }
// - horaFi és opcional: pot ser null (o no existir, en hàbits creats abans del rang).
// - dies són els dies de la setmana que toca. Si no existeix (hàbits antics), és cada dia.

// Dies de la setmana, en l'ordre en què es mostren (de dilluns a diumenge).
// "numero" és el que fa servir JavaScript amb getDay(): diumenge = 0, dilluns = 1...
const DIES_SETMANA = [
  { numero: 1, text: 'Dl' },
  { numero: 2, text: 'Dt' },
  { numero: 3, text: 'Dc' },
  { numero: 4, text: 'Dj' },
  { numero: 5, text: 'Dv' },
  { numero: 6, text: 'Ds' },
  { numero: 0, text: 'Dg' },
];
const TOTS_ELS_DIES = [1, 2, 3, 4, 5, 6, 0];

// Si un hàbit té avís (notificació). Els hàbits antics no tenen el camp "avis":
// compten com a activats. Per això preguntem "no és false?" (!== false):
// així true i undefined donen true, i només false dona false.
function teAvis(recordatori) {
  return recordatori.avis !== false;
}

// Els dies d'un hàbit. Els hàbits antics no tenen "dies": són de cada dia.
function diesDe(recordatori) {
  return recordatori.dies || TOTS_ELS_DIES;
}

// Text dels dies per a la targeta: "Dl · Dc · Dv", o '' si és cada dia
function textDies(recordatori) {
  const dies = diesDe(recordatori);
  if (dies.length === 7) {
    return '';
  }
  return DIES_SETMANA
    .filter((dia) => dies.includes(dia.numero)) // així surten en ordre Dl → Dg
    .map((dia) => dia.text)
    .join(' · ');
}

// Text de l'horari per mostrar a la llista: "08:00" o "08:00 – 10:00".
// Si la fi és abans de l'inici (ex: 22:00 – 01:00), vol dir que passa la mitjanit.
function textHorari(recordatori) {
  if (!recordatori.horaFi) {
    return recordatori.hora;
  }
  return `${recordatori.hora} – ${recordatori.horaFi}`;
}

// --- Ninotet ---
// Les imatges són a IMATGES_NINOTET: { cos: [...], ulls: [...], cabell: [...], ... }
// Totes fan la mateixa mida, així que es poden posar una a sobre de l'altra.
// El número de variant és la posició dins de cada llista.

// Colors dels cercles del selector. La posició coincideix amb el número de variant.
const TONS_DE_PELL = [
  { color: '#c98040' },
  { color: '#efc7a5' },
  { color: '#e8bf8d' },
  { color: '#ad6c3d' },
  { color: '#f6d5b3' },
];
const COLORS_DE_CABELL = [
  { color: '#3e2723' }, // castany
  { color: '#a33c1a' }, // pèl-roig
  { color: '#ebcc66' }, // ros
  { color: '#1c1716' }, // negre
  { color: '#8a8a8a' }, // gris
];

// Les imatges de cabell van per grups de 5 colors: pentinat 0 = imatges 0-4,
// pentinat 1 = imatges 5-9... Per això la imatge és pentinat * 5 + color.
const COLORS_PER_PENTINAT = 5;

// Aparença inicial. Són les peces que portava el ninotet des del principi.
const APARENCA_PER_DEFECTE = {
  pell: 1,
  cabell: 0, // color del cabell
  pentinat: 0,
  samarreta: 2, // blava
  pantalons: 10, // blau fosc
  sabates: 0, // marrons
};

// Objectes que guanya el ninotet, en ordre. També és l'ordre en què es
// dibuixen: els de més avall de la llista queden per sobre.
// - nom: el nom de la capa a IMATGES_NINOTET
// - clau: on es guarda la variant triada dins de l'aparença
// - titol: el text que es veu al selector
// - total: quantes variants hi ha (es compta a partir de les imatges)
const OBJECTES = [
  {
    nom: 'cabell',
    clau: 'pentinat', // del cabell es tria el pentinat (el color va a part)
    titol: 'Pentinat',
    total: IMATGES_NINOTET.cabell.length / COLORS_PER_PENTINAT, // 25 / 5 = 5
    puntsNecessaris: 3,
  },
  {
    nom: 'samarreta',
    clau: 'samarreta',
    titol: 'Samarreta',
    total: IMATGES_NINOTET.samarreta.length,
    puntsNecessaris: 6,
  },
  {
    nom: 'pantalons',
    clau: 'pantalons',
    titol: 'Pantalons',
    total: IMATGES_NINOTET.pantalons.length,
    puntsNecessaris: 10,
  },
  {
    nom: 'sabates',
    clau: 'sabates',
    titol: 'Sabates',
    total: IMATGES_NINOTET.sabates.length,
    puntsNecessaris: 15,
  },
];

const MIDA_NINOTET = 140;

// Una fila de cercles de colors per triar-ne un.
// La fem servir dues vegades: per a la pell i per al cabell.
function SelectorColors({ titol, opcions, seleccionat, quanTries }) {
  return (
    <View style={styles.selectorFila}>
      <Text style={styles.selectorTitol}>{titol}</Text>
      {opcions.map((opcio, posicio) => (
        <Pressable
          key={posicio}
          onPress={() => quanTries(posicio)}
          style={[
            styles.cercleColor,
            { backgroundColor: opcio.color }, // cada cercle del seu color
            posicio === seleccionat && styles.cercleColorTriat,
          ]}
        />
      ))}
    </View>
  );
}

// Una fila amb fletxes per passar d'una variant a una altra: "Samarreta ‹ 3 / 29 ›".
// Es fa servir per a les peces amb moltes variants, on els cercles no hi cabrien.
function SelectorFletxes({ titol, total, seleccionat, quanTries }) {
  // % és el residu de la divisió. Fa que la llista sigui "circular":
  // després de l'última variant torna a la primera, i abans de la primera, l'última.
  // (Sumem "total" a l'anterior perquè -1 % 29 en JavaScript dona -1, no 28.)
  const anterior = (seleccionat - 1 + total) % total;
  const seguent = (seleccionat + 1) % total;

  return (
    <View style={styles.selectorFila}>
      <Text style={styles.selectorTitol}>{titol}</Text>
      <Pressable style={styles.botoFletxa} onPress={() => quanTries(anterior)}>
        <Text style={styles.textFletxa}>‹</Text>
      </Pressable>
      {/* Mostrem el número començant per 1, que és més natural que per 0 */}
      <Text style={styles.textVariant}>
        {seleccionat + 1} / {total}
      </Text>
      <Pressable style={styles.botoFletxa} onPress={() => quanTries(seguent)}>
        <Text style={styles.textFletxa}>›</Text>
      </Pressable>
    </View>
  );
}

// Component que dibuixa el ninotet segons els punts i l'aparença triada.
// Rep dades del component pare (App) com a props.
function Ninotet({ punts, aparenca, quanCanviaAparenca }) {
  // Aquest estat només el necessita el Ninotet, per això viu aquí i no a App
  const [editant, setEditant] = useState(false);

  const objectesGuanyats = OBJECTES.filter((objecte) => punts >= objecte.puntsNecessaris);
  // find retorna el primer objecte que encara no s'ha guanyat (o undefined si ja els té tots)
  const properObjecte = OBJECTES.find((objecte) => punts < objecte.puntsNecessaris);

  // Retorna la imatge d'un objecte segons la variant triada
  function imatgeDe(objecte) {
    if (objecte.nom === 'cabell') {
      // El cabell combina dues tries: pentinat i color
      const numero = aparenca.pentinat * COLORS_PER_PENTINAT + aparenca.cabell;
      return IMATGES_NINOTET.cabell[numero];
    }
    // La resta: IMATGES_NINOTET.samarreta[aparenca.samarreta], etc.
    // objecte.nom fa de "clau" per buscar dins dels dos objectes.
    return IMATGES_NINOTET[objecte.nom][aparenca[objecte.nom]];
  }

  return (
    <View style={styles.ninotetCaixa}>
      <View style={styles.ninotetFila}>
        {/* Les capes: totes a la mateixa posició, una sobre l'altra */}
        <View style={styles.ninotetCapes}>
          <Image source={IMATGES_NINOTET.cos[aparenca.pell]} style={styles.capa} />
          <Image source={IMATGES_NINOTET.ulls[0]} style={styles.capa} />
          {objectesGuanyats.map((objecte) => (
            <Image key={objecte.nom} source={imatgeDe(objecte)} style={styles.capa} />
          ))}
        </View>

        <View style={styles.ninotetText}>
          {properObjecte ? (
            <>
              <Text style={styles.ninotetFalten}>
                Et falten {properObjecte.puntsNecessaris - punts} ⭐
              </Text>
              <Text style={styles.ninotetProper}>per a: {properObjecte.nom}</Text>
            </>
          ) : (
            <Text style={styles.ninotetFalten}>Ho tens tot! 🎉</Text>
          )}
        </View>

        <Pressable style={styles.botoEditar} onPress={() => setEditant(!editant)}>
          <Text style={styles.textBotoEditar}>{editant ? '✔' : '✏️'}</Text>
        </Pressable>
      </View>

      {/* El selector només es veu quan estem editant */}
      {editant && (
        <View style={styles.selector}>
          <SelectorColors
            titol="Pell"
            opcions={TONS_DE_PELL}
            seleccionat={aparenca.pell}
            quanTries={(posicio) => quanCanviaAparenca({ ...aparenca, pell: posicio })}
          />
          <SelectorColors
            titol="Cabell"
            opcions={COLORS_DE_CABELL}
            seleccionat={aparenca.cabell}
            quanTries={(posicio) => quanCanviaAparenca({ ...aparenca, cabell: posicio })}
          />

          {/* Una fila per cada peça: fletxes si està desbloquejada, cadenat si no */}
          {OBJECTES.map((objecte) =>
            punts >= objecte.puntsNecessaris ? (
              <SelectorFletxes
                key={objecte.nom}
                titol={objecte.titol}
                total={objecte.total}
                seleccionat={aparenca[objecte.clau]}
                // [objecte.clau] entre claudàtors = "la clau que hi hagi dins la variable"
                quanTries={(numero) => quanCanviaAparenca({ ...aparenca, [objecte.clau]: numero })}
              />
            ) : (
              <View key={objecte.nom} style={styles.selectorFila}>
                <Text style={[styles.selectorTitol, styles.textBloquejat]}>{objecte.titol}</Text>
                <Text style={styles.textBloquejat}>🔒 {objecte.puntsNecessaris} ⭐</Text>
              </View>
            )
          )}
        </View>
      )}
    </View>
  );
}

// Converteix un objecte Date en un text "HH:MM".
// padStart(2, '0') afegeix un zero davant si cal: 8 -> "08".
function formatarHora(data) {
  const hores = String(data.getHours()).padStart(2, '0');
  const minuts = String(data.getMinutes()).padStart(2, '0');
  return `${hores}:${minuts}`;
}

// El contrari de formatarHora: converteix "08:30" en un objecte Date
// (d'avui, a les 08:30). El rellotge necessita un Date per saber on començar.
function textAHora(text) {
  const [hores, minuts] = text.split(':'); // "08:30" -> ["08", "30"]
  const data = new Date();
  data.setHours(Number(hores), Number(minuts), 0, 0);
  return data;
}

// Retorna la data d'avui com a text "AAAA-MM-DD", per exemple "2026-12-15".
function dataDAvui() {
  // clauDeData és a estadistiques.js: així el format és el mateix a tot arreu
  return clauDeData(new Date());
}

export default function App() {
  // useState guarda dades que poden canviar. Quan canvien, la pantalla es redibuixa.
  const [recordatoris, setRecordatoris] = useState([]);

  // Estat del formulari
  const [nouNom, setNouNom] = useState('');
  const [novaHora, setNovaHora] = useState(new Date()); // el rellotge treballa amb Date
  // Hora de fi opcional: null vol dir "sense hora de fi"
  const [novaHoraFi, setNovaHoraFi] = useState(null);
  // Dies de la setmana triats al formulari (per defecte, tots)
  const [nousDies, setNousDies] = useState(TOTS_ELS_DIES);
  // Si l'hàbit del formulari tindrà avís (per defecte, sí)
  const [nouAvis, setNouAvis] = useState(true);
  // Quin rellotge està obert: null (cap), 'inici' o 'fi'
  const [rellotgeObert, setRellotgeObert] = useState(null);
  // Si estem editant un hàbit, aquí hi ha el seu id. Si estem creant-ne un de nou, és null.
  const [idEditant, setIdEditant] = useState(null);

  // Historial de checks: per cada dia, la llista d'ids dels recordatoris fets.
  // Exemple: { "2026-12-15": ["1", "3"], "2026-12-16": ["1"] }
  const [completats, setCompletats] = useState({});

  // Com és el ninotet: { pell: número, cabell: número }
  const [aparenca, setAparenca] = useState(APARENCA_PER_DEFECTE);

  // Quina pestanya es veu: 'habits' o 'calendari'
  const [pestanya, setPestanya] = useState('habits');

  // Com s'ordena la llista: 'hora', 'creacio' o 'alfabetic'
  const [ordre, setOrdre] = useState('hora');

  // Serà true quan haguem acabat de llegir les dades guardades
  const [dadesCarregades, setDadesCarregades] = useState(false);

  // --- Preparar les notificacions (només un cop, en obrir l'app) ---
  // La primera vegada, el mòbil preguntarà si deixes que l'app enviï avisos.
  useEffect(() => {
    // .then() s'executa quan la funció async acaba, i rep el que retorna (true/false).
    // El missatge surt al terminal on tens "npx expo start".
    prepararNotificacions().then((tenimPermis) => {
      console.log('Permís de notificacions:', tenimPermis ? 'SÍ ✅' : 'NO ❌');
    });
  }, []);

  // --- Llegir les dades guardades (només un cop, en obrir l'app) ---
  // useEffect amb [] al final = "executa això només la primera vegada".
  useEffect(() => {
    // Llegir del mòbil triga una mica, per això és "async" i fem servir "await"
    async function carregarDades() {
      try {
        const textRecordatoris = await AsyncStorage.getItem(CLAU_RECORDATORIS);
        const textCompletats = await AsyncStorage.getItem(CLAU_COMPLETATS);
        const textAparenca = await AsyncStorage.getItem(CLAU_APARENCA);
        const textOrdre = await AsyncStorage.getItem(CLAU_ORDRE);
        // Si és el primer cop que s'obre l'app, no hi ha res guardat (null)
        if (textRecordatoris !== null) {
          setRecordatoris(JSON.parse(textRecordatoris)); // text -> llista
        }
        if (textCompletats !== null) {
          setCompletats(JSON.parse(textCompletats)); // text -> objecte
        }
        if (textAparenca !== null) {
          // Combinem: primer els valors per defecte i, a sobre, els guardats.
          // Així, si l'aparença guardada és antiga i no té alguna peça
          // (ex: "samarreta"), aquella peça agafa el valor per defecte.
          setAparenca({ ...APARENCA_PER_DEFECTE, ...JSON.parse(textAparenca) });
        }
        if (textOrdre !== null) {
          setOrdre(textOrdre); // ja és text, no cal JSON.parse
        }
      } catch (error) {
        console.log('Error llegint les dades:', error);
      }
      setDadesCarregades(true);
    }
    carregarDades();
  }, []);

  // "Completem" els hàbits antics: posem dies i avis encara que no els tinguin guardats.
  // Així notificacions.js i el calendari no han de saber com eren les dades abans.
  const recordatorisComplets = recordatoris.map((recordatori) => ({
    ...recordatori,
    dies: diesDe(recordatori),
    avis: teAvis(recordatori),
  }));

  // --- Reprogramar els avisos cada cop que canvien els hàbits o els checks ---
  // També s'executa en obrir l'app (quan dadesCarregades passa a true).
  useEffect(() => {
    if (!dadesCarregades) {
      return; // encara no sabem quins hàbits hi ha
    }
    programarAvisos(calcularAvisos(recordatorisComplets, completats));
  }, [recordatoris, completats, dadesCarregades]);

  // --- Guardar les dades cada cop que canvien ---
  // useEffect amb [recordatoris, ...] = "executa això cada cop que canviï recordatoris".
  useEffect(() => {
    // Si encara no hem llegit, no guardem: esborraríem les dades bones!
    if (!dadesCarregades) {
      return;
    }
    AsyncStorage.setItem(CLAU_RECORDATORIS, JSON.stringify(recordatoris)) // llista -> text
      .catch((error) => console.log('Error guardant recordatoris:', error));
  }, [recordatoris, dadesCarregades]);

  useEffect(() => {
    if (!dadesCarregades) {
      return;
    }
    AsyncStorage.setItem(CLAU_COMPLETATS, JSON.stringify(completats))
      .catch((error) => console.log('Error guardant checks:', error));
  }, [completats, dadesCarregades]);

  useEffect(() => {
    if (!dadesCarregades) {
      return;
    }
    AsyncStorage.setItem(CLAU_APARENCA, JSON.stringify(aparenca))
      .catch((error) => console.log('Error guardant l\'aparença:', error));
  }, [aparenca, dadesCarregades]);

  useEffect(() => {
    if (!dadesCarregades) {
      return;
    }
    AsyncStorage.setItem(CLAU_ORDRE, ordre) // ja és text, no cal JSON.stringify
      .catch((error) => console.log('Error guardant l\'ordre:', error));
  }, [ordre, dadesCarregades]);

  // Valors calculats a partir de l'estat (no cal guardar-los a part)
  // La llista ordenada només per mostrar-la (la guardada no canvia)
  const recordatorisOrdenats = ordenarRecordatoris(recordatoris, ordre);

  const avui = dataDAvui();
  const fetsAvui = completats[avui] || []; // si avui encara no hi ha res, llista buida

  // Separem els hàbits en dues seccions: els que toquen avui i la resta
  const diaDeLaSetmana = new Date().getDay(); // 0 = diumenge, 1 = dilluns...
  const habitsDAvui = recordatorisOrdenats.filter((r) => diesDe(r).includes(diaDeLaSetmana));
  const habitsAltresDies = recordatorisOrdenats.filter((r) => !diesDe(r).includes(diaDeLaSetmana));
  // SectionList vol una llista de seccions, cadascuna amb "data".
  // Traiem les seccions buides perquè no surti un títol sense res a sota.
  const seccions = [
    { titol: 'Avui', esAvui: true, data: habitsDAvui },
    { titol: 'Altres dies', esAvui: false, data: habitsAltresDies },
  ].filter((seccio) => seccio.data.length > 0);
  // Punts = quantitat total de checks de tots els dies
  const punts = Object.values(completats).reduce(
    (suma, idsDelDia) => suma + idsDelDia.length,
    0
  );

  // Marca o desmarca un recordatori per al dia d'avui
  function canviarCheck(id) {
    let nousFetsAvui;
    if (fetsAvui.includes(id)) {
      nousFetsAvui = fetsAvui.filter((idFet) => idFet !== id); // el treiem
    } else {
      nousFetsAvui = [...fetsAvui, id]; // l'afegim
    }
    // Copiem tot l'historial i només substituïm el dia d'avui
    setCompletats({ ...completats, [avui]: nousFetsAvui });
  }

  // Treu un recordatori de la llista.
  // No toquem "completats": els ⭐ guanyats amb aquest hàbit es mantenen.
  function esborrarRecordatori(id) {
    setRecordatoris(recordatoris.filter((recordatori) => recordatori.id !== id));
    // Si l'estàvem editant, deixem d'editar-lo
    if (idEditant === id) {
      buidarFormulari();
    }
  }

  // Menú que surt en mantenir premut un hàbit.
  // (A Android, aquestes finestres admeten com a màxim 3 botons.)
  function mostrarMenuHabit(recordatori) {
    Alert.alert(recordatori.nom, 'Què vols fer?', [
      { text: 'Cancel·lar', style: 'cancel' },
      { text: 'Esborrar', style: 'destructive', onPress: () => preguntarSiEsborrar(recordatori) },
      { text: 'Editar', onPress: () => comencarAEditar(recordatori) },
    ]);
  }

  // Omple el formulari amb les dades de l'hàbit per poder-les canviar
  function comencarAEditar(recordatori) {
    setIdEditant(recordatori.id);
    setNouNom(recordatori.nom);
    setNovaHora(textAHora(recordatori.hora));
    // Els hàbits antics no tenen horaFi (undefined): en aquest cas, sense hora de fi
    setNovaHoraFi(recordatori.horaFi ? textAHora(recordatori.horaFi) : null);
    setNousDies(diesDe(recordatori));
    setNouAvis(teAvis(recordatori));
    setRellotgeObert(null);
  }

  // Deixa el formulari net i en mode "crear"
  function buidarFormulari() {
    setIdEditant(null);
    setNouNom('');
    setNovaHoraFi(null);
    setNousDies(TOTS_ELS_DIES);
    setNouAvis(true);
    setRellotgeObert(null);
  }

  // Activa o desactiva un dia al formulari
  function canviarDia(numero) {
    if (nousDies.includes(numero)) {
      // No deixem treure l'últim dia: un hàbit ha de tocar algun dia
      if (nousDies.length === 1) {
        return;
      }
      setNousDies(nousDies.filter((dia) => dia !== numero));
    } else {
      setNousDies([...nousDies, numero]);
    }
  }

  // Afegeix una hora de fi: per començar, una hora després de l'inici
  function afegirHoraFi() {
    const unaHoraDespres = new Date(novaHora);
    unaHoraDespres.setHours(novaHora.getHours() + 1); // si passa de 23, JavaScript salta a l'endemà sol
    setNovaHoraFi(unaHoraDespres);
    setRellotgeObert('fi'); // obrim el rellotge de fi directament
  }

  function treureHoraFi() {
    setNovaHoraFi(null);
    setRellotgeObert(null);
  }

  // Obre un rellotge, o el tanca si ja estava obert (a iPhone, el botó fa de "Fet")
  function obrirOTancarRellotge(quin) {
    setRellotgeObert(rellotgeObert === quin ? null : quin);
  }

  // Text del botó d'un rellotge: "🕒 08:00", o "Fet" si és la roda oberta a iPhone
  function etiquetaRellotge(quin, hora) {
    if (rellotgeObert === quin && Platform.OS === 'ios') {
      return 'Fet';
    }
    return `🕒 ${formatarHora(hora)}`;
  }

  // Abans d'esborrar, preguntem per si s'ha premut sense voler
  function preguntarSiEsborrar(recordatori) {
    Alert.alert(
      'Esborrar hàbit',
      `Vols esborrar «${recordatori.nom}»?`,
      [
        // style 'cancel' i 'destructive' fan que el mòbil els pinti diferent (a iPhone, en vermell)
        { text: 'Cancel·lar', style: 'cancel' },
        {
          text: 'Esborrar',
          style: 'destructive',
          onPress: () => esborrarRecordatori(recordatori.id),
        },
      ]
    );
  }

  // Es crida quan l'usuari tria una hora al rellotge
  function quanCanviaLaHora(event, horaTriada) {
    // Guardem l'hora al lloc que toca segons quin rellotge està obert
    if (rellotgeObert === 'inici') {
      setNovaHora(horaTriada);
    } else {
      setNovaHoraFi(horaTriada);
    }
    // A Android el rellotge és una finestra que s'ha de tancar després de triar.
    // A iPhone és una roda que es queda oberta fins que prems "Fet".
    if (Platform.OS === 'android') {
      setRellotgeObert(null);
    }
  }

  // Es crida en prémer "Afegir" o "Guardar"
  function guardarFormulari() {
    const nomNet = nouNom.trim(); // treu espais del principi i del final
    if (nomNet === '') {
      return; // sense nom no guardem res
    }

    const hora = formatarHora(novaHora);
    // Si no hi ha hora de fi, guardem null
    const horaFi = novaHoraFi === null ? null : formatarHora(novaHoraFi);

    if (idEditant === null) {
      // --- Mode crear ---
      const recordatoriNou = {
        id: Date.now().toString(), // els mil·lisegons actuals: un número que no es repeteix
        nom: nomNet,
        hora: hora,
        horaFi: horaFi,
        dies: nousDies,
        avis: nouAvis,
      };
      // Creem una llista NOVA amb els antics + el nou (no modifiquem l'antiga).
      // Així React s'adona que ha canviat i redibuixa.
      setRecordatoris([...recordatoris, recordatoriNou]);
    } else {
      // --- Mode editar ---
      // map crea una llista nova: l'hàbit que editem es substitueix per una còpia
      // amb el nom i l'hora nous; la resta es queden igual.
      // L'id NO canvia, així l'historial de checks continua lligat a aquest hàbit.
      setRecordatoris(
        recordatoris.map((recordatori) =>
          recordatori.id === idEditant
            ? {
                ...recordatori,
                nom: nomNet,
                hora: hora,
                horaFi: horaFi,
                dies: nousDies,
                avis: nouAvis,
              }
            : recordatori
        )
      );
    }

    buidarFormulari();
  }

  return (
    <View style={styles.pantalla}>
      {/* Tot menys la barra de pestanyes, amb els marges de sempre */}
      <View style={styles.contingut}>
        <View style={styles.capcalera}>
          <Text style={styles.titol}>
            {pestanya === 'habits' ? 'Els meus hàbits' : 'Calendari'}
          </Text>
          <Text style={styles.punts}>⭐ {punts}</Text>
        </View>

        {/* Segons la pestanya triada, mostrem una cosa o una altra */}
        {pestanya === 'habits' ? (
          <>
            <Ninotet punts={punts} aparenca={aparenca} quanCanviaAparenca={setAparenca} />

            {/* --- Formulari per crear o editar un recordatori --- */}
            <View style={[styles.formulari, idEditant !== null && styles.formulariEditant]}>
              {/* Avís que només surt quan editem */}
              {idEditant !== null && (
                <View style={styles.filaEditant}>
                  <Text style={styles.textEditant}>Editant hàbit</Text>
                  <Pressable onPress={buidarFormulari}>
                    <Text style={styles.textCancelar}>Cancel·lar</Text>
                  </Pressable>
                </View>
              )}

              <TextInput
                style={styles.campText}
                placeholder="Nom de l'hàbit"
                value={nouNom}
                onChangeText={setNouNom}
              />

              {/* Fila de les hores: inici, i (si n'hi ha) fi */}
              <View style={styles.filaBotons}>
                <Pressable style={styles.botoHora} onPress={() => obrirOTancarRellotge('inici')}>
                  <Text style={styles.textBotoHora}>{etiquetaRellotge('inici', novaHora)}</Text>
                </Pressable>

                {novaHoraFi === null ? (
                  // Sense hora de fi: botó per afegir-ne una
                  <Pressable style={styles.botoAfegirFi} onPress={afegirHoraFi}>
                    <Text style={styles.textBotoAfegirFi}>+ hora de fi</Text>
                  </Pressable>
                ) : (
                  // Amb hora de fi: el segon rellotge i una ✕ per treure'l
                  <>
                    <Text style={styles.guio}>–</Text>
                    <Pressable style={styles.botoHora} onPress={() => obrirOTancarRellotge('fi')}>
                      <Text style={styles.textBotoHora}>{etiquetaRellotge('fi', novaHoraFi)}</Text>
                    </Pressable>
                    <Pressable style={styles.botoTreureFi} onPress={treureHoraFi}>
                      <Text style={styles.textBotoTreureFi}>✕</Text>
                    </Pressable>
                  </>
                )}
              </View>

              {/* Fila dels dies de la setmana: el triat es pinta en lila */}
              <View style={styles.filaDies}>
                {DIES_SETMANA.map((dia) => {
                  const triat = nousDies.includes(dia.numero);
                  return (
                    <Pressable
                      key={dia.numero}
                      onPress={() => canviarDia(dia.numero)}
                      style={[styles.botoDia, triat && styles.botoDiaTriat]}
                    >
                      <Text style={[styles.textBotoDia, triat && styles.textBotoDiaTriat]}>
                        {dia.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Interruptor de l'avís: cada toc canvia entre activat i desactivat */}
              <Pressable
                style={[styles.botoAvis, nouAvis && styles.botoAvisActiu]}
                onPress={() => setNouAvis(!nouAvis)}
              >
                <Text style={[styles.textBotoAvis, nouAvis && styles.textBotoAvisActiu]}>
                  {nouAvis ? '🔔 Amb avís' : '🔕 Sense avís'}
                </Text>
              </Pressable>

              {/* El rellotge només es dibuixa quan n'hi ha un d'obert.
                  key fa que React en creï un de nou en canviar d'inici a fi. */}
              {rellotgeObert !== null && (
                <DateTimePicker
                  key={rellotgeObert}
                  value={rellotgeObert === 'inici' ? novaHora : novaHoraFi}
                  mode="time"
                  is24Hour={true}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onValueChange={quanCanviaLaHora}
                  onDismiss={() => setRellotgeObert(null)}
                />
              )}

              <Pressable style={styles.botoAfegir} onPress={guardarFormulari}>
                <Text style={styles.textBotoAfegir}>
                  {idEditant === null ? 'Afegir' : 'Guardar'}
                </Text>
              </Pressable>
            </View>

            {/* --- Botons per triar l'ordre --- */}
            <View style={styles.filaOrdre}>
              <Text style={styles.textOrdre}>Ordenar:</Text>
              {OPCIONS_ORDRE.map((opcio) => (
                <Pressable
                  key={opcio.valor}
                  onPress={() => setOrdre(opcio.valor)}
                  style={[styles.botoOrdre, ordre === opcio.valor && styles.botoOrdreTriat]}
                >
                  <Text style={[styles.textBotoOrdre, ordre === opcio.valor && styles.textBotoOrdreTriat]}>
                    {opcio.text}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* --- Llista de recordatoris, en seccions: "Avui" i "Altres dies" --- */}
            <SectionList
              sections={seccions}
              keyExtractor={(recordatori) => recordatori.id}
              // El títol de cada secció
              renderSectionHeader={({ section }) => (
                <Text style={styles.titolSeccio}>{section.titol}</Text>
              )}
              stickySectionHeadersEnabled={false} // que el títol no es quedi enganxat a dalt
              // Què es mostra quan la llista està buida
              ListEmptyComponent={
                dadesCarregades && (
                  <Text style={styles.textBuit}>
                    Encara no tens cap hàbit. Afegeix-ne un a dalt!
                  </Text>
                )
              }
              // Què es mostra sota l'últim element (només si hi ha hàbits)
              ListFooterComponent={
                recordatoris.length > 0 && (
                  <Text style={styles.textAjuda}>Mantén premut un hàbit per editar-lo o esborrar-lo</Text>
                )
              }
              // SectionList també ens diu a quina secció és cada element
              renderItem={({ item, section }) => {
                const estaFet = fetsAvui.includes(item.id);
                const dies = textDies(item);
                return (
                  // Tota la targeta és un botó:
                  // - tocar-la: marca o desmarca (només si toca avui)
                  // - mantenir-la premuda: menú per editar o esborrar
                  <Pressable
                    style={[styles.targeta, !section.esAvui && styles.targetaAltresDies]}
                    onPress={section.esAvui ? () => canviarCheck(item.id) : undefined}
                    onLongPress={() => mostrarMenuHabit(item)}
                  >
                    <View
                      style={[
                        styles.cercle,
                        estaFet && styles.cercleFet,
                        !section.esAvui && styles.cercleAltresDies,
                      ]}
                    >
                      {estaFet && <Text style={styles.check}>✓</Text>}
                    </View>
                    <View style={styles.columnaNom}>
                      <Text style={[styles.nom, estaFet && styles.nomFet]}>{item.nom}</Text>
                      {/* Els dies només surten si l'hàbit no és de cada dia */}
                      {dies !== '' && <Text style={styles.textDiesTargeta}>{dies}</Text>}
                    </View>
                    <Text style={styles.hora}>
                      {/* La campana ratllada només surt si l'hàbit NO té avís */}
                      {!teAvis(item) && '🔕 '}
                      {textHorari(item)}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </>
        ) : (
          <Calendari recordatoris={recordatorisComplets} completats={completats} />
        )}
      </View>

      {/* --- Barra de pestanyes, a baix de tot --- */}
      <View style={styles.barraPestanyes}>
        {PESTANYES.map((opcio) => (
          <Pressable
            key={opcio.valor}
            style={styles.botoPestanya}
            onPress={() => setPestanya(opcio.valor)}
          >
            <Text
              style={[
                styles.textPestanya,
                pestanya === opcio.valor && styles.textPestanyaTriada,
              ]}
            >
              {opcio.text}
            </Text>
          </Pressable>
        ))}
      </View>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  contingut: {
    flex: 1, // ocupa tot l'espai que deixa la barra de pestanyes
    paddingTop: 60, // espai perquè el títol no quedi sota la barra del mòbil
    paddingHorizontal: 20,
  },
  barraPestanyes: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingBottom: 24, // espai per a la barra de navegació del mòbil
  },
  botoPestanya: {
    flex: 1, // les dues pestanyes ocupen el mateix ample
    alignItems: 'center',
    paddingVertical: 12,
  },
  textPestanya: {
    fontSize: 16,
    color: '#888',
  },
  textPestanyaTriada: {
    color: '#6c5ce7',
    fontWeight: 'bold',
  },
  capcalera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  titol: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  punts: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  ninotetCaixa: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 20,
  },
  ninotetFila: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  botoEditar: {
    alignSelf: 'flex-start', // a dalt a la dreta
    padding: 6,
  },
  textBotoEditar: {
    fontSize: 22,
  },
  selector: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    marginTop: 10,
    paddingTop: 10,
    gap: 10,
  },
  selectorFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectorTitol: {
    width: 90, // prou ample per a "Samarreta"
    fontSize: 16,
  },
  botoFletxa: {
    width: 36,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textFletxa: {
    fontSize: 22,
    lineHeight: 24,
    color: '#6c5ce7',
  },
  textVariant: {
    width: 60,
    textAlign: 'center',
    fontSize: 16,
  },
  textBloquejat: {
    color: '#aaa',
  },
  cercleColor: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#ddd',
  },
  cercleColorTriat: {
    borderWidth: 3,
    borderColor: '#6c5ce7', // el lila de l'app marca el triat
  },
  ninotetCapes: {
    width: MIDA_NINOTET,
    height: MIDA_NINOTET,
  },
  capa: {
    position: 'absolute', // totes les capes al mateix lloc, una sobre l'altra
    width: MIDA_NINOTET,
    height: MIDA_NINOTET,
  },
  ninotetText: {
    flex: 1,
    paddingLeft: 10,
  },
  ninotetFalten: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  ninotetProper: {
    fontSize: 16,
    color: '#888',
    marginTop: 4,
  },
  formulari: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  formulariEditant: {
    borderWidth: 2,
    borderColor: '#6c5ce7', // vora lila perquè es noti que estem editant
  },
  filaEditant: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  textEditant: {
    fontWeight: 'bold',
    color: '#6c5ce7',
  },
  textCancelar: {
    color: '#888',
    textDecorationLine: 'underline',
  },
  campText: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
  },
  filaBotons: {
    flexDirection: 'row', // posa els botons de les hores un al costat de l'altre
    alignItems: 'center',
    gap: 8,
  },
  guio: {
    fontSize: 18,
    color: '#888',
  },
  botoAfegirFi: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed', // vora de ratlletes: "opcional"
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  textBotoAfegirFi: {
    fontSize: 16,
    color: '#888',
  },
  botoTreureFi: {
    padding: 8,
  },
  textBotoTreureFi: {
    fontSize: 18,
    color: '#888',
  },
  botoHora: {
    flex: 1, // ocupa tot l'espai que sobra
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  textBotoHora: {
    fontSize: 16,
  },
  botoAfegir: {
    backgroundColor: '#6c5ce7',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center', // text centrat
    marginTop: 10,
  },
  textBotoAfegir: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  filaOrdre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  textOrdre: {
    color: '#888',
  },
  botoOrdre: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 999, // número molt gran = vores del tot arrodonides
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  botoOrdreTriat: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  textBotoOrdre: {
    color: '#555',
  },
  textBotoOrdreTriat: {
    color: '#fff',
    fontWeight: 'bold',
  },
  targeta: {
    flexDirection: 'row', // posa el cercle, el nom i l'hora en fila
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  cercle: {
    width: 28,
    height: 28,
    borderRadius: 14, // la meitat de l'amplada = un cercle
    borderWidth: 2,
    borderColor: '#6c5ce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cercleFet: {
    backgroundColor: '#6c5ce7',
  },
  check: {
    color: '#fff',
    fontWeight: 'bold',
  },
  columnaNom: {
    flex: 1, // ocupa l'espai del mig i empeny l'hora cap a la dreta
  },
  nom: {
    fontSize: 18,
  },
  textDiesTargeta: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  targetaAltresDies: {
    opacity: 0.5, // mig transparent: "avui no toca"
  },
  cercleAltresDies: {
    borderColor: '#bbb',
  },
  titolSeccio: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#888',
    textTransform: 'uppercase', // en majúscules
    marginTop: 6,
    marginBottom: 8,
  },
  botoAvis: {
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  botoAvisActiu: {
    borderColor: '#6c5ce7',
    backgroundColor: '#f0edff', // lila molt clar
  },
  textBotoAvis: {
    fontSize: 15,
    color: '#888',
  },
  textBotoAvisActiu: {
    color: '#6c5ce7',
    fontWeight: 'bold',
  },
  filaDies: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  botoDia: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botoDiaTriat: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  textBotoDia: {
    color: '#555',
  },
  textBotoDiaTriat: {
    color: '#fff',
    fontWeight: 'bold',
  },
  nomFet: {
    color: '#aaa',
    textDecorationLine: 'line-through', // ratllat
  },
  hora: {
    fontSize: 18,
    color: '#888',
  },
  textAjuda: {
    textAlign: 'center',
    color: '#aaa',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 30,
  },
  textBuit: {
    textAlign: 'center',
    color: '#888',
    fontSize: 16,
    marginTop: 20,
  },
});
