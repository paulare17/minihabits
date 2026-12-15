import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Noms dels "calaixos" on guardem les dades dins del mòbil
const CLAU_RECORDATORIS = 'recordatoris';
const CLAU_COMPLETATS = 'completats';
const CLAU_APARENCA = 'aparenca';

// Cada recordatori té aquesta forma: { id: '1734300000000', nom: 'Beure aigua', hora: '08:00' }

// --- Ninotet ---
// Les imatges es generen amb scripts/retallar-ninot.js.
// Totes fan la mateixa mida, així que es poden posar una a sobre de l'altra.
const IMATGE_ULLS = require('./assets/ninotet/ulls.png');

// Variants que l'usuari pot triar. La posició a la llista és el número que guardem
// (0, 1, 2...). "color" és el color del cercle del selector.
// Nota: require() necessita el nom del fitxer escrit tal qual (no es pot construir
// amb una variable), per això els escrivim tots un per un.
const TONS_DE_PELL = [
  { color: '#c98040', imatge: require('./assets/ninotet/cos-0.png') },
  { color: '#efc7a5', imatge: require('./assets/ninotet/cos-1.png') },
  { color: '#e8bf8d', imatge: require('./assets/ninotet/cos-2.png') },
  { color: '#ad6c3d', imatge: require('./assets/ninotet/cos-3.png') },
  { color: '#f6d5b3', imatge: require('./assets/ninotet/cos-4.png') },
];
const COLORS_DE_CABELL = [
  { color: '#3e2723', imatge: require('./assets/ninotet/cabell-0.png') }, // castany
  { color: '#a33c1a', imatge: require('./assets/ninotet/cabell-1.png') }, // pèl-roig
  { color: '#ebcc66', imatge: require('./assets/ninotet/cabell-2.png') }, // ros
  { color: '#1c1716', imatge: require('./assets/ninotet/cabell-3.png') }, // negre
  { color: '#8a8a8a', imatge: require('./assets/ninotet/cabell-4.png') }, // gris
];

// Aparença inicial: pell número 1 i cabell número 0
const APARENCA_PER_DEFECTE = { pell: 1, cabell: 0 };

// Objectes que guanya el ninotet, en ordre. També és l'ordre en què es
// dibuixen: els de més avall de la llista queden per sobre.
// El cabell no té imatge fixa: depèn del color triat (es decideix al dibuixar).
const OBJECTES = [
  { nom: 'cabell', puntsNecessaris: 3, imatge: null },
  { nom: 'samarreta', puntsNecessaris: 6, imatge: require('./assets/ninotet/samarreta.png') },
  { nom: 'pantalons', puntsNecessaris: 10, imatge: require('./assets/ninotet/pantalons.png') },
  { nom: 'sabates', puntsNecessaris: 15, imatge: require('./assets/ninotet/sabates.png') },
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

// Component que dibuixa el ninotet segons els punts i l'aparença triada.
// Rep dades del component pare (App) com a props.
function Ninotet({ punts, aparenca, quanCanviaAparenca }) {
  // Aquest estat només el necessita el Ninotet, per això viu aquí i no a App
  const [editant, setEditant] = useState(false);

  const objectesGuanyats = OBJECTES.filter((objecte) => punts >= objecte.puntsNecessaris);
  // find retorna el primer objecte que encara no s'ha guanyat (o undefined si ja els té tots)
  const properObjecte = OBJECTES.find((objecte) => punts < objecte.puntsNecessaris);

  // Retorna la imatge d'un objecte (el cabell depèn del color triat)
  function imatgeDe(objecte) {
    if (objecte.nom === 'cabell') {
      return COLORS_DE_CABELL[aparenca.cabell].imatge;
    }
    return objecte.imatge;
  }

  return (
    <View style={styles.ninotetCaixa}>
      <View style={styles.ninotetFila}>
        {/* Les capes: totes a la mateixa posició, una sobre l'altra */}
        <View style={styles.ninotetCapes}>
          <Image source={TONS_DE_PELL[aparenca.pell].imatge} style={styles.capa} />
          <Image source={IMATGE_ULLS} style={styles.capa} />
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

// Retorna la data d'avui com a text "AAAA-MM-DD", per exemple "2026-12-15".
// Fem servir l'hora local del mòbil. (toISOString() faria servir l'hora UTC
// i, de nit, podria dir que ja és l'endemà.)
function dataDAvui() {
  const ara = new Date();
  const any = ara.getFullYear();
  const mes = String(ara.getMonth() + 1).padStart(2, '0'); // els mesos comencen a 0!
  const dia = String(ara.getDate()).padStart(2, '0');
  return `${any}-${mes}-${dia}`;
}

export default function App() {
  // useState guarda dades que poden canviar. Quan canvien, la pantalla es redibuixa.
  const [recordatoris, setRecordatoris] = useState([]);

  // Estat del formulari
  const [nouNom, setNouNom] = useState('');
  const [novaHora, setNovaHora] = useState(new Date()); // el rellotge treballa amb Date
  const [mostrarRellotge, setMostrarRellotge] = useState(false);

  // Historial de checks: per cada dia, la llista d'ids dels recordatoris fets.
  // Exemple: { "2026-12-15": ["1", "3"], "2026-12-16": ["1"] }
  const [completats, setCompletats] = useState({});

  // Com és el ninotet: { pell: número, cabell: número }
  const [aparenca, setAparenca] = useState(APARENCA_PER_DEFECTE);

  // Serà true quan haguem acabat de llegir les dades guardades
  const [dadesCarregades, setDadesCarregades] = useState(false);

  // --- Llegir les dades guardades (només un cop, en obrir l'app) ---
  // useEffect amb [] al final = "executa això només la primera vegada".
  useEffect(() => {
    // Llegir del mòbil triga una mica, per això és "async" i fem servir "await"
    async function carregarDades() {
      try {
        const textRecordatoris = await AsyncStorage.getItem(CLAU_RECORDATORIS);
        const textCompletats = await AsyncStorage.getItem(CLAU_COMPLETATS);
        const textAparenca = await AsyncStorage.getItem(CLAU_APARENCA);
        // Si és el primer cop que s'obre l'app, no hi ha res guardat (null)
        if (textRecordatoris !== null) {
          setRecordatoris(JSON.parse(textRecordatoris)); // text -> llista
        }
        if (textCompletats !== null) {
          setCompletats(JSON.parse(textCompletats)); // text -> objecte
        }
        if (textAparenca !== null) {
          setAparenca(JSON.parse(textAparenca));
        }
      } catch (error) {
        console.log('Error llegint les dades:', error);
      }
      setDadesCarregades(true);
    }
    carregarDades();
  }, []);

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

  // Valors calculats a partir de l'estat (no cal guardar-los a part)
  const avui = dataDAvui();
  const fetsAvui = completats[avui] || []; // si avui encara no hi ha res, llista buida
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

  // Es crida quan l'usuari tria una hora al rellotge
  function quanCanviaLaHora(event, horaTriada) {
    setNovaHora(horaTriada);
    // A Android el rellotge és una finestra que s'ha de tancar després de triar.
    // A iPhone és una roda que es queda oberta fins que prems "Fet".
    if (Platform.OS === 'android') {
      setMostrarRellotge(false);
    }
  }

  function afegirRecordatori() {
    const nomNet = nouNom.trim(); // treu espais del principi i del final
    if (nomNet === '') {
      return; // sense nom no afegim res
    }

    const recordatoriNou = {
      id: Date.now().toString(), // els mil·lisegons actuals: un número que no es repeteix
      nom: nomNet,
      hora: formatarHora(novaHora),
    };

    // Creem una llista NOVA amb els antics + el nou (no modifiquem l'antiga).
    // Així React s'adona que ha canviat i redibuixa.
    setRecordatoris([...recordatoris, recordatoriNou]);

    // Buidem el formulari
    setNouNom('');
    setMostrarRellotge(false);
  }

  return (
    <View style={styles.pantalla}>
      <View style={styles.capcalera}>
        <Text style={styles.titol}>Els meus hàbits</Text>
        <Text style={styles.punts}>⭐ {punts}</Text>
      </View>

      <Ninotet punts={punts} aparenca={aparenca} quanCanviaAparenca={setAparenca} />

      {/* --- Formulari per crear un recordatori --- */}
      <View style={styles.formulari}>
        <TextInput
          style={styles.campText}
          placeholder="Nom de l'hàbit"
          value={nouNom}
          onChangeText={setNouNom}
        />

        <View style={styles.filaBotons}>
          <Pressable
            style={styles.botoHora}
            onPress={() => setMostrarRellotge(!mostrarRellotge)}
          >
            <Text style={styles.textBotoHora}>
              {mostrarRellotge && Platform.OS === 'ios'
                ? 'Fet'
                : `🕒 ${formatarHora(novaHora)}`}
            </Text>
          </Pressable>

          <Pressable style={styles.botoAfegir} onPress={afegirRecordatori}>
            <Text style={styles.textBotoAfegir}>Afegir</Text>
          </Pressable>
        </View>

        {/* El rellotge només es dibuixa quan mostrarRellotge és true */}
        {mostrarRellotge && (
          <DateTimePicker
            value={novaHora}
            mode="time"
            is24Hour={true}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onValueChange={quanCanviaLaHora}
            onDismiss={() => setMostrarRellotge(false)}
          />
        )}
      </View>

      {/* --- Llista de recordatoris --- */}
      <FlatList
        data={recordatoris}
        keyExtractor={(recordatori) => recordatori.id}
        // Què es mostra quan la llista està buida
        ListEmptyComponent={
          dadesCarregades && (
            <Text style={styles.textBuit}>
              Encara no tens cap hàbit. Afegeix-ne un a dalt!
            </Text>
          )
        }
        renderItem={({ item }) => {
          const estaFet = fetsAvui.includes(item.id);
          return (
            // Tota la targeta és un botó: en tocar-la es marca o desmarca
            <Pressable style={styles.targeta} onPress={() => canviarCheck(item.id)}>
              <View style={[styles.cercle, estaFet && styles.cercleFet]}>
                {estaFet && <Text style={styles.check}>✓</Text>}
              </View>
              <Text style={[styles.nom, estaFet && styles.nomFet]}>{item.nom}</Text>
              <Text style={styles.hora}>{item.hora}</Text>
            </Pressable>
          );
        }}
      />

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingTop: 60, // espai perquè el títol no quedi sota la barra del mòbil
    paddingHorizontal: 20,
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
    gap: 10,
  },
  selectorTitol: {
    width: 60,
    fontSize: 16,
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
  campText: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
  },
  filaBotons: {
    flexDirection: 'row', // posa els dos botons un al costat de l'altre
    gap: 10,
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
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  textBotoAfegir: {
    color: '#fff',
    fontSize: 16,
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
  nom: {
    flex: 1, // ocupa l'espai del mig i empeny l'hora cap a la dreta
    fontSize: 18,
  },
  nomFet: {
    color: '#aaa',
    textDecorationLine: 'line-through', // ratllat
  },
  hora: {
    fontSize: 18,
    color: '#888',
  },
  textBuit: {
    textAlign: 'center',
    color: '#888',
    fontSize: 16,
    marginTop: 20,
  },
});
