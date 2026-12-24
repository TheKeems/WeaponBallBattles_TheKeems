// import { Assets, Sprite, Container } from "pixi.js";
// import { removeFromArr, randInt, appBounds } from "../src/main";
import { Ball } from "./Ball";
import { Hitbox , hitboxShape} from "./Hitbox";


export class Melee extends Hitbox {
    public spinRate : number;
    
    constructor(
        par: Ball,
        file: string,
        dmg: number,
        width: number,
        height: number,
        spinRate : number,
        shape : hitboxShape,
        active : boolean,
        anchor : number,
        anchor_y : number = -1
    ) {
        super(
            par,
            file,
            dmg,
            width,
            height,
            shape,
            active,
            anchor,
            anchor_y,
            
        )

        this.spinRate = spinRate;

    }

    update(deltams: number) {

        super.update(deltams);

        //const cell = collisionMatrix[Math.floor(this.x/appBounds.cell_size)][Math.floor(this.y/appBounds.cell_size)];
        if(this.active){
            this.rotation += this.spinRate * deltams;
        }
    }

    checkHit(other: Ball): boolean {
        //console.log("HIT");
        return super.checkHit(other);
    }

    dealDamage(other: Ball) {
        super.dealDamage(other);
    }

}