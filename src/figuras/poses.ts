/**
 * Posturas de cada ejercicio: «a» es la posición inicial y «b», la final. La figura anima de una a otra.
 * Si «b» falta, la figura es estática (ejercicios de aguantar, como la plancha).
 * Convención de ángulos y medidas en dibujo.ts. Para revisarlas todas: npm run figuras.
 */
import type { FormaPesa, Pose } from './dibujo.ts'

export interface Figura {
  a: Pose
  b?: Pose
  /** Postura que se ve en las miniaturas (por defecto, «b» si existe) */
  miniatura?: 'a' | 'b'
}

/** De pie, brazos relajados: base para muchas posturas */
const DE_PIE: Pose = {
  cadera: [96, 106],
  tronco: 180,
  brazoC: [0, 0],
  brazoL: [0, 0],
  piernaC: [0, 0],
  piernaL: [0, 0],
}

/** De pie con la pesa sujeta con las dos manos delante del pecho (agarre «goblet»): codos abajo, antebrazos casi verticales */
const GOBLET: Pose = {
  ...DE_PIE,
  brazoC: [15, 164],
  brazoL: [15, 164],
  pesa: { mano: 'ambas', angulo: 0 },
}

/** Manos en la cadera, con los codos hacia atrás (con el tronco vertical) */
const MANOS_EN_CADERA: [number, number] = [-25, 35]

/**
 * Tumbado boca arriba sobre la esterilla, con la cabeza a la izquierda, rodillas dobladas y pies apoyados.
 * Los brazos quedan en el suelo a lo largo del cuerpo.
 */
const BOCA_ARRIBA: Pose = {
  cadera: [96, 180],
  tronco: -90,
  cabeza: -105,
  brazoC: [88, 90],
  brazoL: [86, 90],
  piernaC: [135, 31],
  piernaL: [138, 27],
  esterilla: true,
}

/** Puente de glúteo arriba: hombros en el suelo y hombros, cadera y rodillas en línea */
const PUENTE_ARRIBA: Pose = {
  ...BOCA_ARRIBA,
  cadera: [95, 162],
  tronco: -70,
  piernaC: [111, 18],
  piernaL: [113, 15],
}

/** Plancha alta: brazos rectos con las manos bajo los hombros y el cuerpo en línea sobre las puntas de los pies */
const PLANCHA_ALTA: Pose = {
  cadera: [96, 147],
  tronco: 110,
  cabeza: 104,
  brazoC: [0, 0],
  brazoL: [-2, -2],
  piernaC: [-70, -70, 34],
  piernaL: [-70, -70, 34],
  esterilla: true,
}

/** A cuatro patas: manos bajo los hombros, rodillas bajo la cadera y espalda casi plana */
const CUATRO_PATAS: Pose = {
  cadera: [92, 140],
  tronco: 101,
  cabeza: 98,
  brazoC: [0, 0],
  brazoL: [2, 2],
  piernaC: [0, -90, -90],
  piernaL: [0, -90, -90],
  esterilla: true,
}

/** Remo a una mano sin banco: pierna lejana atrás, cadera flexionada, mano lejana en el muslo y la pesa colgando */
const REMO: Pose = {
  cadera: [88, 120],
  tronco: 120,
  cabeza: 110,
  brazoC: [0, 0],
  brazoL: [-44, 4],
  piernaC: [49, -6],
  piernaL: [-32, -40],
  pesa: { mano: 'C', angulo: 0 },
}

/** Swing atrás: bisagra con las rodillas sueltas, antebrazos entre los muslos y la pesa detrás de las rodillas */
const SWING_ATRAS: Pose = {
  cadera: [72, 122],
  tronco: 115,
  cabeza: 108,
  brazoC: [-39, -39],
  brazoL: [-41, -41],
  piernaC: [52, -9],
  piernaL: [51, -14],
  pesa: { mano: 'ambas', angulo: -80 },
}

/** Zancada hacia atrás abajo: pierna de delante con la espinilla vertical y rodilla de atrás cerca del suelo */
const ZANCADA_ABAJO: Pick<Pose, 'cadera' | 'piernaC' | 'piernaL'> = {
  cadera: [80, 136],
  piernaC: [76, -1],
  piernaL: [-10, -90, 60],
}

export const FIGURAS: Record<string, Figura> = {
  // ---------------------------------------------------------------- Pesa rusa
  'peso-muerto': {
    // Abajo: cadera atrás, espalda recta inclinada y la pesa en el suelo entre los pies
    a: {
      cadera: [67, 131],
      tronco: 110,
      cabeza: 100,
      brazoC: [-10, -10],
      brazoL: [-12, -12],
      piernaC: [67, -9],
      piernaL: [66, -15],
      pesa: { mano: 'ambas', angulo: 0 },
    },
    b: { ...DE_PIE, brazoC: [6, 6], brazoL: [4, 4], pesa: { mano: 'ambas', angulo: 0 } },
    miniatura: 'a',
  },
  'sentadilla-goblet': {
    a: GOBLET,
    b: {
      ...GOBLET,
      cadera: [68, 143],
      tronco: 160,
      cabeza: 172,
      brazoC: [-5, 144],
      brazoL: [-5, 144],
      piernaC: [83, -18],
      piernaL: [81, -24],
    },
  },
  remo: {
    // Brazo estirado con la pesa y, arriba, codo hacia atrás y arriba con la pesa junto a la cadera
    a: REMO,
    b: { ...REMO, brazoC: [-100, 0] },
  },
  'puente-pesa': {
    a: { ...BOCA_ARRIBA, brazoC: [138, 94], brazoL: [136, 96], pesa: { mano: 'ambas', angulo: 0 } },
    b: { ...PUENTE_ARRIBA, brazoC: [160, 115], brazoL: [158, 117], pesa: { mano: 'ambas', angulo: 15 } },
  },
  'paseo-maleta': {
    // Paso con la pierna cercana delante y paso con la lejana delante; la pesa cuelga junto al muslo
    a: {
      cadera: [96, 110],
      tronco: 180,
      brazoC: [4, 4],
      brazoL: [-18, -8],
      piernaC: [25, 5, 100],
      piernaL: [-20, -30, 72],
      pesa: { mano: 'C', angulo: 0 },
    },
    b: {
      cadera: [96, 110],
      tronco: 180,
      brazoC: [4, 4],
      brazoL: [20, 30],
      piernaC: [-20, -30, 72],
      piernaL: [25, 5, 100],
      pesa: { mano: 'C', angulo: 0 },
    },
  },
  swing: {
    // Delante: de pie, brazos rectos a la altura del pecho y la pesa «flotando» en horizontal
    a: SWING_ATRAS,
    b: { ...DE_PIE, brazoC: [82, 82], brazoL: [80, 80], pesa: { mano: 'ambas', angulo: 90 } },
    miniatura: 'b',
  },
  'press-suelo': {
    // Codo apoyado en el suelo y antebrazo vertical; arriba, brazo estirado hacia el techo
    a: { ...BOCA_ARRIBA, brazoC: [90, 180], pesa: { mano: 'C', angulo: -160 } },
    b: { ...BOCA_ARRIBA, brazoC: [180, 180], pesa: { mano: 'C', angulo: -170 } },
  },
  'zancada-goblet': {
    a: { ...GOBLET, cadera: [118, 106] },
    b: { ...GOBLET, ...ZANCADA_ABAJO, tronco: 176 },
  },
  'peso-muerto-una-pierna': {
    // De pie sobre la pierna cercana; abajo, tronco y pierna lejana en línea, casi horizontales
    a: {
      ...DE_PIE,
      cadera: [98, 106],
      brazoC: [2, 2],
      brazoL: [4, 6],
      piernaL: [-10, -30, 75],
      pesa: { mano: 'C', angulo: 0 },
    },
    b: {
      cadera: [94, 107],
      tronco: 100,
      cabeza: 96,
      brazoC: [0, 0],
      brazoL: [6, 6],
      piernaC: [10, -5],
      piernaL: [-80, -80, 0],
      pesa: { mano: 'C', angulo: 0 },
    },
  },
  'swing-una-mano': {
    // Como el swing, con la pesa en la mano cercana; el otro brazo, relajado
    a: { ...SWING_ATRAS, brazoL: [-20, -10], pesa: { mano: 'C', angulo: -80 } },
    b: { ...DE_PIE, brazoC: [82, 82], brazoL: [30, 40], pesa: { mano: 'C', angulo: 90 } },
    miniatura: 'b',
  },
  'press-pie': {
    // Posición de rack (codo pegado, pesa apoyada en el antebrazo) y brazo estirado por encima de la cabeza
    a: { ...DE_PIE, brazoC: [20, 170], brazoL: [3, 3], pesa: { mano: 'C', angulo: -45 } },
    b: { ...DE_PIE, brazoC: [180, 180], brazoL: [3, 3], pesa: { mano: 'C', angulo: -70 } },
  },
  'levantamiento-turco': {
    // Tumbado con la pesa arriba; después, sentado apoyado en la mano lejana. El brazo de la pesa siempre vertical
    a: {
      cadera: [110, 180],
      tronco: -90,
      cabeza: -105,
      brazoC: [180, 180],
      brazoL: [-92, -88],
      piernaC: [137, 29],
      piernaL: [90, 90, 175],
      pesa: { mano: 'C', angulo: -160 },
      esterilla: true,
    },
    b: {
      cadera: [110, 178],
      tronco: -135,
      cabeza: -160,
      brazoC: [180, 180],
      brazoL: [-41, -41],
      piernaC: [134, 27],
      piernaL: [90, 90, 175],
      pesa: { mano: 'C', angulo: -160 },
      esterilla: true,
    },
  },
  halo: {
    // Pesa boca abajo cogida por el asa: delante de la cara y detrás de la cabeza
    a: { ...DE_PIE, brazoC: [48, -180], brazoL: [48, -180], pesa: { mano: 'ambas', angulo: 180 } },
    b: { ...DE_PIE, brazoC: [177, -44], brazoL: [177, -44], pesa: { mano: 'ambas', angulo: 180 } },
  },

  // ---------------------------------------------------------------- Peso corporal
  flexiones: {
    a: PLANCHA_ALTA,
    b: {
      ...PLANCHA_ALTA,
      cadera: [100, 169],
      tronco: 94,
      cabeza: 92,
      brazoC: [-87, 52],
      brazoL: [-87, 52],
      piernaC: [-86, -86, 34],
      piernaL: [-86, -86, 34],
    },
    miniatura: 'a',
  },
  sentadilla: {
    a: DE_PIE,
    b: {
      ...DE_PIE,
      cadera: [68, 143],
      tronco: 155,
      cabeza: 165,
      brazoC: [90, 90],
      brazoL: [88, 88],
      piernaC: [83, -18],
      piernaL: [81, -24],
    },
  },
  zancada: {
    a: { ...DE_PIE, cadera: [118, 106], brazoC: MANOS_EN_CADERA, brazoL: MANOS_EN_CADERA },
    b: { ...DE_PIE, ...ZANCADA_ABAJO, brazoC: MANOS_EN_CADERA, brazoL: MANOS_EN_CADERA },
  },
  puente: {
    a: BOCA_ARRIBA,
    b: PUENTE_ARRIBA,
  },
  plancha: {
    // Antebrazos en el suelo con los codos bajo los hombros, cuerpo en línea sobre las puntas
    a: {
      cadera: [100, 161],
      tronco: 100,
      cabeza: 96,
      brazoC: [0, 90],
      brazoL: [-2, 90],
      piernaC: [-80, -80, 41],
      piernaL: [-80, -80, 41],
      esterilla: true,
    },
  },
  'plancha-lateral': {
    // Vista de frente: cuerpo recto en diagonal sobre un antebrazo, pies apilados y la otra mano en la cadera
    a: {
      cadera: [100, 163],
      tronco: 102,
      brazoC: [-127, -23],
      brazoL: [0, 90],
      piernaC: [-79, -79, 170],
      piernaL: [-79, -79, 170],
      esterilla: true,
    },
  },
  'bird-dog': {
    a: CUATRO_PATAS,
    b: { ...CUATRO_PATAS, brazoC: [100, 100], piernaL: [-96, -96, 0] },
  },
  'dead-bug': {
    // Boca arriba con brazos al techo y caderas y rodillas a 90°; luego brazo cercano atrás y pierna lejana estirada
    a: {
      cadera: [110, 180],
      tronco: -90,
      cabeza: -105,
      brazoC: [180, 180],
      brazoL: [178, 178],
      piernaC: [180, 90, 180],
      piernaL: [178, 92, 180],
      esterilla: true,
    },
    b: {
      cadera: [110, 180],
      tronco: -90,
      cabeza: -105,
      brazoC: [260, 260],
      brazoL: [178, 178],
      piernaC: [180, 90, 180],
      piernaL: [96, 96, 160],
      esterilla: true,
    },
    miniatura: 'a',
  },
  superman: {
    // Boca abajo con la cabeza a la derecha; arriba, brazos, pecho y piernas separados del suelo
    a: {
      cadera: [90, 179],
      tronco: 90,
      cabeza: 100,
      brazoC: [90, 90],
      brazoL: [91, 91],
      piernaC: [-90, -95, 45],
      piernaL: [-90, -95, 45],
      esterilla: true,
    },
    b: {
      cadera: [90, 179],
      tronco: 102,
      cabeza: 115,
      brazoC: [112, 112],
      brazoL: [113, 113],
      piernaC: [-102, -102, -45],
      piernaL: [-101, -101, -45],
      esterilla: true,
    },
  },
  'fondos-silla': {
    // Silla detrás: manos en el borde del asiento; abajo, codos hacia atrás y cadera hacia el suelo
    a: {
      cadera: [76, 133],
      tronco: -180,
      brazoC: [-11, -11],
      brazoL: [-11, -11],
      piernaC: [71, -1],
      piernaL: [71, -4],
      silla: 50,
    },
    b: {
      cadera: [78, 156],
      tronco: -170,
      brazoC: [-63, 54],
      brazoL: [-63, 54],
      piernaC: [104, -6],
      piernaL: [106, -4],
      silla: 50,
    },
  },
  escalador: {
    a: PLANCHA_ALTA,
    b: { ...PLANCHA_ALTA, cadera: [93, 133], tronco: 92, piernaC: [38, -128, 55], piernaL: [-58, -58, 35] },
  },
  talones: {
    a: DE_PIE,
    b: { ...DE_PIE, cadera: [102, 96], piernaC: [0, 0, 34], piernaL: [0, 0, 34] },
  },
  oso: {
    // Manos y puntas de los pies en el suelo, rodillas a 90° justo por encima de la esterilla
    a: {
      cadera: [80, 132],
      tronco: 91,
      cabeza: 98,
      brazoC: [0, 0],
      brazoL: [2, 2],
      piernaC: [0, -90, 0],
      piernaL: [1, -90, 0],
      esterilla: true,
    },
  },
  'bisagra-una-pierna': {
    // Como el peso muerto a una pierna, sin pesa y con las manos en la cadera (los brazos giran con el tronco)
    a: {
      ...DE_PIE,
      cadera: [98, 106],
      brazoC: MANOS_EN_CADERA,
      brazoL: MANOS_EN_CADERA,
      piernaC: [6, -4],
      piernaL: [-10, -30, 75],
    },
    b: {
      cadera: [94, 107],
      tronco: 100,
      cabeza: 96,
      brazoC: [MANOS_EN_CADERA[0] - 80, MANOS_EN_CADERA[1] - 80],
      brazoL: [MANOS_EN_CADERA[0] - 80, MANOS_EN_CADERA[1] - 80],
      piernaC: [10, -5],
      piernaL: [-80, -80, 0],
    },
  },
  'sentadilla-pared': {
    // Espalda vertical contra la pared (a la izquierda, sin dibujar), muslos paralelos al suelo y espinillas verticales
    a: {
      cadera: [76, 146],
      tronco: 180,
      brazoC: [20, 55],
      brazoL: [18, 55],
      piernaC: [90, 0],
      piernaL: [90, 2],
    },
  },
  ytw: {
    // Boca abajo con la frente apoyada: brazos estirados delante en Y y, después, codos atrás en W (de perfil, la T de en medio se ve con los brazos por arriba)
    a: {
      cadera: [88, 179],
      tronco: 90,
      cabeza: 100,
      brazoC: [104, 104],
      brazoL: [105, 105],
      piernaC: [-90, -95, 45],
      piernaL: [-90, -95, 45],
      esterilla: true,
    },
    b: {
      cadera: [88, 179],
      tronco: 90,
      cabeza: 100,
      brazoC: [248, 115],
      brazoL: [249, 116],
      piernaC: [-90, -95, 45],
      piernaL: [-90, -95, 45],
      esterilla: true,
    },
  },
  'sentadilla-bulgara': {
    // Empeine de la pierna de atrás (la cercana) en la silla; abajo, muslo de delante casi horizontal y rodilla de atrás cerca del suelo
    a: {
      ...DE_PIE,
      cadera: [109, 116],
      brazoC: MANOS_EN_CADERA,
      brazoL: MANOS_EN_CADERA,
      piernaC: [2, -120, -90],
      piernaL: [39, 15],
      silla: 60,
    },
    b: {
      ...DE_PIE,
      cadera: [103, 132],
      brazoC: MANOS_EN_CADERA,
      brazoL: MANOS_EN_CADERA,
      piernaC: [-12, -154, -90],
      piernaL: [69, 5],
      silla: 60,
    },
  },
  pica: {
    // V invertida con la cadera alta; abajo, codos doblados hacia atrás y la cabeza hacia el suelo por delante de las manos
    a: {
      cadera: [80, 107],
      tronco: 50,
      cabeza: 35,
      brazoC: [28, 28],
      brazoL: [29, 29],
      piernaC: [-22, -22, 65],
      piernaL: [-22, -22, 65],
      esterilla: true,
    },
    b: {
      cadera: [101, 120],
      tronco: 54,
      cabeza: 25,
      brazoC: [-42, 50],
      brazoL: [-41, 51],
      piernaC: [-40, -40, 65],
      piernaL: [-40, -40, 65],
      esterilla: true,
    },
    miniatura: 'a',
  },
  barca: {
    // Boca arriba: hombros y piernas estiradas un poco despegados, brazos estirados hacia los pies; el cuerpo, como un plátano
    a: {
      cadera: [94, 180],
      tronco: -104,
      cabeza: -112,
      brazoC: [101, 101],
      brazoL: [102, 102],
      piernaC: [102, 102, 140],
      piernaL: [101, 101, 140],
      esterilla: true,
    },
  },

  // ---------------------------------------------------------------- Movilidad, calentamiento y estiramientos
  'gato-camello': {
    // Gato: cadera metida y cabeza abajo (espalda arqueada). Camello: cadera atrás, pecho abajo y cabeza arriba
    a: {
      ...CUATRO_PATAS,
      cadera: [94, 142],
      tronco: 104,
      cabeza: 25,
      brazoC: [0, 0],
      brazoL: [0, 0],
      piernaC: [-20, -90, -90],
      piernaL: [-20, -90, -90],
    },
    b: {
      ...CUATRO_PATAS,
      cadera: [80, 140],
      tronco: 92,
      cabeza: 150,
      brazoC: [-11, 44],
      brazoL: [-11, 44],
      piernaC: [0, -90, -90],
      piernaL: [0, -90, -90],
    },
    miniatura: 'a',
  },
  bisagra: {
    a: { ...DE_PIE, brazoC: MANOS_EN_CADERA, brazoL: MANOS_EN_CADERA },
    b: {
      ...DE_PIE,
      cadera: [76, 112],
      tronco: 135,
      cabeza: 125,
      brazoC: [MANOS_EN_CADERA[0] - 45, MANOS_EN_CADERA[1] - 45],
      brazoL: [MANOS_EN_CADERA[0] - 45, MANOS_EN_CADERA[1] - 45],
      piernaC: [32, -2],
      piernaL: [30, -6],
    },
  },
  'circulos-brazos': {
    a: { ...DE_PIE, brazoC: [3, 3], brazoL: [-3, -3] },
    b: { ...DE_PIE, brazoC: [177, 177], brazoL: [183, 183] },
  },
  'estiramiento-isquios': {
    // Sentado con las piernas estiradas, tronco plegado hacia delante y manos hacia los pies
    a: {
      cadera: [60, 180],
      tronco: 124,
      cabeza: 115,
      brazoC: [75, 80],
      brazoL: [73, 78],
      piernaC: [90, 90, 180],
      piernaL: [90, 90, 175],
      esterilla: true,
    },
  },
  'estiramiento-cuadriceps': {
    // De pie sobre la pierna lejana; talón cercano al glúteo, sujeto con la mano
    a: {
      ...DE_PIE,
      brazoC: [-24, -22],
      brazoL: [55, 70],
      piernaC: [-30, 180, -130],
    },
  },
  'postura-nino': {
    // De rodillas, sentado sobre los talones, tronco sobre los muslos y brazos estirados delante en el suelo
    a: {
      cadera: [55, 156],
      tronco: 71,
      cabeza: 70,
      brazoC: [75, 90],
      brazoL: [77, 92],
      piernaC: [53, -90, -90],
      piernaL: [53, -90, -90],
      esterilla: true,
    },
  },
}

// ---------------------------------------------------------------- Mancuerna regulable (v0.6.0)

/** La misma figura con una mancuerna en lugar de la pesa rusa */
function conMancuerna(f: Figura, forma: FormaPesa, cambios: Partial<Pose> = {}): Figura {
  const cambiar = (p: Pose): Pose => ({ ...p, ...cambios, ...(p.pesa ? { pesa: { ...p.pesa, forma } } : {}) })
  return { ...f, a: cambiar(f.a), ...(f.b ? { b: cambiar(f.b) } : {}) }
}

/** Mancuerna vertical sujeta con las dos manos bajo el disco de arriba, pegada al pecho */
const AL_PECHO: Partial<Pose> = { brazoC: [15, 164], brazoL: [15, 164], pesa: { mano: 'ambas', angulo: 0, forma: 'vertical' } }

FIGURAS['mancuerna-goblet'] = conMancuerna(FIGURAS['sentadilla-goblet'], 'vertical')
FIGURAS['mancuerna-zancada'] = conMancuerna(FIGURAS['zancada-goblet'], 'vertical')
FIGURAS['mancuerna-remo'] = conMancuerna(FIGURAS.remo, 'disco')
FIGURAS['mancuerna-puente'] = conMancuerna(FIGURAS['puente-pesa'], 'disco')
FIGURAS['mancuerna-una-pierna'] = conMancuerna(FIGURAS['peso-muerto-una-pierna'], 'disco')
FIGURAS['mancuerna-press-suelo'] = conMancuerna(FIGURAS['press-suelo'], 'disco')
FIGURAS['mancuerna-paseo'] = conMancuerna(FIGURAS['paseo-maleta'], 'disco')
FIGURAS['mancuerna-press-pie'] = conMancuerna(FIGURAS['press-pie'], 'disco')
FIGURAS['mancuerna-bulgara'] = conMancuerna(FIGURAS['sentadilla-bulgara'], 'vertical', AL_PECHO)

FIGURAS['mancuerna-rumano'] = {
  // De pie con la mancuerna delante de los muslos; abajo, cadera atrás, espalda recta y la mancuerna junto a las espinillas
  a: { ...DE_PIE, brazoC: [6, 6], brazoL: [4, 4], pesa: { mano: 'ambas', angulo: 0, forma: 'disco' } },
  b: {
    cadera: [70, 118],
    tronco: 105,
    cabeza: 98,
    brazoC: [-14, -14],
    brazoL: [-16, -16],
    piernaC: [45, -8],
    piernaL: [44, -13],
    pesa: { mano: 'ambas', angulo: 0, forma: 'disco' },
  },
  miniatura: 'b',
}

FIGURAS['mancuerna-pullover'] = {
  // Tumbado con la mancuerna en vertical sobre el pecho; abajo, brazos casi estirados por detrás de la cabeza
  a: { ...BOCA_ARRIBA, cadera: [130, 180], brazoC: [178, 178], brazoL: [176, 176], pesa: { mano: 'ambas', angulo: 0, forma: 'vertical' } },
  // 264 y no -96: la animación pasa por encima de la cabeza y no por el suelo
  b: { ...BOCA_ARRIBA, cadera: [130, 180], brazoC: [264, 260], brazoL: [262, 258], pesa: { mano: 'ambas', angulo: 80, forma: 'vertical' } },
}
