// Ciudades con coordenadas, para buscar grupos públicos por distancia, y los grupos generales de las capitales.
const normalize = value => String(value || '').split(',')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// [ciudad, nombre del grupo general, latitud, longitud]
export const CAPITALS = [
  ['A Coruña', 'Orzán · A Coruña', 43.3623, -8.4115], ['Albacete', 'La Zona · Albacete', 38.9943, -1.8585],
  ['Alicante', 'El Barrio · Alicante', 38.3452, -0.481], ['Almería', 'Plaza de las Flores · Almería', 36.834, -2.4637],
  ['Ávila', 'La Muralla · Ávila', 40.6564, -4.6818], ['Badajoz', 'Plaza Alta · Badajoz', 38.8794, -6.9707],
  ['Barcelona', 'El Born · Barcelona', 41.3874, 2.1686], ['Bilbao', 'Siete Calles · Bilbao', 43.263, -2.935],
  ['Burgos', 'Las Llanas · Burgos', 42.3439, -3.6969], ['Cáceres', 'La Madrila · Cáceres', 39.4753, -6.3724],
  ['Cádiz', 'La Viña · Cádiz', 36.5271, -6.2886], ['Castellón', 'La Tasca · Castellón', 39.9864, -0.0513],
  ['Ceuta', 'El Revellín · Ceuta', 35.8894, -5.3213], ['Ciudad Real', 'Plaza Mayor · Ciudad Real', 38.9848, -3.9274],
  ['Córdoba', 'Las Tendillas · Córdoba', 37.8882, -4.7794], ['Cuenca', 'Casas Colgadas · Cuenca', 40.0704, -2.1374],
  ['Girona', 'Barri Vell · Girona', 41.9794, 2.8214], ['Granada', 'Calle Navas · Granada', 37.1773, -3.5986],
  ['Guadalajara', 'Calle Mayor · Guadalajara', 40.6329, -3.1669], ['Huelva', 'Plaza de las Monjas · Huelva', 37.2614, -6.9447],
  ['Huesca', 'El Coso · Huesca', 42.1362, -0.4087], ['Jaén', 'La Catedral · Jaén', 37.7796, -3.7849],
  ['Las Palmas de Gran Canaria', 'Vegueta · Las Palmas', 28.1235, -15.4363], ['León', 'Barrio Húmedo · León', 42.5987, -5.5671],
  ['Lleida', 'Carrer Major · Lleida', 41.6176, 0.62], ['Logroño', 'Calle Laurel · Logroño', 42.4627, -2.445],
  ['Lugo', 'Praza do Campo · Lugo', 43.0097, -7.5568], ['Madrid', 'De marcha por Madrid', 40.4168, -3.7038],
  ['Málaga', 'Calle Larios · Málaga', 36.7213, -4.4214], ['Melilla', 'El Pueblo · Melilla', 35.2923, -2.9381],
  ['Murcia', 'Las Flores · Murcia', 37.9922, -1.1307], ['Ourense', 'Os Viños · Ourense', 42.3358, -7.8639],
  ['Oviedo', 'Bulevar de la Sidra · Oviedo', 43.3614, -5.8494], ['Palencia', 'Calle Mayor · Palencia', 42.0095, -4.5288],
  ['Palma', 'Sa Llotja · Palma', 39.5696, 2.6502], ['Pamplona', 'Lo Viejo · Pamplona', 42.8125, -1.6458],
  ['Pontevedra', 'A Ferrería · Pontevedra', 42.431, -8.6446], ['Salamanca', 'Plaza Mayor · Salamanca', 40.9701, -5.6635],
  ['San Sebastián', 'Parte Vieja · Donostia', 43.3183, -1.9812], ['Santa Cruz de Tenerife', 'La Noria · Santa Cruz', 28.4636, -16.2518],
  ['Santander', 'Cañadío · Santander', 43.4623, -3.8099], ['Segovia', 'El Acueducto · Segovia', 40.9429, -4.1088],
  ['Sevilla', 'La Alfalfa · Sevilla', 37.3891, -5.9845], ['Soria', 'El Collado · Soria', 41.7636, -2.4649],
  ['Tarragona', 'Part Alta · Tarragona', 41.1189, 1.2445], ['Teruel', 'El Torico · Teruel', 40.3456, -1.1065],
  ['Toledo', 'Zocodover · Toledo', 39.8628, -4.0273], ['Valencia', 'El Carmen · Valencia', 39.4699, -0.3763],
  ['Valladolid', 'La Antigua · Valladolid', 41.6523, -4.7245], ['Vitoria-Gasteiz', 'La Kutxi · Vitoria', 42.8467, -2.6716],
  ['Zamora', 'Los Herreros · Zamora', 41.5035, -5.7446], ['Zaragoza', 'El Tubo · Zaragoza', 41.6488, -0.8891]
];

// Otras ciudades grandes, para que sus grupos también salgan al buscar por distancia.
const OTHERS = {
  'vigo': [42.2406, -8.7207], 'gijon': [43.5322, -5.6611], 'elche': [38.2669, -0.6984], 'cartagena': [37.6257, -0.9966],
  'jerez de la frontera': [36.685, -6.1261], 'l hospitalet de llobregat': [41.3596, 2.0997], 'badalona': [41.45, 2.2474],
  'terrassa': [41.5632, 2.0089], 'sabadell': [41.5433, 2.1094], 'mostoles': [40.3223, -3.8649], 'alcala de henares': [40.4818, -3.3643],
  'fuenlabrada': [40.2842, -3.7942], 'leganes': [40.3272, -3.7635], 'getafe': [40.3057, -3.7329], 'alcorcon': [40.3459, -3.8249],
  'marbella': [36.5101, -4.8825], 'algeciras': [36.1408, -5.4562], 'santiago de compostela': [42.8782, -8.5448], 'ferrol': [43.4831, -8.2369],
  'torrejon de ardoz': [40.4581, -3.4797], 'reus': [41.1561, 1.1069], 'dos hermanas': [37.2865, -5.9209], 'benidorm': [38.5411, -0.1225],
  'ponferrada': [42.5466, -6.5962], 'aviles': [43.5547, -5.9248], 'getxo': [43.3567, -3.0117], 'torrevieja': [37.9787, -0.6822],
  'lorca': [37.6772, -1.7008], 'mataro': [41.5381, 2.4447], 'talavera de la reina': [39.9635, -4.8308], 'merida': [38.9161, -6.3437],
  'irun': [43.339, -1.7896], 'las rozas': [40.4929, -3.8737], 'pozuelo de alarcon': [40.4351, -3.8137], 'alcobendas': [40.5475, -3.642],
  'majadahonda': [40.4735, -3.8718], 'san cristobal de la laguna': [28.4874, -16.3159], 'telde': [27.9924, -15.4194], 'ibiza': [38.9067, 1.4206],
  'calahorra': [42.3054, -1.9654], 'jaca': [42.5705, -0.5492], 'ronda': [36.7462, -5.1612], 'linares': [38.0951, -3.6359]
};
const ALIASES = { 'la coruna': 'a coruna', 'coruna': 'a coruna', 'alacant': 'alicante', 'castellon de la plana': 'castellon', 'castello': 'castellon', 'castello de la plana': 'castellon',
  'gerona': 'girona', 'lerida': 'lleida', 'orense': 'ourense', 'palma de mallorca': 'palma', 'donostia': 'san sebastian', 'donostia san sebastian': 'san sebastian',
  'vitoria': 'vitoria gasteiz', 'gasteiz': 'vitoria gasteiz', 'las palmas': 'las palmas de gran canaria', 'santa cruz': 'santa cruz de tenerife', 'iruna': 'pamplona',
  'jerez': 'jerez de la frontera', 'hospitalet': 'l hospitalet de llobregat', 'la laguna': 'san cristobal de la laguna', 'eivissa': 'ibiza', 'talavera': 'talavera de la reina' };
const COORDS = { ...OTHERS };
for (const [city, , lat, lon] of CAPITALS) COORDS[normalize(city)] = [lat, lon];

export function cityCoords(city) {
  const key = normalize(city);
  const found = COORDS[ALIASES[key] || key];
  return found ? { lat: found[0], lon: found[1] } : null;
}

// Ciudades y municipios que se marcan con su etiqueta en las noticias. Quedan fuera los que se confunden con otra cosa (Ronda, Lorca, Linares…).
const TAGGED = [...CAPITALS.map(([city]) => city), 'Vigo', 'Gijón', 'Elche', 'Cartagena', 'Jerez de la Frontera', "L'Hospitalet", 'Badalona', 'Terrassa', 'Sabadell', 'Móstoles', 'Alcalá de Henares', 'Fuenlabrada', 'Leganés', 'Getafe', 'Alcorcón', 'Marbella', 'Algeciras', 'Santiago de Compostela', 'Ferrol', 'Torrejón de Ardoz', 'Reus', 'Dos Hermanas', 'Benidorm', 'Ponferrada', 'Avilés', 'Getxo', 'Torrevieja', 'Mataró', 'Talavera de la Reina', 'Mérida', 'Irún', 'Las Rozas', 'Pozuelo de Alarcón', 'Alcobendas', 'Majadahonda', 'La Laguna', 'Telde', 'Ibiza', 'Calahorra', 'Jaca',
  'Rivas', 'Navalcarnero', 'Santa Coloma de Gramenet', 'Gavà', 'Molins de Rei', 'Sant Feliu', 'Sant Just', 'Sant Vicenç dels Horts', 'Tiana', 'Corbera', 'Armilla', 'Motril', 'Barbate', 'Barbastro', 'Arrecife', 'La Vila Joiosa', 'La Nucía', 'Picassent', 'Tarancón', 'Horcajo de Santiago', 'Valverde de Júcar', 'Ocaña', 'Ribeira', 'Ruesga', 'San Javier', 'Pilar de la Horadada', 'Los Realejos', 'Valencia de Don Juan', 'Torrelavega', 'Sanabria'];
// Otras formas de escribirlas llevan la misma etiqueta, para que se encuentren juntas.
const SPELLINGS = { 'València': 'Valencia', 'Alacant': 'Alicante', 'Castelló': 'Castellón', 'La Coruña': 'A Coruña', 'Coruña': 'A Coruña', 'Donostia': 'San Sebastián', 'Vitoria': 'Vitoria-Gasteiz', 'Gerona': 'Girona', 'Lérida': 'Lleida', 'Orense': 'Ourense', 'Iruña': 'Pamplona', 'Las Palmas': 'Las Palmas de Gran Canaria', 'Talavera': 'Talavera de la Reina', 'L’Hospitalet': "L'Hospitalet", 'Jerez': 'Jerez de la Frontera', 'Compostela': 'Santiago de Compostela' };
const FORMS = [...TAGGED.map(city => [city, city]), ...Object.entries(SPELLINGS)].sort((a, b) => b[0].length - a[0].length);
// Los nombres largos van antes: «Valencia de Don Juan» no es Valencia. «Castilla y León» es una comunidad, «Banco Santander» una empresa y «Más Madrid» un partido.
const CITY = new RegExp(`(?<![\\p{L}\\d#@]|Castilla y |Banco |Más |Álvarez de )(?:${FORMS.map(([form]) => form).join('|')})(?![\\p{L}\\d])`, 'gu'), CITY_OF = new Map(FORMS);
const cityTag = city => '#' + city.split(/[^\p{L}\d]+/u).map(word => word[0].toUpperCase() + word.slice(1)).join('');
export const cityTags = (text, limit = 3) => [...new Set([...text.matchAll(CITY)].map(match => cityTag(CITY_OF.get(match[0]))))].slice(0, limit);
