// background.js
export class Background {
    constructor(game){
        this.game = game;
        this.width = this.game.width;
        this.height = this.game.height;
        this.image = document.getElementById('backgroundComputer');
        this.imageHd = document.getElementById('backgroundSmartphone');
        this.x = 0;
        this.y = 0;
        this.speed = this.game.speed;
    }
 
    update(dt){
        
        // Optional: scrollenden Hintergrund machen
        this.x -= this.speed * dt;
        if (this.x <= -this.width) this.x = 0;
        
    }

    reset() {
        this.x = 0;
        this.y = 0;
    }

   draw(context) {
    const desktop = window.innerWidth >= 560;
    const image = desktop ? this.image : this.imageHd;

    context.drawImage(
        image, this.x, this.y, this.width, this.height
    );

    // Endlos-Scroll
    context.drawImage(
        image, this.x + this.width, this.y, this.width, this.height
    );
}
}
