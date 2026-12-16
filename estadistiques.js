// Càlculs sobre l'historial de checks (sense res de pantalla).
// Els fan servir el calendari, les notificacions i, més endavant, els gràfics.
// Com que són funcions "pures" (reben dades i en retornen), es poden provar a l'ordinador.

// Converteix una data en el text "AAAA-MM-DD" (ex: "2026-12-16").
// És la "clau" que fem servir a l'historial de checks (completats).
// TOTA l'app fa servir AQUESTA funció, perquè el format sigui idèntic a tot arreu.
// Fem servir l'hora local del mòbil (toISOString() faria servir l'hora UTC
// i, de nit, podria dir que ja és l'endemà).
export function clauDeData(data) {
  const any = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0'); // els mesos comencen a 0!
  const dia = String(data.getDate()).padStart(2, '0');
  return `${any}-${mes}-${dia}`;
}

// El dia en què es va crear un hàbit, com a text "AAAA-MM-DD".
// L'id és el moment de creació en mil·lisegons (Date.now()), així que el podem convertir en data.
// Si l'id no és un número (no hauria de passar), fem com si existís des de sempre.
function clauDeCreacio(recordatori) {
  const milisegons = Number(recordatori.id);
  if (Number.isNaN(milisegons)) {
    return '0000-00-00';
  }
  return clauDeData(new Date(milisegons));
}

// Els hàbits que tocava fer un dia: ja estaven creats i toquen aquell dia de la setmana.
// Rep els hàbits "complets" (amb "dies" sempre present).
export function habitsQueTocaven(recordatoris, data) {
  const clau = clauDeData(data);
  return recordatoris.filter(
    (recordatori) =>
      clauDeCreacio(recordatori) <= clau && // els textos "AAAA-MM-DD" es poden comparar directament
      recordatori.dies.includes(data.getDay())
  );
}

// Quina part dels hàbits d'un dia es van complir: un número de 0 a 1 (0.5 = la meitat).
// Retorna null si aquell dia no hi ha res a comptar (dia futur o sense hàbits).
export function percentatgeDelDia(recordatoris, completats, data) {
  const clau = clauDeData(data);
  if (clau > clauDeData(new Date())) {
    return null; // dia futur
  }
  const queTocaven = habitsQueTocaven(recordatoris, data);
  if (queTocaven.length === 0) {
    return null;
  }
  const fetsAquellDia = completats[clau] || [];
  const fets = queTocaven.filter((recordatori) => fetsAquellDia.includes(recordatori.id));
  return fets.length / queTocaven.length;
}

// Les caselles d'un mes per a una quadrícula que comença en dilluns.
// Retorna una llista amb null per a les caselles buides del principi i un Date per a cada dia.
// Ex: si el dia 1 és dimecres -> [null, null, Date(1), Date(2), ...]
export function casellesDelMes(any, mes) {
  const primerDia = new Date(any, mes, 1);
  // getDay(): diumenge = 0. Volem dilluns = 0, ..., diumenge = 6.
  const buidesAlPrincipi = (primerDia.getDay() + 6) % 7;
  // El dia 0 del mes següent és l'últim dia d'aquest mes
  const diesDelMes = new Date(any, mes + 1, 0).getDate();

  const caselles = [];
  for (let i = 0; i < buidesAlPrincipi; i++) {
    caselles.push(null);
  }
  for (let dia = 1; dia <= diesDelMes; dia++) {
    caselles.push(new Date(any, mes, dia));
  }
  return caselles;
}
