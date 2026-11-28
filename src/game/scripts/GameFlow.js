import Component from "../../engine/core/Component.js";
import GameObject from "../../engine/core/GameObject.js";
import Prefab from "../../engine/core/Prefab.js";
import Time from "../../engine/core/Time.js";
import Vector2 from "../../engine/math/Vector2.js";
import Rigidbody from "../../engine/physics/Rigidbody.js";
import DungeonManager from "./dungeon/DungeonManager.js";
import PlayerState from "./player/PlayerState.js";
import { showTitleScreen, showStoryScreen } from "./gui/Screens.js";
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

    state = GameFlowManager.TITLE;

    #screen = null;

    get playerState() {
        return GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
    }

    start() {
        this.showTitle();
    }

    update() {
        if (this.state !== GameFlowManager.PLAYING) {
            this.#pause();
            setHudVisible(false);
            return;
        }

        if (DungeonManager.instance?.gameEnded) this.#showEnding();
        else if (this.playerState?.isDead) this.#showDeath();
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
