// How each player sprite sheet (assets/sprites/player_stand.png and player_sprite*.png)
// is sliced into standing and walking animations.
//
// Like EnemySheets.js, the sheets aren't uniform grids (especially with instruments sticking
// out to one side), so each frame has its own rect [x0, x1] in a row [y0, y1] and a
// horizontal anchor `ax` at the character's hood/body center. Every sheet scales from its
// `reference` character height so standing, walking, and every instrument stay the same size.

function row(y0, y1, cells) {
    return cells.map(([x0, x1, ax]) => ({
        x: x0,
        y: y0,
        w: x1 - x0,
        h: y1 - y0,
        ax: ax ?? (x0 + x1) / 2,
    }));
}

function walkSheet(path, reference, rows) {
    const [north, west, south, east] = rows;
    return {
        path,
        reference,
        animations: {
            walkNorth: { frames: row(...north), fps: 16, loop: true },
            walkWest: { frames: row(...west), fps: 16, loop: true },
            walkSouth: { frames: row(...south), fps: 16, loop: true },
            walkEast: { frames: row(...east), fps: 16, loop: true },
        },
    };
}

// Standing sprites (player_stand.png, 2580 x 1440): 4 poses in one row, ordered
// unarmed (none), guitar (violão), drum (tambor), flute (flauta).
export const PLAYER_STAND_SHEET = {
    path: "assets/sprites/player_stand.png",
    reference: 572,
    poses: {
        none: { x: 136, y: 392, w: 328, h: 572, ax: 302 },
        guitar: { x: 774, y: 392, w: 443, h: 571, ax: 972 },
        drum: { x: 1435, y: 392, w: 389, h: 572, ax: 1626 },
        flute: { x: 2063, y: 391, w: 412, h: 573, ax: 2274 },
    },
};

// Walking sprite sheets (4 rows: north, west, south, east; 8 frames per row), keyed by
// Weapon.name or "none" when unarmed.
export const PLAYER_WALK_SHEETS = {
    none: walkSheet("assets/sprites/player_sprite.png", 142, [
        [22, 168, [[31, 93, 64], [213, 279, 245], [389, 455, 423], [567, 638, 602], [751, 815, 781], [926, 993, 958], [1108, 1174, 1139], [1282, 1353, 1318]]],
        [205, 347, [[20, 109, 62], [211, 275, 242], [392, 453, 422], [563, 648, 600], [736, 825, 779], [928, 989, 958], [1108, 1170, 1138], [1279, 1364, 1318]]],
        [383, 525, [[32, 95, 64], [210, 276, 242], [385, 457, 423], [571, 636, 602], [749, 814, 780], [929, 996, 960], [1106, 1177, 1140], [1288, 1352, 1320]]],
        [564, 703, [[20, 105, 66], [211, 276, 245], [396, 456, 424], [558, 644, 604], [737, 825, 783], [933, 993, 962], [1109, 1172, 1142], [1274, 1364, 1321]]],
    ]),

    guitar: walkSheet("assets/sprites/player_sprite_violao.png", 282, [
        [34, 324, [[62, 232, 146], [425, 593, 514], [784, 953, 870], [1136, 1309, 1228], [1502, 1668, 1590], [1853, 2020, 1937], [2218, 2388, 2305], [2552, 2729, 2644]]],
        [399, 683, [[39, 215, 125], [425, 571, 486], [786, 930, 844], [1131, 1293, 1203], [1483, 1654, 1560], [1858, 2005, 1918], [2219, 2364, 2278], [2545, 2710, 2622]]],
        [758, 1040, [[41, 265, 157], [402, 622, 516], [763, 982, 875], [1121, 1341, 1233], [1478, 1699, 1593], [1838, 2057, 1951], [2187, 2402, 2304], [2544, 2760, 2660]]],
        [1120, 1398, [[14, 215, 109], [374, 551, 464], [731, 909, 820], [1090, 1292, 1182], [1447, 1642, 1537], [1809, 1985, 1902], [2168, 2343, 2261], [2506, 2709, 2630]]],
    ]),

    drum: walkSheet("assets/sprites/player_sprite_tambor.png", 281, [
        [19, 322, [[64, 195, 133], [412, 541, 475], [712, 844, 778], [1033, 1170, 1096], [1349, 1486, 1419], [1695, 1821, 1754], [2011, 2145, 2078], [2325, 2470, 2400]]],
        [393, 680, [[52, 257, 146], [412, 586, 472], [725, 898, 782], [1031, 1222, 1102], [1339, 1536, 1416], [1697, 1872, 1756], [2017, 2195, 2104], [2317, 2518, 2392]]],
        [758, 1039, [[84, 265, 153], [414, 604, 492], [720, 907, 792], [1051, 1230, 1121], [1367, 1546, 1438], [1702, 1893, 1777], [2011, 2191, 2089], [2339, 2511, 2410]]],
        [1126, 1405, [[38, 226, 148], [376, 563, 472], [687, 861, 770], [1000, 1199, 1116], [1323, 1512, 1420], [1662, 1851, 1770], [1974, 2137, 2070], [2292, 2489, 2408]]],
    ]),

    flute: walkSheet("assets/sprites/player_sprite_flauta.png", 283, [
        [37, 328, [[64, 179, 124], [394, 514, 454], [715, 836, 778], [1032, 1166, 1096], [1341, 1464, 1400], [1657, 1779, 1716], [1972, 2101, 2034], [2289, 2422, 2355]]],
        [402, 683, [[41, 207, 120], [385, 514, 448], [718, 846, 774], [1029, 1179, 1095], [1327, 1482, 1398], [1659, 1791, 1715], [1981, 2114, 2035], [2280, 2437, 2351]]],
        [759, 1042, [[41, 210, 124], [389, 542, 452], [697, 865, 778], [1030, 1196, 1106], [1330, 1488, 1402], [1644, 1809, 1720], [1967, 2127, 2044], [2280, 2454, 2354]]],
        // Start row 3 at y=1123 to skip a stray smudge above col 4.
        [1123, 1405, [[42, 199, 129], [394, 514, 458], [723, 838, 782], [1019, 1185, 1108], [1322, 1477, 1408], [1667, 1779, 1723], [1984, 2102, 2047], [2274, 2436, 2356]]],
    ]),
};
