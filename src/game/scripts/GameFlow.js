import Component from "../../engine/core/Component.js";
import GameObject from "../../engine/core/GameObject.js";
import Prefab from "../../engine/core/Prefab.js";
import Time from "../../engine/core/Time.js";
import Vector2 from "../../engine/math/Vector2.js";
import Rigidbody from "../../engine/physics/Rigidbody.js";
import DungeonManager from "./dungeon/DungeonManager.js";
import PlayerState from "./player/PlayerState.js";
import PlayerWeapon from "./player/PlayerWeapon.js";
import { showTitleScreen, showStoryScreen, showBossIntro, showPauseScreen } from "./gui/Screens.js";
import Input from "../../engine/input/Input.js";
import { RunStats, formatDuration } from "./RunStats.js";
import { clearNotices } from "./gui/Notices.js";
import World from "../../engine/core/World.js";
import BossPersonality from "./enemy/bosses/BossPersonality.js";
import { setHudVisible } from "./gui/Hud.js";
import { resetItemPool } from "./items/ItemPool.js";
import { clearSlowdown } from "./items/Slowdown.js";

const BACK_TO_TITLE = "Voltar ao início";

const ENDING = [
    "Após incontáveis provações, o peregrino finalmente alcançou o coração do templo.",
    "Entre os vestígios de uma fé esquecida e os corpos das criaturas que se opuseram à sua jornada, ergue-se a estátua de Lastronaion. Imóvel, silenciosa, ela aguardava.",
    "O peregrino, exausto de sua caminhada, aproximou-se. Tudo aquilo que havia enfrentado, cada sacrifício, cada ferida e cada passo dado em direção à iluminação, parecia convergir naquele instante.",
    "Ao tocar a estátua, o silêncio tomou o templo.",
    "As criaturas cessaram seus gritos. As paredes deixaram de estremecer. E, por um breve momento, não houve dor, medo ou sofrimento.",
    "O peregrino havia chegado ao seu destino.",
    "Mas a iluminação não era aquilo que imaginava.",
    "Diante de Lastronaion, não encontrou respostas, nem a paz que buscava. Apenas a certeza de que sua peregrinação jamais lhe pertenceu. Desde o primeiro passo, desde a primeira prece, algo o conduzia até ali.",
    "E agora, diante da entidade, já não restava caminho a percorrer.",
    "O templo havia recebido mais um devoto. E Lastronaion, mais uma alma.",
];

const DEATH = [
    "A peregrinação termina, mas a iluminação permanece distante.",
    "Tombado entre as ruínas do templo, o peregrino deixa para trás suas preces, seus sacrifícios e a esperança de alcançar Lastronaion.",
    "Talvez, em outra jornada, seja digno de alcançar aquilo que tanto buscava.",
];

// Which screen the game is on: the title, a journey being played, or its end (the statue
// was touched, or the player died). Off the "playing" state the game is paused and the
// player's controls are locked.
export class GameFlowManager extends Component {
    static TITLE = "title";
    static PLAYING = "playing";
    static ENDED = "ended";
    static DEAD = "dead";
    // A boss's name on a black screen before its fight.
    static BOSS_INTRO = "bossIntro";
    static PAUSED = "paused";
    /** Keys that pause and unpause. */
    static PAUSE_KEYS = ["Escape", "KeyP"];

    state = GameFlowManager.TITLE;

    #screen = null;
    /** Boss rooms already introduced this journey ("floor:instance"). */
    #introduced = new Set();

    get playerState() {
        return GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
    }

    start() {
        this.showTitle();
    }

    update() {
        const pausePressed = GameFlowManager.PAUSE_KEYS.some(key => Input.getKeyDown(key));
        if (this.state === GameFlowManager.PAUSED && pausePressed) {
            this.resume();
            return;
        }
        if (this.state !== GameFlowManager.PLAYING) {
            this.#pause();
            setHudVisible(false);
            return;
        }

        // Not during a room transition: the game is already frozen then.
        if (pausePressed && !DungeonManager.instance?.isTransitioning) {
            this.pause();
            return;
        }
        RunStats.time += Time.deltaTime;

        if (DungeonManager.instance?.gameEnded) this.#showEnding();
        else if (this.playerState?.isDead) this.#showDeath();
        else this.#introduceBoss();
    }

    // The first time a boss room is entered: as soon as the door is crossed, so the screen is
    // black before the room shows (the camera slides over behind it). Every boss in the room is
    // named.
    #introduceBoss() {
        const dungeon = DungeonManager.instance;
        const chamber = dungeon?.currentChamber;
        if (!chamber || chamber.enemiesAlive === 0) return;
        const key = `${dungeon.floor}:${chamber.instance}`;
        if (this.#introduced.has(key)) return;

        const bosses = World.getInstance().findObjectsByType(BossPersonality)
            .filter(personality => !personality.isDestroyed && isInside(personality.gameObject, chamber.gameObject));
        if (bosses.length === 0) return;
        this.#introduced.add(key);

        this.state = GameFlowManager.BOSS_INTRO;
        this.#pause();
        const name = bosses.map(boss => boss.bossName).join(" & ");
        const title = bosses.map(boss => boss.bossTitle).join(" · ");
        this.#setScreen(showBossIntro(name, title, () => {
            if (this.state !== GameFlowManager.BOSS_INTRO) return;
            this.#setScreen(null);
            const state = this.playerState;
            if (state) state.controlsLocked = false;
            Time.timeScale = 1;
            this.state = GameFlowManager.PLAYING;
            for (const boss of bosses) if (!boss.isDestroyed) boss.introduce();
        }));
    }

    /** Freezes the run under the pause screen. */
    pause() {
        if (this.state !== GameFlowManager.PLAYING) return;
        this.state = GameFlowManager.PAUSED;
        this.#pause();
        const stats = {
            time: formatDuration(RunStats.time),
            score: RunStats.score,
            rows: [
                ["Andar", RunStats.floor],
                ["Inimigos", RunStats.kills],
                ["Chefes", RunStats.bosses],
                ["Salas", RunStats.rooms],
                ["Itens", RunStats.items],
            ],
        };
        this.#setScreen(showPauseScreen(stats, () => this.resume(), () => this.showTitle()));
    }

    resume() {
        if (this.state !== GameFlowManager.PAUSED) return;
        this.#setScreen(null);
        const state = this.playerState;
        if (state) state.controlsLocked = false;
        Time.timeScale = 1;
        this.state = GameFlowManager.PLAYING;
    }

    showTitle() {
        this.state = GameFlowManager.TITLE;
        this.#pause();
        this.#setScreen(showTitleScreen(() => this.startJourney()));
    }

    /** A fresh journey: a new first floor, and a player back to full health with nothing. */
    startJourney() {
        this.#setScreen(null);
        this.playerState?.reset();
        RunStats.reset();
        this.#introduced.clear();
        clearNotices();
        const weapon = GameObject.findWithTag("player")?.getComponent(PlayerWeapon);
        if (weapon) weapon.weapon = null;
        resetItemPool();
        clearSlowdown();
        DungeonManager.instance?.newJourney();
        Time.timeScale = 1;
        this.state = GameFlowManager.PLAYING;
    }

    #showEnding() {
        this.state = GameFlowManager.ENDED;
        this.#pause();
        this.#setScreen(showStoryScreen("Ending", {
            paragraphs: ENDING,
            closing: "Fim",
            rolling: true,
            buttonLabel: BACK_TO_TITLE,
            onButton: () => this.showTitle(),
        }));
    }

    #showDeath() {
        this.state = GameFlowManager.DEAD;
        this.#pause();
        this.#setScreen(showStoryScreen("Death", {
            heading: "Você Morreu",
            headingColor: "#b3261e",
            paragraphs: DEATH,
            buttonLabel: BACK_TO_TITLE,
            onButton: () => this.showTitle(),
        }));
    }

    #pause() {
        Time.timeScale = 0;
        const player = GameObject.findWithTag("player");
        const state = player?.getComponent(PlayerState);
        if (state) state.controlsLocked = true;
        const body = player?.getComponent(Rigidbody);
        if (body) body.velocity = Vector2.zero();
    }

    // The HUD only shows while playing, never under a screen.
    #setScreen(screen) {
        if (this.#screen && !this.#screen.isDestroyed) this.#screen.destroy();
        this.#screen = screen;
        setHudVisible(screen === null);
    }
}

export class GameFlowPrefab extends Prefab {
    constructor() {
        super("Game Flow", GameFlowManager);
    }
}

export const GameFlow = new GameFlowPrefab();

function isInside(gameObject, ancestor) {
    for (let transform = gameObject?.transform; transform; transform = transform.parent) {
        if (transform.gameObject === ancestor) return true;
    }
    return false;
}
