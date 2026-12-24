// import { Assets, Sprite, Container } from "pixi.js";
// import { removeFromArr, randInt, appBounds } from "../src/main";
import { Ball } from "./Ball";
import { Hitbox , hitboxShape} from "./Hitbox";


export class Ranged extends Hitbox {
    
    constructor(
        par: Ball,
        file: string,
        dmg: number,
        width: number,
        height: number,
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

    }

    update(deltams: number) {

        super.update(deltams);
        if(this.active){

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