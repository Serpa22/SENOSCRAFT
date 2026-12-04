// Paleta propia del mapa: cada bloque se pinta con un color plano elegido a mano por familias.
// No se usa ninguna textura del juego.

const BASE: Record<string, string> = {
  grass: "#5d8f3f", forest: "#3d6b33", darkleaf: "#2f5a35", spruce: "#35594a", birch: "#6d9a52", 
  cherry: "#e3a2c4", pale: "#b9bdb4",
  water: "#3a6ea5", water2: "#2f5d92", water3: "#254b7a", ice: "#a6c8ee", snow: "#f1f4f6",
  sand: "#d9cf9c", redsand: "#b8672d", gravel: "#8a8683", dirt: "#7a5a3c", mud: "#4b4039", 
  stone: "#7d7d7d", deepslate: "#4e4e52", granite: "#96685a", diorite: "#bfbfbf", andesite: "#8a8a8a", 
  blackstone: "#2b272e", obsidian: "#17121f", 
  terracotta: "#9a5a44", terra_light: "#c2a48a", 
  wood: "#a5814f", darkwood: "#4a3320", redwood: "#7b3a36", stonebrick: "#76767a",
  path: "#9a8456", farmland: "#5c3d24", crop: "#b7a633", 
  lava: "#e2681a", netherrack: "#6e2f2f", nylium_c: "#8c1f1f", nylium_w: "#1f7a70", 
  
  
  glass: "#bcd6de", 
  copper: "#c06a4c", 
  white: "#e6e8e8", light_gray: "#9a9a92", gray: "#474c50", black: "#17181c", brown: "#6f4627", red: "#a12a24",
  orange: "#e06c0a", yellow: "#f1c12a", lime: "#6fb51c", green: "#556d1c", cyan: "#158690", light_blue: "#3aa7d6",
  blue: "#35399a", purple: "#7526a6", magenta: "#b93eae", pink: "#e98aa8",
  sculk: "#0f2a33", moss: "#5a7a2c", 
};

export const BASE_NAMES = Object.keys(BASE);
const idx = (n: string) => BASE_NAMES.indexOf(n) + 1; // 0 = vacío

/** Bloques que no se pintan: se mira el de debajo. */
const SKIP = /(^|_)(air|light|barrier|structure_void|torch|button|lever|pressure_plate|tripwire|string|sign|banner|ladder|vine|lichen|flower_pot|candle|skull|head|rod|chain|lantern|bars|pane|fence|gate|wall|door|trapdoor|carpet)$|^(short_grass|tall_grass|fern|large_fern|dead_bush|bush|firefly_bush|dandelion|poppy|blue_orchid|allium|azure_bluet|oxeye_daisy|cornflower|lily_of_the_valley|wither_rose|sunflower|lilac|rose_bush|peony|torchflower|pitcher_plant|pink_petals|wildflowers|leaf_litter|spore_blossom|hanging_roots|glow_lichen|cobweb|brown_mushroom|red_mushroom|sugar_cane|bamboo|sapling|cactus_flower|sweet_berry_bush|redstone_wire|repeater|comparator|scaffolding|bell|lightning_rod|end_rod|iron_bars|glass_pane|.*_sapling|.*_tulip|.*_roots|.*_sprouts|.*_fungus|.*_propagule|.*_bed|.*_shulker_box)$/;

const DYES = ["white", "light_gray", "gray", "black", "brown", "red", "orange", "yellow", "lime", "green", "cyan", "light_blue", "blue", "purple", "magenta", "pink"];

/** Reglas en orden: gana la primera que coincide. */
const RULES: [RegExp, string][] = [
  [/^(water|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/, "water"],
  [/^lily_pad$/, "forest"],
  [/^(lava|magma_block)$/, "lava"], [/fire$|^campfire$/, "orange"],
  [/^(grass_block)$/, "grass"], [/^(podzol)$/, "dirt"], [/^mycelium$/, "gray"],
  [/^(snow|snow_block|powder_snow)$/, "snow"], [/ice$/, "ice"],
  [/^oak_leaves$/, "forest"], [/^dark_oak_leaves$/, "darkleaf"], [/^spruce_leaves$/, "spruce"], [/^birch_leaves$/, "birch"],
  [/^jungle_leaves$/, "grass"], [/^acacia_leaves$/, "birch"], [/^cherry_leaves$/, "cherry"], [/^mangrove_leaves$/, "forest"],
  [/^pale_oak_leaves$|^pale_moss/, "pale"], [/leaves$/, "birch"], [/^moss|^azalea|^flowering_azalea$/, "moss"],
  [/^red_sand(stone)?|^(cut_|chiseled_|smooth_)?red_sandstone/, "redsand"], [/sand(stone)?(_.*)?$|^sand$/, "sand"],
  [/^gravel$/, "gravel"], [/^(dirt|coarse_dirt|rooted_dirt)$/, "dirt"], [/^(mud|muddy_mangrove_roots)$|^packed_mud|^mud_brick/, "mud"],
  [/^clay$/, "light_gray"], [/^dirt_path$/, "path"], [/^farmland$/, "farmland"],
  [/^(wheat|carrots|potatoes|beetroots|torchflower_crop|pitcher_crop|melon_stem|pumpkin_stem|attached_.*)$/, "crop"],
  [/^hay_block$/, "yellow"], [/pumpkin|^jack_o_lantern$/, "orange"], [/^melon$/, "lime"], [/^cactus$/, "green"],
  [/deepslate/, "deepslate"], [/granite/, "granite"], [/diorite/, "diorite"], [/andesite/, "andesite"], [/^tuff|_tuff/, "andesite"],
  [/calcite/, "white"], [/basalt/, "deepslate"], [/blackstone/, "blackstone"], [/obsidian/, "obsidian"], [/^bedrock$/, "gray"],
  [/dripstone/, "granite"], [/sculk/, "sculk"], [/amethyst/, "purple"],
  [/^white_terracotta$|^light_gray_terracotta$/, "terra_light"], [/^(yellow|orange)_terracotta$/, "orange"],
  [/^red_terracotta$/, "red"], [/^brown_terracotta$/, "brown"], [/terracotta$/, "terracotta"],
  [/netherrack|nether_(gold|quartz)_ore/, "netherrack"], [/^crimson_nylium$|nether_wart/, "nylium_c"], [/^warped_nylium$|^warped_wart/, "nylium_w"],
  [/soul_s/, "brown"], [/nether_brick/, "blackstone"], [/^warped/, "nylium_w"], [/^crimson/, "nylium_c"],
  [/glowstone|shroomlight|froglight|sea_lantern|redstone_lamp/, "yellow"], [/quartz|bone_block/, "white"],
  [/^end_stone/, "sand"], [/purpur|chorus/, "magenta"],
  [/^red_mushroom_block$/, "red"], [/mushroom/, "brown"],
  [/coral/, "pink"], [/rail$/, "gravel"],
  [/^(dark_oak|spruce)_/, "darkwood"], [/^(mangrove|cherry|acacia)_/, "redwood"],
  [/^(oak|birch|jungle|bamboo|pale_oak)_|^stripped_|planks|^(crafting_table|chest|barrel|bookshelf|composter|lectern|loom|note_block|jukebox|beehive|bee_nest)$/, "wood"],
  [/^bricks?$|^brick_/, "terracotta"], [/stone_brick|^(cobblestone|mossy_cobblestone)|^smooth_stone|furnace|^smoker$|dispenser|dropper|observer|piston/, "stonebrick"],
  [/copper/, "copper"], [/^(iron_block|anvil|cauldron|hopper)$|^raw_iron_block$/, "white"], [/^gold_block$|^raw_gold_block$/, "yellow"],
  [/^diamond_block$/, "cyan"], [/^emerald_block$/, "lime"], [/^redstone_block$/, "red"], [/^lapis_block$/, "blue"],
  [/^coal_block$/, "black"], [/glass$/, "glass"],
  [/_ore$|^stone$|^infested_/, "stone"],
];

const cache = new Map<string, number>();

/** Índice de color base (1…N) de un bloque, o 0 si no se pinta (aire, hierbas, antorchas…). */
export function colorOf(name: string): number {
  let c = cache.get(name);
  if (c !== undefined) return c;
  const n = name.replace(/^minecraft:/, "");
  c = -1;
  if (SKIP.test(n)) c = 0;
  if (c < 0) {
    const dye = DYES.find((d) => n.startsWith(d + "_") && /(wool|concrete|concrete_powder|glazed_terracotta|stained_glass)$/.test(n));
    if (dye) c = idx(dye);
  }
  if (c < 0) for (const [re, base] of RULES) if (re.test(n)) { c = idx(base); break; }
  if (c < 0) c = idx("stone"); // desconocido: piedra, mejor que un agujero
  cache.set(name, c);
  return c;
}

export const WATER = idx("water");
const WATER_LEVELS = [idx("water"), idx("water2"), idx("water3")];
/** Agua según la profundidad (en bloques). */
export const waterIndex = (depth: number) => WATER_LEVELS[depth <= 3 ? 0 : depth <= 10 ? 1 : 2];

// Cada color base tiene tres tonos (sombra, normal, luz): índice final = (base − 1) × 3 + tono + 1.
export const SHADES = 3;
export const finalIndex = (base: number, shade: number) => (base - 1) * SHADES + shade + 1;

/** Paleta final para el PNG: [0] transparente y después 3 tonos por color base. */
export function rgbPalette(): Uint8Array {
  const out = new Uint8Array((BASE_NAMES.length * SHADES + 1) * 3);
  const f = [0.8, 1, 1.13];
  BASE_NAMES.forEach((k, i) => {
    const hex = BASE[k];
    for (let s = 0; s < SHADES; s++) {
      for (let ch = 0; ch < 3; ch++) {
        const v = parseInt(hex.slice(1 + ch * 2, 3 + ch * 2), 16);
        out[(i * SHADES + s + 1) * 3 + ch] = Math.min(255, Math.round(v * f[s]));
      }
    }
  });
  return out;
}
if (BASE_NAMES.length * SHADES + 1 > 256) throw new Error("La paleta no cabe en 8 bits");
