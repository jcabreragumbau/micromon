// Casetas de ruta (gates, como en la 4.ª generación): un edificio en la salida del pueblo con un interior que se
// cruza de lado a lado. Resuelven dos cosas: la salida deja de ser un hueco en los árboles (se ve adónde se va) y
// el sentido de la marcha cuadra con la ruta (recta si la ruta sigue en la misma dirección, en L si gira).
// Solo se usan en la V2 y en las ediciones; la V1 no cambia.
import { MAPS, visitante } from "./maps";
import { MapBuilder, type MapDef } from "./builder";

/** Forma del cruce: recta horizontal (oeste↔este), recta vertical (sur↔norte) o en L (entra por el sur, sale al este). */
export type Forma = "ho" | "ve" | "L";
/** Lado del mapa por el que se sale. */
export type Lado = "n" | "s" | "e" | "o";

const FRASES = [
  "Esta caseta la levantaron para que la gente no cruzara el bosque a ciegas.",
  "¿Vas de ruta? Lleva el equipo curado: ahí fuera hay Microos salvajes.",
  "Desde la ventana se ven los campos. Algunos días se llenan de esporas.",
  "Las casetas marcan dónde acaba la ciudad y empieza el campo.",
  "Si llueve, aquí se puede esperar a que escampe.",
];

/** Vigilante del mostrador y un paseante, con frases propias de cada caseta. */
function gente(id: string): MapDef["npcs"] {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [
    { id: `${id}-guarda`, x: 0, y: 0, sprite: "npc04", dir: 0, talk: FRASES[h % FRASES.length] },
    { id: `${id}-visita`, x: 0, y: 0, sprite: visitante(id), move: "girar", talk: FRASES[(h + 2) % FRASES.length] },
  ];
}

/** Interior de la caseta. Deja dos alfombras (las dos puertas) y devuelve sus casillas. */
export function interior(id: string, nombre: string, forma: Forma): { def: MapDef; a: [number, number]; b: [number, number] } {
  const [W, H] = forma === "ho" ? [11, 8] : [9, 9];
  const m = new MapBuilder(id, nombre, W, H, "L", "interior", false);
  m.fill(0, 0, W, 1, "w").fill(0, 1, W, 1, "W");
  const [g1, g2] = gente(id);
  let a: [number, number], b: [number, number];
  if (forma === "ho") {
    // mostrador arriba en el centro; las puertas, en las dos paredes laterales
    m.fill(4, 2, 3, 1, "c").set(0, 2, "n").set(W - 1, 2, "n");
    a = [0, 5]; b = [W - 1, 5];
    m.set(a[0], a[1], "a").set(b[0], b[1], "a").set(a[0], a[1] + 1, "a").set(b[0], b[1] + 1, "a");
    g1.x = 5; g1.y = 1; g2.x = 8; g2.y = 3;   // el paseante, fuera del pasillo de las puertas
  } else if (forma === "ve") {
    // pasillo de sur a norte: hueco en la pared del fondo y alfombra abajo
    m.set(4, 0, "a").set(4, 1, "a").fill(1, 2, 3, 1, "c").set(W - 1, 2, "n").set(0, 4, "n");
    a = [4, H - 1]; b = [4, 0];
    m.set(a[0], a[1], "a");
    g1.x = 2; g1.y = 1; g2.x = 6; g2.y = 5;   // el pasillo va por la columna 4
  } else {
    // en L: entra por el sur y sale al este
    m.fill(1, 2, 3, 1, "c").set(0, 5, "n");
    a = [4, H - 1]; b = [W - 1, 5];
    m.set(a[0], a[1], "a").set(b[0], b[1], "a").set(b[0], b[1] + 1, "a");
    g1.x = 2; g1.y = 1; g2.x = 6; g2.y = 3;   // fuera del codo (columna 4 y fila 5)
  }
  m.npc(g1); m.npc(g2);
  return { def: m.done(), a, b };
}

/** Una caseta colocada en un pueblo: su ruta, el lado por el que se sale y la casilla de su puerta. */
export interface Caseta { ruta: string; lado: Lado; x: number; y: number }

/** Dibuja la caseta en el borde del pueblo, con la puerta en (dx, dy) al final de la calle: la mitad del edificio
 *  queda fuera del mapa y a los lados se cierra con árboles, así que la salida se ve de lejos. */
export function ponerCaseta(b: MapBuilder, ruta: string, lado: Lado, dx: number, dy: number): Caseta {
  const vertical = lado === "n" || lado === "s";
  const sprite = vertical ? "v2_gate_v" : "v2_gate_h";
  const [w, h] = vertical ? [6, 8] : [7, 7];
  const col = vertical ? 2 : lado === "e" ? 0 : w - 1;          // la puerta mira a la calle
  const x = dx - col, y = dy - h + 1;
  // primero los árboles de los lados (la caseta cierra el paso y lo que se ve a su alrededor es bosque); los
  // rectángulos de árboles van en casillas pares, así que se empieza por debajo de la puerta para no taparla
  const par = (v: number) => v + (v % 2);
  if (vertical) { b.trees(x - 2, 0, 2, dy + 1); b.trees(x + w, 0, 2, dy + 1); }
  else { b.trees(Math.max(0, x), par(dy + 1), w, 2); b.trees(Math.max(0, x), y - 2, w, 2); }
  // después la planta: así el edificio gana a cualquier árbol que haya caído encima
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) b.set(i, j, "@bloque");
  (b.def.props ??= []).push({ sprite, x, y, w, h, door: col });
  b.set(dx, dy, "@puerta_hd");
  if (vertical) (b.def.doors ??= []).push({ x: dx, y: dy, to: `caseta-${ruta}-${b.def.id}` });
  b.warp({ x: dx, y: dy, to: `caseta-${ruta}-${b.def.id}`, tx: 0, ty: 0, dir: vertical ? 1 : lado === "e" ? 3 : 2 });
  return { ruta, lado, x: dx, y: dy };
}

/** Crea el interior de cada caseta y mete el cruce entre el pueblo y la ruta. */
export function enlazarCasetas(ciudad: MapDef, casetas: Caseta[]) {
  for (const c of casetas) {
    const ruta = MAPS[c.ruta];
    if (!ruta) continue;
    const borde = ruta.warps.find((w) => w.to === ciudad.id);
    if (!borde) continue;
    // la caseta cruza recta si el jugador sigue en la misma dirección; en L si la ruta gira
    const saleRuta: Lado = borde.x === 0 ? "o" : borde.x + (borde.w ?? 1) - 1 === ruta.w - 1 ? "e" : borde.y === 0 ? "n" : "s";
    const sigue = (c.lado === "e" && saleRuta === "o") || (c.lado === "o" && saleRuta === "e")
      || (c.lado === "n" && saleRuta === "s") || (c.lado === "s" && saleRuta === "n");
    const forma: Forma = sigue ? (c.lado === "n" || c.lado === "s" ? "ve" : "ho") : "L";
    const id = `caseta-${c.ruta}-${ciudad.id}`;
    const { def, a, b } = interior(id, `Caseta de ${ruta.name}`, forma);
    // puerta del pueblo (a) y puerta de la ruta (b); en la horizontal, la del pueblo va en el lado que toca
    const [pueblo, campo] = forma === "ho" && c.lado === "o" ? [b, a] : [a, b];
    const alto = forma === "ho" || (forma === "L" && campo === b) ? 2 : 1;
    // se sale de la caseta por donde se entró: debajo de la puerta si es vertical, al lado si es de costado
    const vuelta: [number, number] = c.lado === "e" ? [c.x - 1, c.y] : c.lado === "o" ? [c.x + 1, c.y] : [c.x, c.y + 1];
    def.warps.push({ x: pueblo[0], y: pueblo[1], h: forma === "ho" ? 2 : 1, to: ciudad.id, tx: vuelta[0], ty: vuelta[1], dir: c.lado === "e" ? 2 : c.lado === "o" ? 3 : 0 });
    const dentro: [number, number] = borde.x === 0 ? [1, borde.y] : borde.x + (borde.w ?? 1) - 1 === ruta.w - 1 ? [ruta.w - 2, borde.y]
      : borde.y === 0 ? [borde.x, 1] : [borde.x, ruta.h - 2];
    def.warps.push({ x: campo[0], y: campo[1], h: alto, to: c.ruta, tx: dentro[0], ty: dentro[1], dir: borde.x === 0 ? 3 : borde.x > 0 && borde.x + (borde.w ?? 1) - 1 === ruta.w - 1 ? 2 : borde.y === 0 ? 0 : 1 });
    MAPS[id] = def;
    // la ruta ya no lleva al pueblo, sino a la caseta
    borde.to = id; borde.tx = campo[0]; borde.ty = campo[1]; delete borde.keep;
    // la salida del pueblo (el warp de la puerta) apunta a la casilla de la caseta
    const puerta = ciudad.warps.find((w) => w.to === id);
    if (puerta) { puerta.tx = pueblo[0]; puerta.ty = pueblo[1]; }
  }
}
