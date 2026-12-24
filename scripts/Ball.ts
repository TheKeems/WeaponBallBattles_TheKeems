import { Assets, Sprite, Text, Container, ColorMatrixFilter, ColorSource } from "pixi.js";
import { removeFromArr, randInt, setTimeflow, ballsconfig, gameBounds, collisionMatrix, ballDisplays, removeBall } from "../src/main";
import { Hitbox, Melee } from "../scripts/index";
import { sound } from '@pixi/sound';


type stats = "attack" | "defense"
type hitboxType = "hitbox" | "melee" | "ranged"

export interface Velocity {
  x: number;
  y: number;
}

export interface displayLabel{
  id: string,
  label : string,
  value : any
}

export interface displayObj{
  lines : displayLabel[],
  textObj: Text,
}

export interface BallConfig {
  title: string;
  file: string;
  atk: number;
  scl: number;
  speedCap: number;
  components: [{
    name: string,
    tags: string[],
    args: any[]
  }
  ];
  hitboxes: [{
    type: hitboxType,
    file: string,
    dmg: number,
    width: number,
    height: number,
    spinRate: number,
    shape: string,
    active: boolean,
    anchor_x: number,
    anchor_y?: number
  }];
  displayedStats: [{
    id : string,
    label : string,
    value : any
  }];
  hideHealth: boolean;
  tint: ColorSource
}

interface Buff {
  title: string,
  origin: Ball,
  stat: stats,
  value: number,
  duration?: number
}

interface BComponent {
  name: string;
  tags: string[];
  parent: Ball;
  run(...params: any): any;
}

//i dont know why the fuck i cant just pass in the enum
const shapeConv: Record<string, number> = {
  "rect": 0, // RECT
  "circle": 1 // CIRCLE
}

class shapeshiftComponent implements BComponent {
  readonly name = "shapeshiftComponent";
  readonly tags;
  parent;
  sprites: string[];
  currentSprite = -1;
  constructor(parent: Ball, tags: string[], sprites: string[]) {
    this.parent = parent;
    this.tags = tags;
    this.sprites = sprites;
  }

  run(other: Ball) {
    switch (this.parent.name) {
      case "verity": {
        this.parent.removeArithmeticBuff("crueltyRage");
        this.parent.removeArithmeticBuff("falsityReduction");
        this.currentSprite = randInt(0, this.sprites.length);
        this.parent.sprite.texture = Assets.get(this.sprites[this.currentSprite]);

        switch (this.currentSprite) {
          case 0: {
            this.parent.incrAtk(0.5);
            break;
          }
          case 1: {
            this.parent.addArthmeticBuff({
              title: "falsityReduction",
              origin: this.parent,
              stat: "defense",
              value: 0.5
            })
            break;
          }
          case 2:{
            this.parent.addArthmeticBuff({
              title: "crueltyRage",
              origin: this.parent,
              stat: "attack",
              value: 0.5
            })
            break;
          }
          case 3:{
            this.parent.heal(this.parent.getAtk()/2)
            break;
          }
        }

        break;
      }
    }
  }
}

class collisionDmgComponent implements BComponent {
  readonly name = "collisionDmgComponent";
  readonly tags;
  parent;
  constructor(parent: Ball, tags: string[]) {
    this.parent = parent;
    this.tags = tags;
  }

  run(other: Ball) {
    this.parent.hitboxes[0].dealDamage(other);
  }
}

class PreDamageComponent implements BComponent {
  readonly name = "PreDamageComponent";
  readonly tags;
  parent;
  constructor(parent: Ball, tags: string[]) {
    this.parent = parent;
    this.tags = tags;
  }

  run(other?: Ball) {
    switch (this.parent.name) {
      case "unarmed": {
        this.parent.setAtk(Math.hypot(this.parent.velocity.x, this.parent.velocity.y) / 2);
        break;
      }
    }
    this.parent.hitboxes[0].dmg = this.parent.getAtk();
  }
}

class scaleComponent implements BComponent {
  readonly name = "scaleComponent";
  readonly tags;
  parent;
  constructor(parent: Ball, tags: string[]) {
    this.parent = parent;
    this.tags = tags;
  }

  run(other?: Ball) {
    switch (this.parent.name) {
      case "unarmed": {
        this.parent.speedCap += 0.3;
        this.parent.updateDisplay("speedCapDisplay", Math.round(this.parent.speedCap * 10)/10)
        break;
      }
      case "sword": {
        this.parent.incrAtk(1);
        this.parent.hitboxes[0].dmg = this.parent.getAtk();
        break;
      }
      case "verity": {
        this.parent.incrAtk(0.5);
        this.parent.hitboxes[0].dmg = this.parent.getAtk();
        break;
      }
    }
  }
}

class soundComponent implements BComponent {
  readonly name = "soundComponent";
  readonly tags;
  parent;
  soundFile: string | string[];
  constructor(parent: Ball, tags: string[], soundFile: string | string[]) {
    this.parent = parent;
    this.tags = tags;
    this.soundFile = soundFile;
  }

  run(i?: number) {
    if (typeof this.soundFile === "string") {
      sound.play(this.soundFile);
    }
    else {
      sound.play(this.soundFile[randInt(0, this.soundFile.length)]);
    }

  }
}


export class Ball extends Container {
  readonly id;
  private health;
  private atk;
  private defMod = 0;
  private atkMod = 0;
  private buffsA: Buff[] = [];
  private buffsM: Buff[] = [];
  public speedCap;
  public scl;
  public title;
  public team;
  public name;
  public hitbox_height;
  public hitbox_width;
  private colorMatrix;
  public sprite: Sprite;
  public healthLabel = new Text({ text: "" });
  public hitboxes: Hitbox[];
  public cellArr: Ball[] | null = null;
  public velocity: Velocity;
  private components: BComponent[];
  private displays: displayObj;

  constructor(
    ballType: string,
    id : number,
    team: number = 0,
    health: number = 100
  ) {
    const { title, file, atk, scl, speedCap, components, hitboxes, displayedStats, tint, hideHealth = false } = ballsconfig[ballType];
    let bundle: string[] = [];

    super();

    bundle.push(file);

    this.sprite = new Sprite({
      texture: Assets.get(file),
      anchor: 0.5,
      scale: scl,
    });

    this.sortableChildren = true;

    this.id = id;
    this.scl = scl;
    this.name = ballType;
    this.title = title;
    this.speedCap = speedCap;
    this.health = health;
    this.atk = atk;
    this.team = team;
    this.hitboxes = [];
    this.colorMatrix = new ColorMatrixFilter();
    this.components = [];

    this.hitbox_height = 100 * this.scl;
    this.hitbox_width = 100 * this.scl;

    if (tint) {
      this.sprite.tint = tint;
    }

    this.sprite.filters = [this.colorMatrix];
    this.addChild(this.sprite);

    this.healthLabel.anchor.set(0.5);
    this.healthLabel.zIndex = 999;
    this.healthLabel.text = this.health;

    this.setSize(100 * scl, 100 * scl);

    if (!hideHealth) {
      this.addChild(this.healthLabel);
    }

    const angle = Math.random() * Math.PI * 2;
    this.velocity = { x: Math.cos(angle) * speedCap, y: Math.sin(angle) * speedCap };

    this.x = randInt(100, gameBounds.width - 100);
    this.y = randInt(100, gameBounds.height - 100);


    if (hitboxes) {
      for (const key of ballsconfig[ballType].hitboxes) {
        switch (key.type) {
          case "hitbox": {
            this.addHitbox(new Hitbox(this, key.file, key.dmg, key.width, key.height, shapeConv[key.shape], key.active, key.anchor_x, key.anchor_y));
            break;
          }
          case "melee": {
            this.addHitbox(new Melee(this, key.file, key.dmg, key.width, key.height, key.spinRate, shapeConv[key.shape], key.active, key.anchor_x, key.anchor_y));
            break;
          }
          case "ranged":{
            break;
          }
        }

      }
    }

    if (components) {
      for (const key of ballsconfig[ballType].components) {
        switch (key.name) {
          case "collisionDmgComponent": {
            this.addComponent(new collisionDmgComponent(this, key.tags));
            break;
          }
          case "PreDamageComponent": {
            this.addComponent(new PreDamageComponent(this, key.tags));
            break;
          }
          case "scaleComponent": {
            this.addComponent(new scaleComponent(this, key.tags));
            break;
          }
          case "soundComponent": {
            this.addComponent(new soundComponent(this, key.tags, key.args));
            //bundle.push(key.args[0]);
            break;
          }
          case "shapeshiftComponent": {
            this.addComponent(new shapeshiftComponent(this, key.tags, key.args));
            break;
          }
        }

      }
    }

    if(displayedStats){
      const t = new Text({text : this.title + "\n"});
      const l : displayLabel[] = [];
      for(const key of displayedStats){

        const display : displayLabel = {
          id : key.id,
          label : key.label,
          value : key.value
        }

        switch(display.id){
          case "hpDisplay":{
            display.value = this.health;
            break;
          }
          case "speedDisplay":{
            display.value = Math.hypot(this.velocity.x, this.velocity.y);
            break;
          }
          case "speedCapDisplay":{
            display.value = this.speedCap;
            break;
          }
          case "atkDisplay":{
            display.value = this.atk;
            break;
          }
        }

        l.push(display);

        t.text += display.label + display.value + "\n";
      }

      this.displays = {
        lines : l,
        textObj : t
      }
    }

    // Assets.addBundle(this.name, 
    //   bundle.map(path => ({
    //   alias: path.split('/').pop()?.split('.')[0] || path,
    //   src: path
    // })));

  }

  update(delta: number, deltams: number) {
    //ON DEATH
    if (this.health <= 0) {
      this.removeFromParent();
      removeBall(this.id);
      this.destroy({ children: true })
      return;
    }

    this.move(delta);
    if(this.name === "unarmed"){
      this.updateDisplay("speedDisplay", Math.round(Math.hypot(this.velocity.x, this.velocity.y) * 10)/10);
    }
    //this.updateDisplay("hpDisplay", Math.round(this.health));

    for (const key of this.hitboxes) {
      key.update(deltams);
    }
  }


  move(delta: number) {

    this.x += this.velocity.x * delta;
    this.y += this.velocity.y * delta;

    //well apparently my collision matrix is buggy ash so ig ill do ts
    const cell = collisionMatrix[Math.floor(this.x / gameBounds.cell_size)][Math.floor(this.y / gameBounds.cell_size)];
    if (cell !== this.cellArr) {
      if (this.cellArr) {
        removeFromArr(this.cellArr, this);
      }
      cell.push(this);
      this.cellArr = cell;
    }

    for (let i = -1 - Math.floor(50 * this.scl / gameBounds.cell_size); i <= 1 + Math.floor(50 * this.scl / gameBounds.cell_size); i++) {
      for (let j = -1 - Math.floor(50 * this.scl / gameBounds.cell_size); j <= 1 + Math.floor(50 * this.scl / gameBounds.cell_size); j++) {
        let r = Math.floor(this.x / gameBounds.cell_size) + i;
        let c = Math.floor(this.y / gameBounds.cell_size) + j;
        if (r >= 0 && c >= 0 && r < collisionMatrix.length && c < collisionMatrix[r].length) {
          for (const key of collisionMatrix[r][c]) {
            if (key != this) {
              this.collideWith(key);
            }
          }
        }
      }
    }

    this.collideWithBorder(delta);

    if(this.name === "unarmed" && Math.hypot(this.velocity.x, this.velocity.y) < this.speedCap){
      this.velocity.y += 0.2 * delta;
    }

  }

  dealDamage(other: Ball) {
    for (const key of this.components) {
      if (key.tags.includes("onDamage")) {
        key.run(other);
      }
    }
  }

  preDamage(other: Ball) {
    for (const key of this.components) {
      if (key.tags.includes("preDamage")) {
        key.run(other);
      }
    }
  }

  takeDamage(damageTaken: number) {
    if (this.defMod < 0) {
      damageTaken *= (1 - this.defMod);
    }
    else {
      damageTaken *= (1 / (1 + this.defMod));
    }

    this.health -= damageTaken;
    this.healthLabel.text = Math.round(this.health);
    this.colorMatrix.brightness(1.2, false);
    this.updateDisplay("hpDisplay", Math.round(this.health));
    
    if (this.health > 0) {
      setTimeflow(false);
      setTimeout(() => {
        this.colorMatrix.brightness(1.0, false);
        setTimeflow(true);
      }, 100);
    }
  }

  checkHit(x: number, y: number): boolean {
    let dx = x - this.x;
    let dy = y - this.y;
    return (dx * dx + dy * dy) < (this.scl * 50 * this.scl * 50);
  }

  collideWithBorder(delta: number) {
    const hw = (100 * this.scl) / 2;
    const hh = (100 * this.scl) / 2;

    if (this.x - hw <= gameBounds.left) {
      this.x = gameBounds.left + hw;
      this.velocity.x = Math.abs(this.velocity.x);
      if (Math.abs(this.velocity.x) <= this.speedCap / 2) {
        this.velocity.x += this.speedCap / 2;
      }
    } else if (this.x + hw >= gameBounds.right) {
      this.x = gameBounds.right - hw;
      this.velocity.x = -Math.abs(this.velocity.x);
      if (Math.abs(this.velocity.x) <= this.speedCap / 2) {
        this.velocity.x -= this.speedCap / 2;
      }
    }

    if (this.y - hh <= gameBounds.top) {
      this.y = gameBounds.top + hh;
      this.velocity.y = Math.abs(this.velocity.y);
    } else if (this.y + hh >= gameBounds.bottom) {
      this.y = gameBounds.bottom - hh;

      this.velocity.y = -Math.abs(this.velocity.y);

      if (this.velocity.y > -10) {
        this.velocity.y -= this.speedCap / 2;
      }
      if (Math.abs(this.velocity.x) <= this.speedCap / 2) {
        this.velocity.x += randInt(-1, 1) * this.speedCap / 2;  
      }
    }
  }

  collideWith(other: Ball, reflected: boolean = true): boolean {

    if (!other || other.destroyed || !this || this.destroyed) {
      return false;
    }

    const ox = other.x;
    const oy = other.y;
    const ovx = other.velocity.x;
    const ovy = other.velocity.y;

    const dx = ox - this.x;
    const dy = oy - this.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 50 * this.scl + 50 * other.scl;
    if (dist >= minDist) {
      return false;
    }

    if (reflected) {
      other.collideWith(this, false);
    }

    const nx = dist === 0 ? (reflected ? 1 : -1) : dx / dist;
    const ny = dist === 0 ? 0 : dy / dist;

    const overlap = minDist - dist;
    this.x -= nx * overlap / 2;
    this.y -= ny * overlap / 2;

    const approachSpeed = (this.velocity.x - ovx) * nx + (this.velocity.y - ovy) * ny;
    if (approachSpeed <= 0) {
      return false;
    }

    this.velocity.x -= approachSpeed * nx;
    this.velocity.y -= approachSpeed * ny;
    this.setSpeed(this.speedCap, -nx, -ny);

    //this.runComponentWithTag("onCollide", other);

    for (const key of this.components) {
      if (key.tags.includes("onCollide")) {
        key.run(other);
      }
    }

    return true;
  }

  private setSpeed(speedCap: number, x: number, y: number) {
    const cur = Math.hypot(this.velocity.x, this.velocity.y);
    if (cur === 0) {
      this.velocity.x = x * speedCap;
      this.velocity.y = y * speedCap;
    } else {
      this.velocity.x = (this.velocity.x / cur) * speedCap;
      this.velocity.y = (this.velocity.y / cur) * speedCap;
    }
  }

  addAtk(i: number) {
    this.atk += i;
    this.updateDisplay("atkDisplay", this.atk);
  }

  setAtk(i: number) {
    this.atk = i;
    this.updateDisplay("atkDisplay", this.atk);
  }

  incrAtk(i: number) {
    this.atk += i;
    this.updateDisplay("atkDisplay", this.atk);
  }

  getAtk(): number {
    return this.atk;
  }

  addHitbox(h: Hitbox) {
    this.hitboxes.push(h);
    this.addChild(h);
    //console.log(this.children);
  }

  addComponent(c: BComponent) {
    this.components.push(c);
  }

  runComponentWithTag(tag: string, ...params: Ball[]) {
    for (const key of this.components) {
      if (key.tags.includes(tag)) {
        key.run(params);
      }
    }
  }

  getComponents() {
    return this.components;
  }

  findComponent<T extends BComponent, U extends T>(
    list: T[],
    targetClass: new (...args: any[]) => U
  ): U[] {
    return list.filter((item): item is U => item instanceof targetClass);
  }

  addArthmeticBuff(b: Buff) {
    this.buffsA.push(b)
    switch (b.stat) {
      case "attack": {
        this.atkMod += b.value
        break;
      }
      case "defense": {
        this.defMod += b.value
        break;
      }
    }
  }

  removeArithmeticBuff(title: string | Buff) {
    for (let i = 0; i < this.buffsA.length; i++) {
      const key = this.buffsA[i]
      if((typeof title === "string" && key.title === title) || (typeof title === "object" && key === title)){
        switch (key.stat) {
          case "attack": {
            this.atkMod -= key.value
            break;
          }
          case "defense": {
            this.defMod -= key.value
            break;
          }
        }
        this.buffsA.splice(i, 1)
        return;
      }
    }
  }
  
  getatkMod(){
    return this.atkMod;
  }

  getdefMod(){
    return this.defMod;
  }

  heal(n : number){
    this.health += n;
    this.healthLabel.text = Math.round(this.health);
    this.updateDisplay("hpDisplay", Math.round(this.health));
  }

  updateDisplay(id : string, value : any){
    for (const key of this.displays.lines) {
      const temp = key.label + key.value;
      if(key.id === id){
        key.value = value
        this.displays.textObj.text = this.displays.textObj.text.replace(temp, key.label + key.value);
      }
    }
    //ballDisplays[this.id].text = this.title + ": " + Math.round(this.health);
  }

  getDisplay(){
    return this.displays;
  }

  // hasComponent(s : string) : boolean{
  //   return this.components.has(s);
  // }

}