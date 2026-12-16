// Tot el que té a veure amb les notificacions (avisos) de l'app.
// Fem servir notificacions LOCALS: les programa la mateixa app dins del mòbil,
// no cal cap servidor. Funcionen a Expo Go.

import * as Notifications from 'expo-notifications';
// clauDeData és a estadistiques.js: un sol lloc per al format de data de tota l'app
import { clauDeData } from './estadistiques';

// Identificador del "canal" d'Android on aniran els nostres avisos.
// (A Android, cada tipus de notificació va en un canal que l'usuari pot
// configurar des dels ajustos del mòbil: so, vibració, etc.)
export const CANAL_RECORDATORIS = 'recordatoris';

// Què ha de passar si arriba un avís mentre l'app està oberta.
// Sense això, els avisos no es mostren quan tens l'app en pantalla.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, // mostra el bàner a dalt de la pantalla
    shouldShowList: true, // i el deixa a la llista de notificacions
    shouldPlaySound: true, // a Android, sense so tampoc surt el bàner
    shouldSetBadge: false, // no posem números a la icona de l'app
  }),
});

// Quants dies endavant programem avisos, i quants avisos com a màxim
// (l'iPhone no en deixa tenir més de 64 programats alhora).
const DIES_A_PROGRAMAR = 7;
const MAXIM_AVISOS = 60;


// Retorna un Date del dia indicat a l'hora "HH:MM"
function dataAmbHora(dia, textHora) {
  const [hores, minuts] = textHora.split(':');
  const resultat = new Date(dia);
  resultat.setHours(Number(hores), Number(minuts), 0, 0);
  return resultat;
}

// Calcula la llista d'avisos dels propers dies. No programa res: només calcula.
// Rep els hàbits ja "complets" (amb dies i avis sempre presents) i l'historial de checks.
// Retorna: [{ data: Date, titol: '⏰ Llegir', text: '...' }, ...], ordenats per data.
export function calcularAvisos(recordatoris, completats) {
  const ara = new Date();
  const avisos = [];

  // Recorrem avui i els dies següents
  for (let numeroDia = 0; numeroDia < DIES_A_PROGRAMAR; numeroDia++) {
    const dia = new Date(ara);
    dia.setDate(ara.getDate() + numeroDia); // si passa de final de mes, JavaScript ho arregla sol
    const fetsAquellDia = completats[clauDeData(dia)] || [];

    for (const recordatori of recordatoris) {
      // Saltem els que no tenen avís, els que no toquen aquell dia i els ja fets
      if (!recordatori.avis) continue;
      if (!recordatori.dies.includes(dia.getDay())) continue;
      if (fetsAquellDia.includes(recordatori.id)) continue;

      // Avís d'inici
      const inici = dataAmbHora(dia, recordatori.hora);
      avisos.push({
        data: inici,
        titol: `⏰ ${recordatori.nom}`,
        text: recordatori.horaFi ? `Tens fins a les ${recordatori.horaFi}` : "És l'hora!",
      });

      // Avís de final (només si té rang)
      if (recordatori.horaFi) {
        const fi = dataAmbHora(dia, recordatori.horaFi);
        // Si la fi és abans de l'inici (ex: 22:00 – 01:00), és l'endemà
        if (fi <= inici) {
          fi.setDate(fi.getDate() + 1);
        }
        avisos.push({
          data: fi,
          titol: `⌛ ${recordatori.nom}`,
          text: "S'acaba el temps i encara no l'has marcat.",
        });
      }
    }
  }

  return avisos
    .filter((avis) => avis.data > ara) // només els que encara han de sonar
    .sort((a, b) => a.data - b.data) // del més proper al més llunyà
    .slice(0, MAXIM_AVISOS); // com a molt, els 60 primers
}

// "Fila d'espera": cada programació espera que acabi l'anterior.
// Així, si marques diversos hàbits molt seguit, no se'n fan dues alhora
// (una podria esborrar avisos mentre l'altra els crea).
let filaDEspera = Promise.resolve();

// Esborra tots els avisos programats i programa els de la llista
export function programarAvisos(avisos) {
  filaDEspera = filaDEspera.then(() => programarAra(avisos));
  return filaDEspera;
}

async function programarAra(avisos) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    for (const avis of avisos) {
      const trigger = {
        type: Notifications.SchedulableTriggerInputTypes.DATE, // un sol cop, en aquesta data
        date: avis.data,
      };
      if (canalCreat) {
        trigger.channelId = CANAL_RECORDATORIS;
      }
      await Notifications.scheduleNotificationAsync({
        content: { title: avis.titol, body: avis.text },
        trigger: trigger,
      });
    }

    // Missatge al terminal per comprovar que tot va bé
    if (avisos.length > 0) {
      const primer = avisos[0];
      console.log(
        `Avisos programats: ${avisos.length}. El proper: "${primer.titol}" el ${primer.data.toLocaleString('ca')}`
      );
    } else {
      console.log('Avisos programats: 0');
    }
  } catch (error) {
    console.log('Error programant els avisos:', error);
  }
}

// Serà true si hem pogut crear el canal. Si no, els avisos aniran al canal
// per defecte que crea Expo ("Miscellaneous").
export let canalCreat = false;

// Prepara les notificacions: crea el canal d'Android i demana permís.
// Retorna true si tenim permís per enviar avisos, false si no.
export async function prepararNotificacions() {
  // 1. Crear el canal d'Android. A iPhone aquesta funció no fa res.
  //    Va en un try/catch propi: a Expo Go (Android) pot fallar per un error intern
  //    d'Expo Go, i no volem que això impedeixi demanar el permís.
  try {
    await Notifications.setNotificationChannelAsync(CANAL_RECORDATORIS, {
      name: "Recordatoris d'hàbits",
      importance: Notifications.AndroidImportance.HIGH, // HIGH = surt com a bàner
    });
    canalCreat = true;
  } catch (error) {
    console.log("No s'ha pogut crear el canal (es farà servir el per defecte):", error.message);
  }

  try {
    // 2. Mirar si ja tenim permís
    const permisActual = await Notifications.getPermissionsAsync();
    if (permisActual.granted) {
      return true;
    }

    // 3. Si no en tenim, el demanem (surt la finestra del mòbil).
    //    Si l'usuari ja l'havia rebutjat, el mòbil pot no tornar-la a mostrar.
    const permisNou = await Notifications.requestPermissionsAsync();
    return permisNou.granted;
  } catch (error) {
    console.log('Error demanant el permís de notificacions:', error);
    return false;
  }
}
