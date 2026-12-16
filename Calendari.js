// Pantalla del calendari: mostra un mes en quadrícula i pinta cada dia
// segons quina part dels hàbits es va complir.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { casellesDelMes, clauDeData, habitsQueTocaven, percentatgeDelDia } from './estadistiques';

const NOMS_DELS_MESOS = [
  'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny',
  'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre',
];
const DIES_CAPCALERA = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'];

// Per al títol del detall d'un dia ("Dimecres 16 de desembre").
// L'ordre és el de getDay(): diumenge = 0.
const NOMS_DELS_DIES = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
// En català, "de" davant de vocal es converteix en "d'": d'abril, d'agost, d'octubre
const MESOS_AMB_DE = [
  'de gener', 'de febrer', 'de març', "d'abril", 'de maig', 'de juny',
  'de juliol', "d'agost", 'de setembre', "d'octubre", 'de novembre', 'de desembre',
];

// "Dimecres 16 de desembre"
function textDelDia(data) {
  return `${NOMS_DELS_DIES[data.getDay()]} ${data.getDate()} ${MESOS_AMB_DE[data.getMonth()]}`;
}

// Colors segons la part complerta. També es fan servir a la llegenda.
const COLOR_RES = '#e4e4e4'; // 0 %
const COLOR_POC = '#d6d0fa'; // fins al 50 %
const COLOR_FORCA = '#a29bfe'; // fins al 99 %
const COLOR_TOT = '#6c5ce7'; // 100 %

// Tria el color d'una casella. null = no hi ha res a comptar (casella en blanc).
function colorPerPercentatge(percentatge) {
  if (percentatge === null) return 'transparent';
  if (percentatge === 0) return COLOR_RES;
  if (percentatge <= 0.5) return COLOR_POC;
  if (percentatge < 1) return COLOR_FORCA;
  return COLOR_TOT;
}

// Rep de l'App:
// - recordatoris: la llista d'hàbits "complets" (sempre amb "dies")
// - completats: l'historial de checks { "2026-12-16": ["id1", "id2"], ... }
export default function Calendari({ recordatoris, completats }) {
  // Quin mes estem mirant. Guardem el dia 1 d'aquell mes; comencem pel mes actual.
  const avui = new Date();
  const [mesVisible, setMesVisible] = useState(new Date(avui.getFullYear(), avui.getMonth(), 1));

  // Filtre: null = tots els hàbits; si no, l'id de l'hàbit triat
  const [idFiltrat, setIdFiltrat] = useState(null);
  // Busquem l'hàbit triat. Si s'ha esborrat, find dona undefined i tornem a "Tots".
  const habitFiltrat = recordatoris.find((recordatori) => recordatori.id === idFiltrat);
  // Els hàbits que compten per pintar el calendari: tots, o només el triat.
  // Amb un sol hàbit, percentatgeDelDia dona 1 (fet), 0 (no fet) o null (no tocava).
  const habitsQueCompten = habitFiltrat ? [habitFiltrat] : recordatoris;

  // El dia que s'ha tocat per veure'n el detall (un Date), o null si cap
  const [diaTriat, setDiaTriat] = useState(null);

  // Toca un dia: el tria, o l'amaga si ja estava triat
  function tocarDia(data) {
    if (diaTriat !== null && clauDeData(diaTriat) === clauDeData(data)) {
      setDiaTriat(null);
    } else {
      setDiaTriat(data);
    }
  }

  const any = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const caselles = casellesDelMes(any, mes);
  const clauDAvui = clauDeData(avui);

  // Canvia de mes. "quantitat" és -1 (anterior) o +1 (següent).
  // new Date(any, 12, 1) passa sol al gener de l'any següent: JavaScript ho arregla.
  function canviarMes(quantitat) {
    setMesVisible(new Date(any, mes + quantitat, 1));
    setDiaTriat(null); // el dia triat era de l'altre mes: l'amaguem
  }

  // Els hàbits que tocaven el dia triat, per a la llista del detall
  const habitsDelDiaTriat = diaTriat ? habitsQueTocaven(habitsQueCompten, diaTriat) : [];
  const fetsDelDiaTriat = diaTriat ? completats[clauDeData(diaTriat)] || [] : [];

  return (
    // Tota la pantalla del calendari es pot lliscar amunt i avall (per si no hi cap)
    <ScrollView contentContainerStyle={styles.pantallaContingut}>
      <View style={styles.caixa}>
        {/* Filtre: [Tots] [Llegir] [Aigua]... Es pot lliscar cap als costats si no hi cap. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtre}
          contentContainerStyle={styles.filtreContingut}
        >
          <BotoFiltre text="Tots" triat={!habitFiltrat} quanEsPrem={() => setIdFiltrat(null)} />
          {recordatoris.map((recordatori) => (
            <BotoFiltre
              key={recordatori.id}
              text={recordatori.nom}
              triat={habitFiltrat?.id === recordatori.id}
              quanEsPrem={() => setIdFiltrat(recordatori.id)}
            />
          ))}
        </ScrollView>

        {/* Capçalera: ‹ Desembre 2026 › */}
        <View style={styles.filaMes}>
          <Pressable style={styles.botoMes} onPress={() => canviarMes(-1)}>
            <Text style={styles.textBotoMes}>‹</Text>
          </Pressable>
          <Text style={styles.textMes}>
            {NOMS_DELS_MESOS[mes]} {any}
          </Text>
          <Pressable style={styles.botoMes} onPress={() => canviarMes(1)}>
            <Text style={styles.textBotoMes}>›</Text>
          </Pressable>
        </View>

        {/* Noms dels dies de la setmana */}
        <View style={styles.quadricula}>
          {DIES_CAPCALERA.map((nomDia) => (
            <View key={nomDia} style={styles.casella}>
              <Text style={styles.textCapcalera}>{nomDia}</Text>
            </View>
          ))}
        </View>

        {/* Els dies del mes. flexWrap fa que, cada 7 caselles, salti a la fila següent. */}
        <View style={styles.quadricula}>
          {caselles.map((data, posicio) => {
            if (data === null) {
              // Casella buida abans del dia 1
              return <View key={`buida-${posicio}`} style={styles.casella} />;
            }
            const percentatge = percentatgeDelDia(habitsQueCompten, completats, data);
            const esAvui = clauDeData(data) === clauDAvui;
            const esTriat = diaTriat !== null && clauDeData(diaTriat) === clauDeData(data);
            return (
              // Només es pot tocar si hi ha alguna cosa a ensenyar (percentatge no és null)
              <Pressable
                key={clauDeData(data)}
                style={styles.casella}
                onPress={percentatge !== null ? () => tocarDia(data) : undefined}
              >
                <View
                  style={[
                    styles.cercleDia,
                    { backgroundColor: colorPerPercentatge(percentatge) },
                    esAvui && styles.cercleAvui,
                    esTriat && styles.cercleTriat, // va després: si és avui i triat, guanya el lila
                  ]}
                >
                  <Text
                    style={[
                      styles.textDia,
                      percentatge === 1 && styles.textDiaComplet, // blanc sobre lila fosc
                    ]}
                  >
                    {data.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Llegenda dels colors: canvia segons si mirem tots els hàbits o només un */}
        {habitFiltrat ? (
          <View style={styles.llegenda}>
            <ElementLlegenda color={COLOR_TOT} text="Fet" />
            <ElementLlegenda color={COLOR_RES} text="No fet" />
          </View>
        ) : (
          <View style={styles.llegenda}>
            <ElementLlegenda color={COLOR_RES} text="0 %" />
            <ElementLlegenda color={COLOR_POC} text="≤ 50 %" />
            <ElementLlegenda color={COLOR_FORCA} text="< 100 %" />
            <ElementLlegenda color={COLOR_TOT} text="100 %" />
          </View>
        )}
      </View>

      {/* Detall del dia triat: només surt si n'hi ha un */}
      {diaTriat && (
        <View style={styles.caixaDetall}>
          <Text style={styles.titolDetall}>{textDelDia(diaTriat)}</Text>
          {/* Pot passar si filtres per un hàbit que aquell dia no tocava */}
          {habitsDelDiaTriat.length === 0 && (
            <Text style={styles.nomNoFet}>Aquest dia no tocava cap hàbit.</Text>
          )}
          {habitsDelDiaTriat.map((recordatori) => {
            const fet = fetsDelDiaTriat.includes(recordatori.id);
            return (
              <View key={recordatori.id} style={styles.filaDetall}>
                <Text style={[styles.marcaDetall, fet ? styles.marcaFet : styles.marcaNoFet]}>
                  {fet ? '✓' : '✗'}
                </Text>
                <Text style={[styles.nomDetall, !fet && styles.nomNoFet]}>{recordatori.nom}</Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

// Un botó del filtre. Si està triat, es pinta en lila.
function BotoFiltre({ text, triat, quanEsPrem }) {
  return (
    <Pressable style={[styles.botoFiltre, triat && styles.botoFiltreTriat]} onPress={quanEsPrem}>
      <Text style={[styles.textBotoFiltre, triat && styles.textBotoFiltreTriat]}>{text}</Text>
    </Pressable>
  );
}

// Un quadradet de color amb el seu text, per a la llegenda
function ElementLlegenda({ color, text }) {
  return (
    <View style={styles.elementLlegenda}>
      <View style={[styles.quadratLlegenda, { backgroundColor: color }]} />
      <Text style={styles.textLlegenda}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantallaContingut: {
    gap: 12,
    paddingBottom: 20, // una mica d'aire al final de tot
  },
  caixa: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
  },
  filtre: {
    marginBottom: 12,
    flexGrow: 0, // que el ScrollView no s'estiri i ocupi només l'alçada dels botons
  },
  filtreContingut: {
    gap: 8,
  },
  botoFiltre: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  botoFiltreTriat: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  textBotoFiltre: {
    color: '#555',
  },
  textBotoFiltreTriat: {
    color: '#fff',
    fontWeight: 'bold',
  },
  filaMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  botoMes: {
    width: 40,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBotoMes: {
    fontSize: 24,
    lineHeight: 26,
    color: '#6c5ce7',
  },
  textMes: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  quadricula: {
    flexDirection: 'row',
    flexWrap: 'wrap', // quan no hi caben més caselles, passa a la fila següent
  },
  casella: {
    width: `${100 / 7}%`, // 7 caselles per fila
    aspectRatio: 1, // quadrada: tan alta com ampla
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCapcalera: {
    color: '#888',
    fontWeight: 'bold',
  },
  cercleDia: {
    width: '85%',
    height: '85%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cercleAvui: {
    borderWidth: 2,
    borderColor: '#333',
  },
  cercleTriat: {
    borderWidth: 3,
    borderColor: '#6c5ce7',
  },
  caixaDetall: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  titolDetall: {
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  filaDetall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  marcaDetall: {
    fontSize: 18,
    fontWeight: 'bold',
    width: 20,
    textAlign: 'center',
  },
  marcaFet: {
    color: '#6c5ce7',
  },
  marcaNoFet: {
    color: '#bbb',
  },
  nomDetall: {
    fontSize: 16,
  },
  nomNoFet: {
    color: '#999',
  },
  textDia: {
    fontSize: 15,
    color: '#333',
  },
  textDiaComplet: {
    color: '#fff',
    fontWeight: 'bold',
  },
  llegenda: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 12,
  },
  elementLlegenda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quadratLlegenda: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  textLlegenda: {
    fontSize: 12,
    color: '#888',
  },
});
