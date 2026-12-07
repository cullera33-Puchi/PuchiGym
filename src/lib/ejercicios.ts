/**
 * Catálogo de ejercicios. Todos se pueden hacer en casa sin saltos ni golpes: nada de burpees, saltos
 * ni comba (petición del usuario, v0.1.0). La figura de cada uno está en src/figuras/poses.ts con el
 * mismo identificador.
 */
import type { Nivel } from './tipos'

export type Grupo = 'pesa' | 'cuerpo' | 'movilidad'
export type Zona = 'piernas' | 'cadera' | 'empuje' | 'tiron' | 'abdomen' | 'completo' | 'movilidad'

export interface Ejercicio {
  id: string
  nombre: string
  grupo: Grupo
  zona: Zona
  nivel: Nivel
  /** Se hace con cada lado: las repeticiones son por lado */
  porLados: boolean
  /** Se cuenta en repeticiones o se aguanta un tiempo */
  medida: 'reps' | 'segundos'
  musculos: string
  tecnica: string[]
  errores: string[]
  /** Escalera de variantes, de más fácil a más difícil (ejercicios sin pesa) */
  variantes?: string[]
  /** Variante con la que se empieza si no se ha elegido otra */
  inicial?: number
  /** Versión más fácil y más difícil (ejercicios con pesa) */
  facil?: string
  dificil?: string
  /** Retirado: no sale en el catálogo ni en ninguna sesión, pero se conserva para leer el historial */
  retirado?: boolean
}

export const EJERCICIOS: Ejercicio[] = [
  // ---------------------------------------------------------------- Con pesa
  {
    id: 'peso-muerto',
    nombre: 'Peso muerto',
    grupo: 'pesa',
    zona: 'cadera',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Glúteo, parte de atrás del muslo y espalda',
    tecnica: [
      'Pies a la anchura de la cadera y la pesa en el suelo, entre los pies.',
      'Lleva la cadera hacia atrás con la espalda recta y agarra el asa con las dos manos.',
      'Sube empujando el suelo y aprieta el glúteo arriba, sin echarte hacia atrás.',
    ],
    errores: ['Redondear la espalda al bajar.', 'Doblar mucho las rodillas, como en una sentadilla.'],
    variantes: ['Con la pesa sobre un libro o un escalón', 'Normal', 'Lento, 3 segundos al bajar'],
    inicial: 1,
  },
  {
    id: 'sentadilla-goblet',
    nombre: 'Sentadilla goblet',
    grupo: 'pesa',
    zona: 'piernas',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Piernas y glúteo',
    tecnica: [
      'Sujeta la pesa por los lados del asa, pegada al pecho, con los codos hacia abajo.',
      'Baja como si te sentaras, con el pecho alto y las rodillas en la dirección de los pies.',
      'Baja hasta donde mantengas la espalda recta y sube empujando con todo el pie.',
    ],
    errores: ['Levantar los talones.', 'Juntar las rodillas al subir.'],
    variantes: ['Hasta sentarte en una silla', 'Normal', 'Con pausa de 2 segundos abajo', 'Lenta, 3 segundos al bajar'],
    inicial: 1,
  },
  {
    id: 'remo',
    nombre: 'Remo a una mano',
    grupo: 'pesa',
    zona: 'tiron',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Espalda y bíceps',
    tecnica: [
      'Un pie adelantado, la mano libre apoyada en la rodilla y la espalda recta e inclinada.',
      'Tira de la pesa llevando el codo hacia atrás, hasta la cadera.',
      'Baja despacio hasta estirar el brazo.',
    ],
    errores: ['Girar el tronco para subir la pesa.', 'Encoger el hombro hacia la oreja.'],
    variantes: ['Con la mano libre en una silla', 'Normal', 'Con pausa de 1 segundo arriba', 'Lento, 3 segundos al bajar'],
    inicial: 1,
  },
  {
    id: 'puente-pesa',
    nombre: 'Puente de glúteo con pesa',
    grupo: 'pesa',
    zona: 'cadera',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Glúteo y parte de atrás del muslo',
    tecnica: [
      'Tumbado boca arriba, rodillas dobladas y la pesa sobre la cadera, sujeta con las manos.',
      'Sube la cadera apretando el glúteo hasta formar una línea de hombros a rodillas.',
      'Baja despacio sin dejar caer la pesa.',
    ],
    errores: ['Arquear la zona lumbar arriba.', 'Empujar con las puntas en lugar de con los talones.'],
    variantes: ['Sin pesa', 'Normal', 'Con pausa de 2 segundos arriba'],
    inicial: 1,
  },
  {
    id: 'paseo-maleta',
    nombre: 'Paseo con la pesa en una mano',
    grupo: 'pesa',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: true,
    medida: 'segundos',
    musculos: 'Abdomen, agarre y hombros',
    tecnica: [
      'Coge la pesa con una mano, como una maleta, con el brazo estirado.',
      'Camina despacio con el tronco recto, sin inclinarte hacia la pesa.',
      'Cambia de mano a mitad de tiempo.',
    ],
    errores: ['Inclinarte hacia el lado de la pesa.', 'Dejar que el hombro baje.'],
    variantes: ['Quieto, sin caminar', 'Normal'],
    inicial: 1,
  },
  {
    id: 'swing',
    nombre: 'Swing a dos manos',
    grupo: 'pesa',
    zona: 'cadera',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Glúteo, parte de atrás del muslo y abdomen. También sube el pulso',
    tecnica: [
      'Es un peso muerto con impulso: la fuerza sale de la cadera, no de los brazos.',
      'Lleva la pesa hacia atrás entre las piernas y extiende la cadera con fuerza.',
      'La pesa sube sola hasta la altura del pecho; deja que caiga y vuelve a llevar la cadera atrás.',
    ],
    errores: ['Levantar la pesa con los brazos o los hombros.', 'Convertirlo en una sentadilla.'],
    facil: 'Peso muerto, hasta que el gesto de la cadera salga solo.',
    dificil: 'Swing a una mano.',
  },
  {
    id: 'press-suelo',
    nombre: 'Press en suelo',
    grupo: 'pesa',
    zona: 'empuje',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Pecho, tríceps y hombro',
    tecnica: [
      'Tumbado boca arriba con las rodillas dobladas; la pesa en la mano, apoyada por fuera del antebrazo.',
      'Empuja hacia el techo hasta estirar el brazo, con la muñeca recta.',
      'Baja despacio hasta apoyar el codo en el suelo.',
    ],
    errores: ['Doblar la muñeca hacia atrás.', 'Dejar caer el codo de golpe.'],
    variantes: ['Normal', 'Con pausa de 2 segundos con el codo en el suelo', 'Lento, 3 segundos al bajar'],
    inicial: 0,
  },
  {
    id: 'halo',
    nombre: 'Halo',
    grupo: 'pesa',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Hombros y parte alta de la espalda',
    tecnica: [
      'Sujeta la pesa boca abajo por los lados del asa, delante de la cara.',
      'Rodea la cabeza despacio, cerca del cuello, y vuelve delante.',
      'Cuenta una por vuelta y cambia de sentido.',
    ],
    errores: ['Mover la cabeza en lugar de la pesa.', 'Arquear la espalda.'],
    facil: 'Vueltas más amplias y lentas.',
    dificil: 'Más vueltas por sentido.',
  },
  {
    id: 'zancada-goblet',
    nombre: 'Zancada atrás con pesa',
    grupo: 'pesa',
    zona: 'piernas',
    nivel: 'intermedio',
    porLados: true,
    medida: 'reps',
    musculos: 'Piernas y glúteo',
    tecnica: [
      'Pesa pegada al pecho, como en la sentadilla goblet.',
      'Da un paso atrás y baja hasta que la rodilla de atrás casi toque el suelo.',
      'Vuelve empujando con la pierna de delante.',
    ],
    errores: ['Dejar que la rodilla de delante se vaya hacia dentro.', 'Inclinar el tronco hacia delante.'],
    variantes: ['Con una mano en la pared', 'Normal', 'Con pausa abajo'],
    inicial: 1,
  },
  {
    id: 'peso-muerto-una-pierna',
    nombre: 'Peso muerto a una pierna',
    grupo: 'pesa',
    zona: 'cadera',
    nivel: 'intermedio',
    porLados: true,
    medida: 'reps',
    musculos: 'Glúteo, parte de atrás del muslo y equilibrio',
    tecnica: [
      'De pie sobre una pierna con la rodilla un poco doblada y la pesa en la mano contraria.',
      'Inclina el tronco y lleva la otra pierna hacia atrás, en línea con la espalda.',
      'Vuelve arriba apretando el glúteo de la pierna de apoyo.',
    ],
    errores: ['Abrir la cadera hacia un lado.', 'Redondear la espalda.'],
    variantes: ['Con la punta del pie de atrás en el suelo', 'Normal', 'Lento, 3 segundos al bajar'],
    inicial: 1,
  },
  {
    id: 'swing-una-mano',
    nombre: 'Swing a una mano',
    grupo: 'pesa',
    zona: 'cadera',
    nivel: 'intermedio',
    porLados: true,
    medida: 'reps',
    musculos: 'Glúteo, parte de atrás del muslo, abdomen y agarre',
    tecnica: [
      'El mismo gesto que el swing a dos manos, con la pesa en una sola mano.',
      'No dejes que la pesa gire el tronco: aprieta el abdomen.',
      'Cambia de mano al terminar las repeticiones de un lado.',
    ],
    errores: ['Tirar con el hombro.', 'Girar el tronco hacia la pesa.'],
    facil: 'Swing a dos manos.',
    dificil: 'Cambiando de mano arriba, cuando lo domines.',
  },
  {
    id: 'press-pie',
    nombre: 'Press de pie',
    grupo: 'pesa',
    zona: 'empuje',
    nivel: 'intermedio',
    porLados: true,
    medida: 'reps',
    musculos: 'Hombros, tríceps y abdomen',
    tecnica: [
      'Pesa en el hombro, apoyada por fuera del antebrazo, con el codo pegado al cuerpo.',
      'Aprieta glúteo y abdomen y empuja hacia arriba hasta estirar el brazo.',
      'Baja despacio a la posición del hombro. Mira antes la altura del techo.',
    ],
    errores: ['Arquear la espalda para subir.', 'Abrir el codo hacia fuera al empezar.'],
    variantes: ['Normal', 'Con pausa arriba', 'Lento, 3 segundos al bajar'],
    inicial: 0,
  },
  {
    id: 'levantamiento-turco',
    nombre: 'Levantamiento turco',
    grupo: 'pesa',
    zona: 'completo',
    nivel: 'avanzado',
    porLados: true,
    medida: 'reps',
    musculos: 'Todo el cuerpo, sobre todo hombro y abdomen',
    tecnica: [
      'Tumbado, con la pesa arriba y el brazo estirado; la rodilla del mismo lado doblada.',
      'Incorpórate apoyando el codo y después la mano contraria, sin dejar de mirar la pesa.',
      'Primero apréndelo sin peso, con un zapato en equilibrio sobre el puño.',
    ],
    errores: ['Doblar el brazo de la pesa.', 'Ir deprisa: cada paso es lento y controlado.'],
    facil: 'Solo hasta sentado, sin peso.',
    dificil: 'Hasta ponerte de pie y volver.',
  },
  // ---------------------------------------------------------------- Con el propio cuerpo
  {
    id: 'flexiones',
    nombre: 'Flexiones',
    grupo: 'cuerpo',
    zona: 'empuje',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Pecho, tríceps, hombro y abdomen',
    tecnica: [
      'Manos un poco más abiertas que los hombros y el cuerpo recto, de la cabeza a los talones.',
      'Baja el pecho con los codos hacia atrás, en diagonal, no abiertos en cruz.',
      'Empuja el suelo hasta estirar los brazos sin hundir la cadera.',
    ],
    errores: ['Hundir o subir la cadera.', 'Bajar solo la cabeza.'],
    variantes: ['En la pared', 'Con las manos en una mesa', 'De rodillas', 'Completas', 'Con pausa abajo'],
    inicial: 2,
  },
  {
    id: 'sentadilla',
    nombre: 'Sentadilla',
    grupo: 'cuerpo',
    zona: 'piernas',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Piernas y glúteo',
    tecnica: [
      'Pies a la anchura de los hombros y los brazos al frente para equilibrarte.',
      'Baja como si te sentaras, con el pecho alto y los talones en el suelo.',
      'Sube empujando con todo el pie.',
    ],
    errores: ['Levantar los talones.', 'Juntar las rodillas.'],
    variantes: ['Sentarse y levantarse de una silla', 'Sentadilla libre', 'Con pausa abajo', 'Lenta, 3 segundos al bajar'],
    inicial: 1,
  },
  {
    id: 'zancada',
    nombre: 'Zancada atrás',
    grupo: 'cuerpo',
    zona: 'piernas',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Piernas y glúteo',
    tecnica: [
      'Manos en la cadera. Da un paso atrás y baja la rodilla de atrás hacia el suelo, sin golpearlo.',
      'La rodilla de delante, encima del tobillo.',
      'Vuelve empujando con la pierna de delante.',
    ],
    errores: ['Dar un paso muy corto.', 'Apoyar la rodilla de golpe.'],
    variantes: ['Agarrado a una silla', 'Sin apoyo', 'Lenta, 3 segundos al bajar'],
    inicial: 0,
  },
  {
    id: 'puente',
    nombre: 'Puente de glúteo',
    grupo: 'cuerpo',
    zona: 'cadera',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Glúteo y parte de atrás del muslo',
    tecnica: [
      'Tumbado boca arriba, rodillas dobladas y brazos en el suelo.',
      'Sube la cadera apretando el glúteo hasta formar una línea de hombros a rodillas.',
      'Baja despacio.',
    ],
    errores: ['Arquear la zona lumbar.', 'Separar mucho los pies del cuerpo.'],
    variantes: ['Con las dos piernas', 'Con pausa arriba', 'Con una pierna'],
    inicial: 0,
  },
  {
    id: 'plancha',
    nombre: 'Plancha',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Abdomen y hombros',
    tecnica: [
      'Antebrazos en el suelo, con los codos debajo de los hombros.',
      'Cuerpo recto, de la cabeza a los talones, apretando glúteo y abdomen.',
      'Respira con normalidad durante todo el tiempo.',
    ],
    errores: ['Hundir la cadera.', 'Aguantar la respiración.'],
    variantes: ['De rodillas', 'Completa', 'Tocándote el hombro'],
    inicial: 0,
  },
  {
    id: 'plancha-lateral',
    nombre: 'Plancha lateral',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: true,
    medida: 'segundos',
    musculos: 'Abdomen lateral y hombro',
    tecnica: [
      'De lado, con el antebrazo en el suelo y el codo debajo del hombro.',
      'Sube la cadera hasta que el cuerpo quede recto.',
      'Aguanta sin dejar caer la cadera y cambia de lado.',
    ],
    errores: ['Dejar caer la cadera.', 'Adelantar el hombro.'],
    variantes: ['De rodillas', 'Completa'],
    inicial: 0,
  },
  {
    id: 'bird-dog',
    nombre: 'Bird dog',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Abdomen, glúteo y espalda baja',
    tecnica: [
      'A cuatro patas, manos debajo de los hombros y rodillas debajo de la cadera.',
      'Estira a la vez un brazo hacia delante y la pierna contraria hacia atrás.',
      'Vuelve despacio sin mover la espalda y cambia de lado.',
    ],
    errores: ['Arquear la espalda al subir la pierna.', 'Ir deprisa.'],
    variantes: ['Solo brazo o solo pierna', 'Brazo y pierna', 'Con pausa de 3 segundos'],
    inicial: 1,
  },
  {
    id: 'dead-bug',
    nombre: 'Dead bug',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Abdomen',
    tecnica: [
      'Boca arriba, brazos hacia el techo y rodillas dobladas a 90 grados.',
      'Baja a la vez un brazo hacia atrás y la pierna contraria hacia delante, sin tocar el suelo.',
      'La zona lumbar, pegada al suelo todo el rato.',
    ],
    errores: ['Despegar la zona lumbar.', 'Mover brazo y pierna del mismo lado.'],
    variantes: ['Con las piernas dobladas', 'Con la pierna estirada'],
    inicial: 0,
  },
  {
    id: 'superman',
    nombre: 'Superman',
    grupo: 'cuerpo',
    zona: 'tiron',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Espalda, glúteo y hombros',
    tecnica: [
      'Boca abajo con los brazos estirados por delante.',
      'Levanta a la vez brazos, pecho y piernas unos centímetros.',
      'Aguanta un segundo arriba y baja despacio.',
    ],
    errores: ['Levantar la cabeza mirando al frente: mira al suelo.', 'Subir de golpe.'],
    variantes: ['Brazos pegados al cuerpo', 'Brazos estirados'],
    inicial: 0,
  },
  {
    id: 'fondos-silla',
    nombre: 'Fondos en una silla',
    grupo: 'cuerpo',
    zona: 'empuje',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Tríceps, hombro y pecho',
    tecnica: [
      'Silla firme contra la pared. Manos en el borde del asiento, detrás de ti.',
      'Baja doblando los codos hacia atrás, con la espalda cerca de la silla.',
      'Sube hasta estirar los brazos.',
    ],
    errores: ['Abrir los codos hacia los lados.', 'Bajar demasiado si molesta el hombro.'],
    variantes: ['Rodillas dobladas', 'Piernas estiradas'],
    inicial: 0,
  },
  {
    id: 'escalador',
    nombre: 'Escalador lento',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Abdomen, hombros y cadera',
    tecnica: [
      'En plancha con los brazos estirados.',
      'Lleva una rodilla hacia el pecho sin saltar y vuelve a apoyar el pie.',
      'Alterna las piernas manteniendo la cadera baja.',
    ],
    errores: ['Subir la cadera.', 'Hacerlo con saltos (hace ruido y no hace falta).'],
    variantes: ['Lento', 'Más rápido, sin despegar los pies a la vez'],
    inicial: 0,
  },
  {
    id: 'talones',
    nombre: 'Elevación de talones',
    grupo: 'cuerpo',
    zona: 'piernas',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Gemelos',
    tecnica: ['De pie, cerca de una pared para apoyarte.', 'Sube de puntillas todo lo que puedas.', 'Baja despacio.'],
    errores: ['Botar.', 'Doblar las rodillas.'],
    variantes: ['Con los dos pies', 'Con un pie'],
    inicial: 0,
  },
  {
    id: 'oso',
    nombre: 'Postura de oso',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Abdomen, hombros y piernas',
    tecnica: [
      'A cuatro patas, con las manos debajo de los hombros.',
      'Levanta las rodillas un par de centímetros del suelo.',
      'Aguanta con la espalda plana.',
    ],
    errores: ['Subir mucho la cadera.', 'Aguantar la respiración.'],
    variantes: ['Quieto', 'Avanzando y retrocediendo'],
    inicial: 0,
  },
  // Calistenia sin pesa (v0.4.0): lo que hace falta para entrenar solo con el cuerpo
  {
    id: 'bisagra-una-pierna',
    nombre: 'Peso muerto a una pierna sin pesa',
    grupo: 'cuerpo',
    zona: 'cadera',
    nivel: 'principiante',
    porLados: true,
    medida: 'reps',
    musculos: 'Glúteo, parte de atrás del muslo y equilibrio',
    tecnica: [
      'De pie sobre una pierna, con la rodilla un poco doblada y las manos en la cadera.',
      'Inclina el tronco y lleva la otra pierna hacia atrás, en línea con la espalda.',
      'Vuelve arriba apretando el glúteo de la pierna de apoyo.',
    ],
    errores: ['Abrir la cadera hacia un lado.', 'Redondear la espalda.'],
    variantes: ['Con la punta del pie de atrás en el suelo', 'Con la pierna en el aire', 'Lento, 3 segundos al bajar'],
    inicial: 0,
  },
  {
    id: 'sentadilla-pared',
    nombre: 'Sentadilla en la pared',
    grupo: 'cuerpo',
    zona: 'piernas',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Muslos y glúteo',
    tecnica: [
      'Espalda apoyada en la pared y pies un paso por delante, a la anchura de la cadera.',
      'Baja deslizando la espalda por la pared hasta doblar las rodillas.',
      'Aguanta respirando, con el peso en los talones.',
    ],
    errores: ['Rodillas por delante de las puntas de los pies.', 'Despegar la espalda de la pared.'],
    variantes: ['Poco agachado', 'Con los muslos paralelos al suelo'],
    inicial: 0,
    // Retirada a petición del usuario (07/12/2026): no le va bien
    retirado: true,
  },
  {
    id: 'ytw',
    nombre: 'Y, T y W boca abajo',
    grupo: 'cuerpo',
    zona: 'tiron',
    nivel: 'principiante',
    porLados: false,
    medida: 'reps',
    musculos: 'Espalda alta y hombros',
    tecnica: [
      'Tumbado boca abajo, con la frente apoyada en una toalla doblada.',
      'Despega los brazos del suelo formando una Y, después una T y después una W.',
      'Junta las escápulas en cada letra. Las tres letras son una repetición.',
    ],
    errores: ['Levantar la cabeza y forzar el cuello.', 'Subir los brazos con impulso.'],
    variantes: ['Sin pausa', 'Con pausa de 2 segundos en cada letra'],
    inicial: 0,
  },
  {
    id: 'sentadilla-bulgara',
    nombre: 'Sentadilla búlgara',
    grupo: 'cuerpo',
    zona: 'piernas',
    nivel: 'intermedio',
    porLados: true,
    medida: 'reps',
    musculos: 'Piernas y glúteo',
    tecnica: [
      'De espaldas a una silla o al sofá, apoya el empeine de un pie en el asiento.',
      'Baja en vertical con la pierna de delante hasta que la rodilla de atrás casi toque el suelo.',
      'Sube empujando con el talón de delante.',
    ],
    errores: ['Poner el pie de delante demasiado cerca.', 'Dejar que la rodilla de delante se vaya hacia dentro.'],
    variantes: ['Con una mano en la pared', 'Sin apoyo', 'Lenta, 3 segundos al bajar'],
    inicial: 0,
  },
  {
    id: 'pica',
    nombre: 'Flexiones en pica',
    grupo: 'cuerpo',
    zona: 'empuje',
    nivel: 'intermedio',
    porLados: false,
    medida: 'reps',
    musculos: 'Hombros y brazos',
    tecnica: [
      'Manos a la anchura de los hombros y la cadera alta, como una V invertida.',
      'Dobla los codos y lleva la cabeza hacia el suelo, por delante de las manos.',
      'Empuja hasta estirar los brazos sin bajar la cadera.',
    ],
    errores: ['Bajar la cadera hasta convertirla en una flexión normal.', 'Abrir mucho los codos.'],
    variantes: ['Con las manos en una silla', 'Con las manos en el suelo', 'Con pausa abajo'],
    inicial: 0,
  },
  {
    id: 'barca',
    nombre: 'Barca',
    grupo: 'cuerpo',
    zona: 'abdomen',
    nivel: 'intermedio',
    porLados: false,
    medida: 'segundos',
    musculos: 'Abdomen',
    tecnica: [
      'Tumbado boca arriba, pega la zona lumbar al suelo.',
      'Despega un poco los hombros y las piernas, con los brazos estirados junto a las piernas.',
      'Aguanta respirando sin despegar la zona lumbar.',
    ],
    errores: ['Arquear la zona lumbar.', 'Tirar del cuello con la cabeza.'],
    variantes: ['Con las rodillas dobladas', 'Con una pierna estirada', 'Con las dos piernas estiradas'],
    inicial: 0,
  },
  // ---------------------------------------------------------------- Movilidad, calentamiento y estiramientos
  {
    id: 'gato-camello',
    nombre: 'Gato y camello',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Movilidad de la espalda',
    tecnica: ['A cuatro patas.', 'Redondea la espalda mirando al ombligo.', 'Después húndela mirando al frente. Despacio.'],
    errores: ['Ir deprisa.'],
  },
  {
    id: 'bisagra',
    nombre: 'Bisagra de cadera',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Prepara la cadera para el peso muerto y el swing',
    tecnica: ['Manos en la cadera y rodillas un poco dobladas.', 'Lleva la cadera atrás con la espalda recta.', 'Vuelve arriba apretando el glúteo.'],
    errores: ['Redondear la espalda.'],
  },
  {
    id: 'circulos-brazos',
    nombre: 'Círculos de brazos',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Movilidad de los hombros',
    tecnica: ['De pie, brazos estirados.', 'Haz círculos amplios hacia delante.', 'A mitad de tiempo, hacia atrás.'],
    errores: ['Encoger los hombros.'],
  },
  {
    id: 'estiramiento-isquios',
    nombre: 'Estiramiento de la parte de atrás del muslo',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Parte de atrás del muslo',
    tecnica: ['Sentado con las piernas estiradas.', 'Inclínate hacia delante con la espalda larga.', 'Llega hasta donde notes tensión, sin rebotes.'],
    errores: ['Rebotar.'],
  },
  {
    id: 'estiramiento-cuadriceps',
    nombre: 'Estiramiento del cuádriceps',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: true,
    medida: 'segundos',
    musculos: 'Parte delantera del muslo',
    tecnica: ['De pie, apóyate en la pared si lo necesitas.', 'Lleva el talón al glúteo sujetando el tobillo.', 'Rodillas juntas y cambia de pierna a mitad.'],
    errores: ['Arquear la espalda.'],
  },
  {
    id: 'postura-nino',
    nombre: 'Postura del niño',
    grupo: 'movilidad',
    zona: 'movilidad',
    nivel: 'principiante',
    porLados: false,
    medida: 'segundos',
    musculos: 'Espalda y cadera',
    tecnica: ['De rodillas, siéntate sobre los talones.', 'Estira los brazos hacia delante en el suelo.', 'Respira despacio.'],
    errores: [],
  },
]

const POR_ID = new Map(EJERCICIOS.map((e) => [e.id, e]))

/** Los ejercicios que se ven y se usan: todos menos los retirados */
export const CATALOGO = EJERCICIOS.filter((e) => !e.retirado)

export function ejercicio(id: string): Ejercicio {
  const e = POR_ID.get(id)
  if (!e) throw new Error(`Ejercicio desconocido: ${id}`)
  return e
}

export function existeEjercicio(id: string): boolean {
  return POR_ID.has(id)
}

/** Variante sin cambios sobre el ejercicio tal cual: no se añade al nombre */
export const VARIANTE_NORMAL = 'Normal'

/** Nombre con la variante, si la tiene: «Flexiones de rodillas» */
export function nombreConVariante(e: Ejercicio, variante: number | null | undefined): string {
  if (!e.variantes || variante === null || variante === undefined) return e.nombre
  const v = e.variantes[Math.min(Math.max(0, variante), e.variantes.length - 1)]
  if (v === VARIANTE_NORMAL) return e.nombre
  // «Sentadilla libre» en lugar de «Sentadilla: sentadilla libre»
  if (v.toLowerCase().startsWith(e.nombre.toLowerCase())) return v
  return `${e.nombre}: ${v.charAt(0).toLowerCase()}${v.slice(1)}`
}

/** Variante que toca: la elegida por el usuario o la inicial del catálogo */
export function varianteDe(e: Ejercicio, elegidas: Record<string, number>): number | null {
  if (!e.variantes) return null
  const v = elegidas[e.id] ?? e.inicial ?? 0
  return Math.min(Math.max(0, v), e.variantes.length - 1)
}

export const NOMBRE_NIVEL: Record<Nivel, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
}

export const NOMBRE_GRUPO: Record<Grupo, string> = {
  pesa: 'Con pesa',
  cuerpo: 'Sin pesa',
  movilidad: 'Movilidad y estiramientos',
}
