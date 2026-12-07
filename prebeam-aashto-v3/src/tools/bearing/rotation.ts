/**
 * Rotación del extremo de una viga simplemente apoyada (rad) para alimentar el diseño del apoyo.
 * Unidades: L en ft; E en ksi; I en in⁴; cargas en kip.
 * Convención: rotación positiva = giro hacia abajo del extremo (la que levanta el borde opuesto del apoyo).
 */

/** θ en el apoyo izquierdo por una carga puntual P a distancia a del apoyo (pulgadas) */
export const thetaPoint = (P: number, a: number, Lin: number, E: number, I: number) => {
  const b = Lin - a;
  if (a < 0 || b < 0) return 0;
  return (P * a * b * (Lin + b)) / (6 * E * I * Lin);
};

/** θ por carga uniforme w (kip/ft) */
export const thetaUniform = (w: number, Lft: number, E: number, I: number) => {
  const Lin = Lft * 12;
  return ((w / 12) * Lin ** 3) / (24 * E * I);
};

/** θ por una carga puntual a mitad de luz */
export const thetaMidPoint = (P: number, Lft: number, E: number, I: number) => {
  const Lin = Lft * 12;
  return (P * Lin * Lin) / (16 * E * I);
};

interface Axle {
  P: number;
  d: number;
}
const truckConfigs = (v: number): Axle[][] => [
  [{ P: 32, d: 0 }, { P: 32, d: v }, { P: 8, d: v + 14 }],
  [{ P: 8, d: 0 }, { P: 32, d: 14 }, { P: 32, d: 14 + v }],
];
const TANDEM: Axle[] = [{ P: 25, d: 0 }, { P: 25, d: 4 }];

function scanMax(configs: Axle[][], Lft: number, E: number, I: number): number {
  const Lin = Lft * 12;
  const steps = 800;
  let best = 0;
  for (const axles of configs) {
    const span = axles[axles.length - 1].d * 12;
    for (let k = 0; k <= steps; k++) {
      const q = -span + ((Lin + span) * k) / steps; // posición del primer eje (in)
      let s = 0;
      for (const ax of axles) s += thetaPoint(ax.P, q + ax.d * 12, Lin, E, I);
      if (s > best) best = s;
    }
  }
  return best;
}

export interface LiveRotation {
  truck: number;
  tandem: number;
  lane: number;
  theta: number;
  governs: string;
}

/**
 * Rotación máxima de extremo por HL-93: df·[ (1+IM)·máx(camión, tándem) + carril ].
 * df = factor de distribución (usar el de deflexión/rotación de la viga: m·NL/Nb) y I = inercia compuesta.
 */
export function liveEndRotationHL93(p: { L: number; E: number; I: number; IM: number; df: number }): LiveRotation {
  const trucks = [14, 16, 18, 20, 22, 24, 26, 28, 30].flatMap((v) => truckConfigs(v));
  const truck = scanMax(trucks, p.L, p.E, p.I);
  const tandem = scanMax([TANDEM], p.L, p.E, p.I);
  const lane = thetaUniform(0.64, p.L, p.E, p.I);
  const im = 1 + p.IM / 100;
  const veh = Math.max(truck, tandem);
  return { truck, tandem, lane, theta: p.df * (im * veh + lane), governs: truck >= tandem ? "camión + carril" : "tándem + carril" };
}
