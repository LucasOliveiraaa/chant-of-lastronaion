import Sprites from "../../../engine/assets/Sprites.js";
import Vector2 from "../../../engine/math/Vector2.js";

// One corner of a room in room_walls.png, in sprite pixels. Drawn at this size times ROOM_ART_SCALE_X and ROOM_ART_SCALE_Y.
export const ROOM_ART_SIZE = Object.freeze(new Vector2(234, 156));
const WALL_SIZE = ROOM_ART_SIZE;

export const WALL_STYLES = Object.freeze({
    BRICKS: "bricks",
    CRACKED_BRICKS: "crackedBricks",
    ROPES: "ropes",
    BLOODY_WALLS: "bloodyWalls",
});

const WALL_CLIPS = Object.freeze({
    [WALL_STYLES.BRICKS]: new Vector2(0, 0),
    [WALL_STYLES.CRACKED_BRICKS]: new Vector2(234, 0),
    [WALL_STYLES.ROPES]: new Vector2(0, 156),
    [WALL_STYLES.BLOODY_WALLS]: new Vector2(234, 156),
});

let wallSpritesPromise = null;

export function isWallStyle(style) {
    return Object.values(WALL_STYLES).includes(style);
}

export function loadRoomWallSprites() {
    wallSpritesPromise ??= (async () => {
        const sprites = Sprites.getInstance();
        const sheet = await sprites.loadSpriteSheet("assets/sprites/room_walls.png", "RoomSheet");
        return Object.fromEntries(
            Object.entries(WALL_CLIPS).map(([style, position]) => [
                style,
                sprites.defineSprite(sheet, position, WALL_SIZE, `RoomWall:${style}`),
            ])
        );
    })();

    return wallSpritesPromise;
}
