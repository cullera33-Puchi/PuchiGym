/**
 * Alimentos frescos y básicos precargados (v0.8.0): unos 100 genéricos, sin marca, para no tener que darlos de
 * alta. Valores medios por 100 g o 100 ml, redondeados, de tablas de composición de alimentos (BEDCA y
 * equivalentes). Son orientativos: se pueden corregir en la app como cualquier producto.
 *
 * Columnas: identificador, nombre, unidad, kcal, proteínas, hidratos, azúcares, grasas, fibra, sal, ración
 * habitual (nombre y cantidad) y si no rompe el ayuno.
 */
import type { Producto, Unidad } from './tipos'

type Fila = [string, string, Unidad, number, number, number, number, number, number, number, string, number, boolean?]

const FILAS: Fila[] = [
  // Fruta
  ['manzana', 'Manzana', 'g', 52, 0.3, 12, 10.4, 0.2, 2.4, 0, '1 manzana', 180],
  ['pera', 'Pera', 'g', 57, 0.4, 13, 9.8, 0.1, 3.1, 0, '1 pera', 170],
  ['platano', 'Plátano', 'g', 89, 1.1, 20, 12.2, 0.3, 2.6, 0, '1 plátano', 120],
  ['naranja', 'Naranja', 'g', 47, 0.9, 9.5, 9.4, 0.1, 2.4, 0, '1 naranja', 150],
  ['mandarina', 'Mandarina', 'g', 53, 0.8, 11.5, 10.6, 0.3, 1.8, 0, '1 mandarina', 70],
  ['kiwi', 'Kiwi', 'g', 61, 1.1, 12.5, 9, 0.5, 3, 0, '1 kiwi', 75],
  ['fresas', 'Fresas', 'g', 32, 0.7, 6, 4.9, 0.3, 2, 0, '1 bol', 150],
  ['uvas', 'Uvas', 'g', 69, 0.7, 16.5, 15.5, 0.2, 0.9, 0, '1 racimo', 150],
  ['melon', 'Melón', 'g', 34, 0.8, 7.5, 7.9, 0.2, 0.9, 0, '1 tajada', 200],
  ['sandia', 'Sandía', 'g', 30, 0.6, 7, 6.2, 0.2, 0.4, 0, '1 tajada', 250],
  ['melocoton', 'Melocotón', 'g', 39, 0.9, 8.5, 8.4, 0.3, 1.5, 0, '1 melocotón', 150],
  ['pina', 'Piña', 'g', 50, 0.5, 11.5, 9.9, 0.1, 1.4, 0, '1 rodaja', 100],
  ['arandanos', 'Arándanos', 'g', 57, 0.7, 12, 10, 0.3, 2.4, 0, '1 tarrina', 125],
  ['cerezas', 'Cerezas', 'g', 63, 1.1, 14, 12.8, 0.2, 2.1, 0, '1 bol', 150],
  ['mango', 'Mango', 'g', 60, 0.8, 13.5, 13.7, 0.4, 1.6, 0, 'Medio mango', 150],
  ['ciruela', 'Ciruela', 'g', 46, 0.7, 10, 9.9, 0.3, 1.4, 0, '1 ciruela', 60],
  ['aguacate', 'Aguacate', 'g', 160, 2, 1.8, 0.7, 14.7, 6.7, 0, 'Medio aguacate', 100],
  ['limon', 'Limón', 'g', 29, 1.1, 6.5, 2.5, 0.3, 2.8, 0, '1 limón', 60],
  // Verdura y hortaliza
  ['tomate', 'Tomate', 'g', 18, 0.9, 3.5, 2.6, 0.2, 1.2, 0, '1 tomate', 150],
  ['lechuga', 'Lechuga', 'g', 15, 1.4, 1.5, 0.8, 0.2, 1.3, 0, '1 plato', 80],
  ['pepino', 'Pepino', 'g', 15, 0.7, 3, 1.7, 0.1, 0.5, 0, 'Medio pepino', 150],
  ['zanahoria', 'Zanahoria', 'g', 41, 0.9, 8, 4.7, 0.2, 2.8, 0.1, '1 zanahoria', 80],
  ['cebolla', 'Cebolla', 'g', 40, 1.1, 8, 4.2, 0.1, 1.7, 0, '1 cebolla', 150],
  ['pimiento-rojo', 'Pimiento rojo', 'g', 31, 1, 6, 4.2, 0.3, 2.1, 0, '1 pimiento', 150],
  ['pimiento-verde', 'Pimiento verde', 'g', 20, 0.9, 4.6, 2.4, 0.2, 1.7, 0, '1 pimiento', 120],
  ['calabacin', 'Calabacín', 'g', 17, 1.2, 3.1, 2.5, 0.3, 1, 0, '1 calabacín', 250],
  ['berenjena', 'Berenjena', 'g', 25, 1, 5.9, 3.5, 0.2, 3, 0, '1 berenjena', 250],
  ['brocoli', 'Brócoli', 'g', 34, 2.8, 4.4, 1.7, 0.4, 2.6, 0.1, '1 plato', 200],
  ['coliflor', 'Coliflor', 'g', 25, 1.9, 3, 1.9, 0.3, 2, 0.1, '1 plato', 200],
  ['espinacas', 'Espinacas', 'g', 23, 2.9, 1.4, 0.4, 0.4, 2.2, 0.2, '1 plato', 150],
  ['judias-verdes', 'Judías verdes', 'g', 31, 1.8, 4.3, 3.3, 0.2, 2.7, 0, '1 plato', 200],
  ['champinones', 'Champiñones', 'g', 22, 3.1, 2.3, 2, 0.3, 1, 0, '1 bandeja', 150],
  ['esparragos', 'Espárragos verdes', 'g', 20, 2.2, 2, 1.9, 0.1, 2.1, 0, '1 manojo', 150],
  ['calabaza', 'Calabaza', 'g', 26, 1, 6.5, 2.8, 0.1, 0.5, 0, '1 plato', 200],
  ['patata', 'Patata', 'g', 77, 2, 17, 0.8, 0.1, 2.2, 0, '1 patata', 200],
  ['boniato', 'Boniato', 'g', 86, 1.6, 20, 4.2, 0.1, 3, 0.1, '1 boniato', 200],
  ['guisantes', 'Guisantes', 'g', 81, 5.4, 14.5, 5.7, 0.4, 5.1, 0, '1 plato', 150],
  ['maiz', 'Maíz dulce en lata', 'g', 80, 2.9, 15, 4.5, 1.2, 2.4, 0.5, '1 lata', 140],
  ['ajo', 'Ajo', 'g', 149, 6.4, 30, 1, 0.5, 2.1, 0, '1 diente', 5],
  ['gazpacho', 'Gazpacho', 'ml', 45, 0.9, 4, 3.5, 2.8, 1, 0.8, '1 vaso', 250],
  // Legumbre (cocida, de bote)
  ['garbanzos', 'Garbanzos cocidos', 'g', 140, 7.5, 19, 1, 2.4, 6.5, 0.6, '1 plato', 200],
  ['lentejas', 'Lentejas cocidas', 'g', 116, 9, 17, 1.8, 0.4, 7.9, 0.5, '1 plato', 200],
  ['alubias', 'Alubias cocidas', 'g', 110, 7.5, 15, 0.5, 0.5, 6.5, 0.6, '1 plato', 200],
  // Cereales, pan y pasta
  ['arroz', 'Arroz blanco (en crudo)', 'g', 354, 7, 78, 0.2, 0.6, 1.4, 0, '1 ración', 80],
  ['arroz-cocido', 'Arroz blanco cocido', 'g', 130, 2.7, 28, 0.1, 0.3, 0.4, 0, '1 plato', 200],
  ['arroz-integral', 'Arroz integral (en crudo)', 'g', 350, 7.5, 73, 0.8, 2.7, 3.5, 0, '1 ración', 80],
  ['pasta', 'Pasta (en crudo)', 'g', 359, 12.5, 71, 3, 1.5, 3, 0, '1 ración', 80],
  ['pasta-cocida', 'Pasta cocida', 'g', 158, 5.8, 31, 0.6, 0.9, 1.8, 0, '1 plato', 200],
  ['pan', 'Pan blanco de barra', 'g', 270, 9, 52, 2, 1.6, 3, 1.3, '1 trozo', 60],
  ['pan-integral', 'Pan integral', 'g', 247, 10, 43, 4, 2.5, 7, 1.2, '1 rebanada', 40],
  ['pan-molde', 'Pan de molde blanco', 'g', 265, 8.5, 47, 5, 4, 3, 1.1, '1 rebanada', 25],
  ['avena', 'Copos de avena', 'g', 372, 13.5, 59, 1, 7, 10, 0, '1 ración', 40],
  ['quinoa', 'Quinoa (en crudo)', 'g', 368, 14, 64, 0, 6, 7, 0, '1 ración', 60],
  ['cuscus', 'Cuscús (en crudo)', 'g', 360, 12.8, 72, 0.5, 0.6, 5, 0, '1 ración', 70],
  ['tortilla-trigo', 'Tortilla de trigo', 'g', 300, 8.5, 50, 2.5, 7, 2.6, 1.2, '1 tortilla', 60],
  ['cereales', 'Copos de maíz', 'g', 378, 7, 84, 8, 0.9, 3, 1.1, '1 bol', 30],
  ['muesli', 'Muesli con fruta', 'g', 350, 9, 61, 21, 6, 8, 0.1, '1 bol', 40],
  ['galletas-maria', 'Galletas María', 'g', 430, 7, 74, 20, 11, 3, 0.6, '1 galleta', 6],
  ['croissant', 'Cruasán', 'g', 410, 8, 46, 8, 21, 2.5, 1, '1 cruasán', 60],
  // Carne
  ['pechuga-pollo', 'Pechuga de pollo', 'g', 110, 23, 0, 0, 1.9, 0, 0.2, '1 filete', 150],
  ['muslo-pollo', 'Muslo de pollo sin piel', 'g', 121, 19.7, 0, 0, 4.1, 0, 0.2, '1 muslo', 150],
  ['pavo', 'Pechuga de pavo', 'g', 107, 24, 0, 0, 1, 0, 0.2, '1 filete', 150],
  ['ternera', 'Filete de ternera', 'g', 131, 21, 0, 0, 5.2, 0, 0.2, '1 filete', 150],
  ['picada', 'Carne picada de vacuno', 'g', 215, 18.5, 0, 0, 15.5, 0, 0.2, '1 ración', 125],
  ['lomo-cerdo', 'Lomo de cerdo', 'g', 143, 21, 0, 0, 6.3, 0, 0.2, '1 filete', 150],
  ['solomillo-cerdo', 'Solomillo de cerdo', 'g', 120, 21, 0, 0, 3.6, 0, 0.2, '1 ración', 150],
  // Fiambre
  ['jamon-serrano', 'Jamón serrano', 'g', 241, 30.5, 0, 0, 13, 0, 4.5, '1 ración', 30],
  ['jamon-cocido', 'Jamón cocido', 'g', 110, 19, 1, 1, 3.5, 0, 2, '2 lonchas', 30],
  ['pavo-lonchas', 'Pechuga de pavo en lonchas', 'g', 100, 18, 2.5, 1.5, 2, 0, 2, '2 lonchas', 30],
  ['chorizo', 'Chorizo', 'g', 455, 24, 2, 1, 39, 0, 4.5, '1 ración', 30],
  // Pescado y marisco
  ['salmon', 'Salmón', 'g', 208, 20, 0, 0, 13.4, 0, 0.2, '1 lomo', 150],
  ['merluza', 'Merluza', 'g', 80, 17, 0, 0, 1.3, 0, 0.3, '1 ración', 150],
  ['bacalao', 'Bacalao fresco', 'g', 82, 18, 0, 0, 0.7, 0, 0.3, '1 lomo', 150],
  ['dorada', 'Dorada', 'g', 100, 20, 0, 0, 2, 0, 0.2, '1 ración', 150],
  ['atun', 'Atún fresco', 'g', 130, 23, 0, 0, 4, 0, 0.1, '1 filete', 150],
  ['atun-natural', 'Atún en lata al natural, escurrido', 'g', 106, 25, 0, 0, 0.8, 0, 0.8, '1 lata', 56],
  ['atun-aceite', 'Atún en aceite de oliva, escurrido', 'g', 190, 26, 0, 0, 9.5, 0, 0.9, '1 lata', 52],
  ['sardinas', 'Sardinas en aceite, escurridas', 'g', 210, 24, 0, 0, 12.5, 0, 0.9, '1 lata', 85],
  ['langostinos', 'Langostinos cocidos', 'g', 100, 22, 0, 0, 1.4, 0, 1, '1 ración', 150],
  // Huevos
  ['huevo', 'Huevo', 'g', 143, 12.6, 0.7, 0.4, 9.5, 0, 0.4, '1 huevo', 55],
  ['clara', 'Clara de huevo', 'g', 52, 11, 0.7, 0.7, 0.2, 0, 0.4, '1 clara', 33],
  ['tortilla-patatas', 'Tortilla de patatas', 'g', 170, 6.3, 13, 0.5, 10.5, 1.3, 0.8, '1 pincho', 120],
  // Lácteos y bebidas vegetales
  ['leche-entera', 'Leche entera', 'ml', 64, 3.2, 4.7, 4.7, 3.6, 0, 0.1, '1 vaso', 250],
  ['leche-semi', 'Leche semidesnatada', 'ml', 46, 3.3, 4.8, 4.8, 1.6, 0, 0.1, '1 vaso', 250],
  ['leche-desnatada', 'Leche desnatada', 'ml', 35, 3.4, 5, 5, 0.2, 0, 0.1, '1 vaso', 250],
  ['bebida-avena', 'Bebida de avena', 'ml', 45, 1, 7, 4, 1.5, 0.5, 0.1, '1 vaso', 250],
  ['bebida-soja', 'Bebida de soja', 'ml', 40, 3.3, 2.5, 2.1, 1.8, 0.6, 0.1, '1 vaso', 250],
  ['yogur-natural', 'Yogur natural', 'g', 61, 3.5, 4.7, 4.7, 3.2, 0, 0.1, '1 yogur', 125],
  ['yogur-desnatado', 'Yogur natural desnatado', 'g', 43, 4.5, 5.8, 5.8, 0.2, 0, 0.1, '1 yogur', 125],
  ['yogur-griego', 'Yogur griego', 'g', 130, 3.6, 5, 5, 10.2, 0, 0.1, '1 yogur', 125],
  ['skyr', 'Skyr natural', 'g', 63, 11, 3.9, 3.9, 0.2, 0, 0.1, '1 tarrina', 150],
  ['batido-0', 'Queso fresco batido 0 %', 'g', 46, 8, 3.6, 3.6, 0.1, 0, 0.1, '1 tarrina', 125],
  ['kefir', 'Kéfir', 'g', 57, 3.3, 4, 4, 3, 0, 0.1, '1 vaso', 200],
  ['queso-fresco', 'Queso fresco', 'g', 180, 12, 3, 3, 13.5, 0, 0.8, '1 ración', 80],
  ['requeson', 'Requesón', 'g', 98, 11, 3.5, 3, 4.5, 0, 0.3, '1 ración', 100],
  ['mozzarella', 'Mozzarella fresca', 'g', 254, 18, 1.5, 1, 19.5, 0, 0.6, '1 bola', 125],
  ['queso-semicurado', 'Queso semicurado', 'g', 360, 23, 0.5, 0.5, 29.5, 0, 1.6, '1 ración', 30],
  ['queso-curado', 'Queso curado', 'g', 400, 26, 0.5, 0.5, 33, 0, 1.8, '1 ración', 30],
  ['mantequilla', 'Mantequilla', 'g', 740, 0.7, 0.7, 0.7, 82, 0, 0, '1 porción', 10],
  // Frutos secos y semillas
  ['almendras', 'Almendras', 'g', 600, 21, 9, 4.4, 52, 12.5, 0, '1 puñado', 30],
  ['nueces', 'Nueces', 'g', 680, 15, 7, 2.6, 65, 6.7, 0, '1 puñado', 30],
  ['cacahuetes', 'Cacahuetes tostados', 'g', 590, 25, 8, 4.7, 49, 8.5, 0, '1 puñado', 30],
  ['pistachos', 'Pistachos', 'g', 574, 20, 17, 7.7, 45, 10.3, 0, '1 puñado', 30],
  ['crema-cacahuete', 'Crema de cacahuete', 'g', 612, 25, 12, 6, 50, 7, 0, '1 cucharada', 15],
  ['chia', 'Semillas de chía', 'g', 460, 17, 7.7, 0, 31, 34, 0, '1 cucharada', 15],
  ['datiles', 'Dátiles', 'g', 280, 2.5, 66, 63, 0.4, 7, 0, '1 dátil', 8],
  ['pasas', 'Pasas', 'g', 300, 3, 69, 59, 0.5, 3.7, 0, '1 puñado', 30],
  // Aceites y otros
  ['aceite-oliva', 'Aceite de oliva virgen extra', 'g', 900, 0, 0, 0, 100, 0, 0, '1 cucharada', 10],
  ['aceite-girasol', 'Aceite de girasol', 'g', 900, 0, 0, 0, 100, 0, 0, '1 cucharada', 10],
  ['aceitunas', 'Aceitunas verdes', 'g', 145, 1, 1, 0, 15, 3, 3.5, '1 puñado', 30],
  ['azucar', 'Azúcar', 'g', 400, 0, 100, 100, 0, 0, 0, '1 cucharadita', 5],
  ['miel', 'Miel', 'g', 330, 0.4, 82, 82, 0, 0, 0, '1 cucharada', 15],
  ['chocolate', 'Chocolate negro 70 %', 'g', 577, 8, 34, 25, 43, 11, 0, '1 onza', 6],
  ['patatas-bolsa', 'Patatas fritas de bolsa', 'g', 541, 6.5, 50, 0.5, 34, 4.5, 1.3, '1 ración', 30],
  // Bebidas
  ['agua', 'Agua', 'ml', 0, 0, 0, 0, 0, 0, 0, '1 vaso', 250, true],
  ['cafe-solo', 'Café solo', 'ml', 2, 0.1, 0, 0, 0, 0, 0, '1 café', 50, true],
  ['te', 'Té sin azúcar', 'ml', 1, 0, 0.2, 0, 0, 0, 0, '1 taza', 250, true],
  ['infusion', 'Infusión sin azúcar', 'ml', 1, 0, 0.2, 0, 0, 0, 0, '1 taza', 250, true],
  ['cafe-con-leche', 'Café con leche semidesnatada', 'ml', 35, 2.5, 3.6, 3.6, 1.2, 0, 0.1, '1 café con leche', 200],
  ['zumo-naranja', 'Zumo de naranja natural', 'ml', 45, 0.7, 10, 8.4, 0.2, 0.2, 0, '1 vaso', 200],
  ['cerveza', 'Cerveza', 'ml', 43, 0.5, 3.6, 0, 0, 0, 0, '1 caña', 200],
  ['cerveza-sin', 'Cerveza sin alcohol', 'ml', 22, 0.3, 5, 3, 0, 0, 0, '1 caña', 200],
  ['vino-tinto', 'Vino tinto', 'ml', 85, 0.1, 2.6, 0.6, 0, 0, 0, '1 copa', 150],
  ['cola', 'Refresco de cola', 'ml', 42, 0, 10.6, 10.6, 0, 0, 0, '1 lata', 330],
  ['cola-zero', 'Refresco de cola sin azúcar', 'ml', 0, 0, 0, 0, 0, 0, 0, '1 lata', 330],
]

export const PREFIJO_FRESCOS = 'fresco-'

/** Los alimentos frescos como productos de la app, sin marca ni supermercado */
export function productosFrescos(ahora: string): Producto[] {
  return FILAS.map(([id, nombre, unidad, kcal, proteinas, hidratos, azucares, grasas, fibra, sal, racion, cantidad, noRompe]) => ({
    id: `${PREFIJO_FRESCOS}${id}`,
    nombre,
    marca: null,
    supermercado: null,
    codigo: null,
    unidad,
    por100: { kcal, proteinas, hidratos, azucares, grasas, fibra, sal },
    racion: { nombre: racion, cantidad },
    no_rompe_ayuno: noRompe ?? false,
    origen: 'frescos',
    revisado: false,
    favorito: false,
    archivado: false,
    actualizado: ahora,
  }))
}
