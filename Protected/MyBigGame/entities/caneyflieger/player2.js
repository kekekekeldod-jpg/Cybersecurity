import { Flyingleft, Flyingright, states } from "./playerStatesFisher.js";

export class PlayerFish {
    constructor(game){
        this.game = game;
        this.width = 500;
        this.height = 500;
        this.frameWidth = 512;
        this.frameHeight =  512;

        // Startposition
        this.startX = 0;
        this.startY = 0 + this.game.heavyMargin;

        this.x = this.startX;
        this.y = this.startY;

        this.image = document.getElementById('playerCaneyFishComputer');
        this.imageHd = document.getElementById('playerCaneyFishSmartphone');

        this.frameX = 0;
        this.frameY = 0;
        this.maxFrame = 0;
        this.fps = 14;
        this.frameInterval = 1 / this.fps;
        this.frameTimer = 0;

        this.maxSpeed = 600;
        this.speedX = this.maxSpeed; // Startgeschwindigkeit nach rechts

        // States: Index 0 = FLYINGRIGHT, Index 1 = FLYINGLEFT
        this.states = [
            new Flyingright(this), // 0
            new Flyingleft(this)   // 1
        ];

        this.currentState = this.states[states.FLYINGRIGHT];
        this.currentState.enter();
        
    } 

    reset() {
        this.x = this.startX;
        this.y = this.startY;

        this.frameX = 0;
        this.frameY = 0;
        this.frameTimer = 0;

        this.currentState = this.states[states.FLYINGRIGHT];
        this.currentState.enter();
    }

    update(dt) {
        // Bewegung
        this.x += this.speedX * dt;

        // Wände checken / State wechseln
        this.currentState.random();

        
        // Sprite Animation
        this.frameTimer += dt;

        if (this.frameTimer > this.frameInterval) {
            this.frameTimer -= this.frameInterval;

            if (this.frameX < this.maxFrame) {
                this.frameX++;
            } else {
                this.frameX = 0;
            }
        }
    }

  draw(context) {
  
    const desktop = window.innerWidth >= 560;

    const image = desktop ? this.image : this.imageHd;

    const frameWidth = desktop ? this.width : this.frameWidth;

    const frameHeight = desktop ? this.height : this.frameHeight;

    context.drawImage(
        image,
        this.frameX * frameWidth,
        this.frameY * frameHeight,
        frameWidth,
        frameHeight,
        this.x,
        this.y,
        this.width,
        this.height
    );
}

    setState(stateIndex) {
        const newState = this.states[stateIndex];
        if (this.currentState === newState) return;
        this.currentState = newState;
        this.currentState.enter();
    }
}
