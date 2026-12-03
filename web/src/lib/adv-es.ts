// Traducción propia de los logros más señalados (el registro del servidor los da en inglés).
// Los que no estén aquí se enseñan tal cual llegan.
const ES: Record<string, string> = {
  "Stone Age": "Edad de Piedra",
  "Getting an Upgrade": "Mejora de equipo",
  "Acquire Hardware": "Primer hierro",
  "Suit Up": "Vestido para la ocasión",
  "Hot Stuff": "Cubo de lava",
  "Isn't It Iron Pick": "Pico de hierro",
  "Not Today, Thank You": "Hoy no, gracias",
  "Ice Bucket Challenge": "Obsidiana en mano",
  "Diamonds!": "¡Diamantes!",
  "We Need to Go Deeper": "Hay que bajar más",
  "Cover Me with Diamonds": "Forrado de diamantes",
  "Enchanter": "Encantador",
  "Zombie Doctor": "Médico de zombis",
  "Eye Spy": "Fortaleza a la vista",
  "The End?": "¿El End?",
  "Free the End": "El End, liberado",
  "The Next Generation": "La siguiente generación",
  "The End... Again...": "El End… otra vez",
  "Sky's the Limit": "El cielo es el límite",
  "Monster Hunter": "Cazador de monstruos",
  "Sweet Dreams": "Dulces sueños",
  "Adventuring Time": "Hora de aventuras",
  "Return to Sender": "Devuelto al remitente",
  "Subspace Bubble": "Burbuja subespacial",
  "A Terrible Fortress": "Una fortaleza terrible",
  "Into Fire": "Al fuego",
  "Withering Heights": "Cumbres marchitas",
  "Beaconator": "Faro encendido",
  "Hero of the Village": "Héroe de la aldea",
  "Postmortal": "Postmortal",
};

export const advancementEs = (title: string): string => ES[title] ?? title;

/** Hitos de la crónica: el primero que consiga cada uno de estos logros hace historia. */
export const MILESTONES: Record<string, string> = {
  "We Need to Go Deeper": "Primer pie en el Nether",
  "Diamonds!": "Primeros diamantes de la edición",
  "Enchanter": "Primer encantamiento",
  "Eye Spy": "Fortaleza encontrada",
  "The End?": "Primer pie en el End",
  "Free the End": "El dragón ha caído",
  "Withering Heights": "Alguien ha invocado al Wither",
};
