// Colores del mapa: cada bloque tiene un color plano elegido a mano (no se usa ninguna textura del juego).
// La hierba, las hojas y el agua cambian de tono según el bioma, como en los mapas de siempre.

export const KIND = { plain: 0, grass: 1, foliage: 2, water: 3, skip: 4 } as const;
export type BlockColor = { r: number; g: number; b: number; kind: number };

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Bloques que no se pintan: se mira el de debajo. */
const SKIP = /(^|_)(air|light|barrier|structure_void|torch|button|lever|pressure_plate|tripwire|tripwire_hook|string|sign|banner|ladder|flower_pot|candle|skull|head|rod|chain|lantern|bars|pane|fence|fence_gate|wall|door|rail)$|^(short_grass|tall_grass|fern|large_fern|dead_bush|bush|firefly_bush|dandelion|poppy|blue_orchid|allium|azure_bluet|oxeye_daisy|cornflower|lily_of_the_valley|wither_rose|sunflower|lilac|rose_bush|peony|torchflower|pitcher_plant|pink_petals|wildflowers|leaf_litter|spore_blossom|hanging_roots|glow_lichen|vine|cobweb|brown_mushroom|red_mushroom|sapling|cactus_flower|redstone_wire|repeater|comparator|scaffolding|bell|end_rod|short_dry_grass|tall_dry_grass|sculk_vein|.*_sapling|.*_tulip|.*_roots|.*_sprouts|.*_fungus|.*_propagule|potted_.*)$/;

const DYE: Record<string, string> = {
  white: "#e9ecec", light_gray: "#8e8e86", gray: "#3e4447", black: "#15151a", brown: "#724728", red: "#a02722",
  orange: "#f07613", yellow: "#f8c627", lime: "#70b919", green: "#546d1b", cyan: "#158991", light_blue: "#3aafd9",
  blue: "#35399d", purple: "#792aac", magenta: "#bd44b3", pink: "#ed8dac",
};
const WOOD: Record<string, string> = {
  oak: "#a2834f", spruce: "#72552f", birch: "#c5b47b", jungle: "#a07351", acacia: "#a85a32", dark_oak: "#432b14",
  mangrove: "#753630", cherry: "#e2b3ac", bamboo: "#c2ad52", pale_oak: "#e3d9d8", crimson: "#653147", warped: "#2b6963",
};
const LOG: Record<string, string> = {
  oak: "#6b5231", spruce: "#3b2812", birch: "#d7d3cb", jungle: "#554419", acacia: "#676157", dark_oak: "#3c2f1a",
  mangrove: "#544329", cherry: "#371a25", pale_oak: "#58504f", crimson: "#5c1f35", warped: "#3a3a4d",
};

/** Reglas en orden: gana la primera que coincide. El tercer valor marca hierba, hojas o agua (se tiñen por bioma). */
const RULES: [RegExp, string, number?][] = [
  [/^(water|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/, "#3f76e4", KIND.water],
  [/^lily_pad$/, "#208030"],
  [/^lava$/, "#d4610c"], [/^magma_block$/, "#8e3f1f"], [/^(fire|campfire)$/, "#e89c2a"], [/^soul_(fire|campfire)$/, "#4fd4dd"],
  [/^grass_block$/, "#939393", KIND.grass], [/^(sugar_cane)$/, "#94c065"], [/^bamboo$/, "#5d9013"],
  [/^podzol$/, "#5b3f18"], [/^mycelium$/, "#6f6265"], [/^(snow|snow_block|powder_snow)$/, "#f9fefe"],
  [/^ice$/, "#91b7fd"], [/^packed_ice$/, "#8db4fa"], [/^blue_ice$/, "#74a7fd"], [/^frosted_ice$/, "#8cb5fc"],
  [/^(oak|jungle|acacia|dark_oak|mangrove)_leaves$/, "#8c8c8c", KIND.foliage],
  [/^spruce_leaves$/, "#395a39"], [/^birch_leaves$/, "#56723a"], [/^cherry_leaves$/, "#e5adc2"], [/^pale_oak_leaves$/, "#73796c"],
  [/^azalea_leaves$/, "#5a732c"], [/^flowering_azalea_leaves$/, "#646f3d"], [/leaves$/, "#8c8c8c", KIND.foliage],
  [/^(moss_block|moss_carpet)$/, "#596d2d"], [/^pale_moss/, "#6a7069"], [/^(azalea|flowering_azalea)$/, "#657c2f"],
  [/^sweet_berry_bush$/, "#2f5a32"], [/^cactus$/, "#567f2b"],
  [/^red_sand$/, "#be6621"], [/red_sandstone/, "#b5621f"], [/^sand$/, "#dbcfa3"], [/sandstone/, "#d8cb9b"],
  [/^gravel$/, "#837f7e"], [/^(dirt|rooted_dirt)$/, "#866043"], [/^coarse_dirt$/, "#77553b"],
  [/^mud$/, "#3c393c"], [/^(packed_mud|mud_brick.*)$/, "#8e6a4f"], [/^muddy_mangrove_roots$/, "#463a30"],
  [/^clay$/, "#a0a6b3"], [/^dirt_path$/, "#947a41"], [/^farmland$/, "#51300f"],
  [/^(wheat)$/, "#a69033"], [/^(carrots|potatoes|beetroots|melon_stem|pumpkin_stem|attached_.*|torchflower_crop|pitcher_crop)$/, "#3c8a2b"],
  [/^hay_block$/, "#a68b0c"], [/^(pumpkin|carved_pumpkin)$/, "#c67617"], [/^jack_o_lantern$/, "#d68b24"], [/^melon$/, "#6f9119"],
  [/^(stone|stone_slab|stone_stairs|infested_stone)$/, "#7d7d7d"], [/^smooth_stone/, "#9e9e9e"],
  [/^(cobblestone|infested_cobblestone)|^cobblestone_/, "#7f7f7f"], [/^mossy_cobblestone/, "#6e7663"],
  [/^mossy_stone_brick/, "#737969"], [/stone_brick/, "#7a7a7a"],
  [/^cobbled_deepslate/, "#4d4d50"], [/deepslate_(brick|tile)|polished_deepslate|chiseled_deepslate/, "#464647"], [/^deepslate$/, "#505053"],
  [/granite/, "#956756"], [/diorite/, "#bdbcbd"], [/andesite/, "#888989"], [/tuff/, "#6c6d66"], [/calcite/, "#dfe0dc"],
  [/dripstone/, "#866b5c"], [/basalt/, "#515156"], [/blackstone/, "#2a2328"], [/crying_obsidian/, "#200a3c"], [/obsidian/, "#0f0b19"],
  [/^bedrock$/, "#555555"], [/^reinforced_deepslate$/, "#50534f"],
  [/coal_ore/, "#696969"], [/iron_ore/, "#88817a"], [/copper_ore/, "#7c7d78"], [/gold_ore/, "#917f69"], [/redstone_ore/, "#855f5f"],
  [/emerald_ore/, "#6c8873"], [/lapis_ore/, "#677696"], [/diamond_ore/, "#798d8c"],
  [/^coal_block$/, "#101010"], [/^(iron_block|iron_trapdoor|heavy_weighted_pressure_plate)$/, "#dcdcdc"], [/^raw_iron_block$/, "#a6886b"],
  [/^gold_block$/, "#f6d03e"], [/^raw_gold_block$/, "#dda92f"], [/^diamond_block$/, "#62ede4"], [/^emerald_block$/, "#2acb58"],
  [/^redstone_block$/, "#af1805"], [/^lapis_block$/, "#1f438c"], [/^netherite_block$/, "#433d40"], [/^amethyst|budding_amethyst/, "#8662bf"],
  [/^raw_copper_block$/, "#9a6a4f"], [/oxidized.*copper|oxidized_/, "#52a385"], [/weathered.*copper|weathered_/, "#6c996e"],
  [/exposed.*copper|exposed_/, "#a17e68"], [/copper/, "#c06c50"],
  [/^(white|light_gray)_terracotta$/, "#d2b2a1"], [/^gray_terracotta$/, "#3a2a24"], [/^black_terracotta$/, "#251710"],
  [/^brown_terracotta$/, "#4d3324"], [/^red_terracotta$/, "#8f3d2f"], [/^orange_terracotta$/, "#a25426"], [/^yellow_terracotta$/, "#ba8523"],
  [/^lime_terracotta$/, "#687635"], [/^green_terracotta$/, "#4c532a"], [/^cyan_terracotta$/, "#575b5b"], [/^light_blue_terracotta$/, "#716d8a"],
  [/^blue_terracotta$/, "#4a3c5b"], [/^purple_terracotta$/, "#764656"], [/^magenta_terracotta$/, "#96586d"], [/^pink_terracotta$/, "#a24e4f"],
  [/^terracotta$/, "#985e44"],
  [/^netherrack$/, "#622626"], [/nether_(gold|quartz)_ore/, "#753a36"], [/^crimson_nylium$/, "#831f1f"], [/^warped_nylium$/, "#2b7265"],
  [/^nether_wart_block$/, "#730303"], [/^warped_wart_block$/, "#177879"], [/^soul_sand$/, "#513e33"], [/^soul_soil$/, "#4c3a2f"],
  [/red_nether_brick/, "#460709"], [/nether_brick/, "#2c161a"], [/^glowstone$/, "#ac8354"], [/^shroomlight$/, "#f19347"],
  [/froglight/, "#f6efd6"], [/^sea_lantern$/, "#acc8be"], [/^redstone_lamp$/, "#5f3a1f"], [/^(quartz|smooth_quartz|chiseled_quartz|bone_block)/, "#ece6df"],
  [/prismarine/, "#63ab9e"], [/^sponge$/, "#c4c04a"], [/^wet_sponge$/, "#abb546"],
  [/^end_stone/, "#dbde9e"], [/purpur/, "#aa7eaa"], [/chorus/, "#5e3a5e"],
  [/^red_mushroom_block$/, "#c82f2d"], [/^brown_mushroom_block$/, "#957051"], [/^mushroom_stem$/, "#cbc4b9"],
  [/sculk/, "#0d1e24"], [/coral_block$|coral$|coral_fan$/, "#c9588f"], [/^dried_kelp_block$/, "#32392a"],
  [/^(bricks|brick_slab|brick_stairs)$/, "#966253"], [/^bookshelf$|^chiseled_bookshelf$/, "#75603a"],
  [/^(crafting_table|fletching_table|cartography_table|smithing_table|loom|composter|barrel|chest|trapped_chest|lectern|note_block|jukebox|beehive|bee_nest)$/, "#8f6b3c"],
  [/^(furnace|blast_furnace|smoker|dispenser|dropper|observer|piston|sticky_piston|stonecutter|grindstone)$/, "#6e6e6e"],
  [/^(anvil|chipped_anvil|damaged_anvil|cauldron|hopper|iron_door)$/, "#484848"], [/^tnt$/, "#b6402c"], [/^slime_block$/, "#70b05c"],
  [/^honey(comb)?_block$/, "#e5941d"], [/^enchanting_table$/, "#7d2f2f"], [/^beacon$/, "#75ddd7"], [/^target$/, "#e0aaa0"],
  [/^glass$|^tinted_glass$/, "#c0d6da"], [/^(ender_chest|respawn_anchor)$/, "#1a2a2d"], [/shulker_box$/, "#8b608b"], [/_bed$/, "#8f1a1a"],
  [/^scaffolding$/, "#b5975a"],
];

const cache = new Map<string, BlockColor>();
const mk = (h: string, kind: number = KIND.plain): BlockColor => { const [r, g, b] = hex(h); return { r, g, b, kind }; };
const NONE: BlockColor = { r: 0, g: 0, b: 0, kind: KIND.skip };

export function colorOf(name: string): BlockColor {
  let c = cache.get(name);
  if (c) return c;
  const n = name.replace(/^minecraft:/, "");
  c = undefined;
  if (!n || SKIP.test(n)) c = NONE;
  if (!c) {
    const dye = Object.keys(DYE).find((d) => n.startsWith(d + "_") && /(wool|carpet|concrete|concrete_powder|glazed_terracotta|stained_glass|candle_cake)$/.test(n));
    if (dye) c = mk(DYE[dye]);
  }
  if (!c) for (const [re, h, kind] of RULES) if (re.test(n)) { c = mk(h, kind); break; }
  if (!c) {
    // Maderas: troncos por un lado, tablones y derivados por otro
    const wood = Object.keys(WOOD).sort((a, b) => b.length - a.length).find((w) => n === w + "_planks" || n.startsWith(w + "_") || n.startsWith("stripped_" + w + "_"));
    if (wood) c = mk(/(_log|_wood|_stem|_hyphae)$/.test(n) && !n.startsWith("stripped_") ? LOG[wood] ?? WOOD[wood] : WOOD[wood]);
  }
  if (!c) c = mk(/trapdoor|carpet|slab|stairs/.test(n) ? "#8a8a8a" : "#7d7d7d"); // desconocido: piedra, mejor que un agujero
  cache.set(name, c);
  return c;
}

export type Tint = { grass: [number, number, number]; foliage: [number, number, number]; water: [number, number, number] };
const T = (grass: string, foliage: string, water = "#3f76e4"): Tint => ({ grass: hex(grass), foliage: hex(foliage), water: hex(water) });
const BIOMES: [RegExp, Tint][] = [
  [/mangrove_swamp/, T("#6a7039", "#8db127", "#3a7a6a")], [/swamp/, T("#6a7039", "#6a7039", "#617b64")],
  [/badlands/, T("#90814d", "#9e814d")], [/desert|savanna/, T("#bfb755", "#aea42a")],
  [/bamboo_jungle|^jungle|sparse_jungle/, T("#59c93c", "#30bb0b")],
  [/dark_forest/, T("#507a32", "#59ae30")], [/pale_garden/, T("#778272", "#878d76", "#76889d")],
  [/cherry_grove/, T("#b6db61", "#b6db61", "#5db7ef")], [/meadow/, T("#83bb6d", "#63a948", "#0e4ecf")],
  [/birch/, T("#88bb67", "#6ba941")], [/flower_forest|^forest/, T("#79c05a", "#59ae30")],
  [/old_growth_(pine|spruce)|^taiga/, T("#86b783", "#68a464")],
  [/snowy|frozen|ice_spikes|grove|jagged|slopes/, T("#80b497", "#60a17b", "#3938c9")],
  [/windswept|stony/, T("#8ab689", "#6da36b")], [/mushroom/, T("#55c93f", "#2bbb0f")],
  [/warm_ocean/, T("#8eb971", "#71a74d", "#43d5ee")], [/lukewarm/, T("#8eb971", "#71a74d", "#45adf2")],
  [/cold_ocean/, T("#8eb971", "#71a74d", "#3d57d6")], [/ocean|river|beach/, T("#8eb971", "#71a74d")],
  [/lush_caves/, T("#b6db61", "#b6db61")],
];
const DEFAULT_TINT = T("#91bd59", "#77ab2f");
const tints = new Map<string, Tint>();
export function tintOf(biome: string): Tint {
  let t = tints.get(biome);
  if (!t) {
    const n = biome.replace(/^minecraft:/, "");
    t = BIOMES.find(([re]) => re.test(n))?.[1] ?? DEFAULT_TINT;
    tints.set(biome, t);
  }
  return t;
}
export { DEFAULT_TINT };
