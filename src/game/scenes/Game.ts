import { EventBus } from '../EventBus';
import { Scene } from 'phaser';

const MAX_VELOCITY = 400;
const VEL_INCREMENT = 20;

export class Game extends Scene
{
    camera: Phaser.Cameras.Scene2D.Camera;
    background: Phaser.GameObjects.Image;
    gameText: Phaser.GameObjects.Text;

    ball1: any;
    ball2: any;

    wep1: any;
    wep2: any;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.camera = this.cameras.main;

        this.matter.world.setBounds(0, 0, 600, 600);
        this.matter.world.update60Hz();

        this.ball1 = this.matter.add.circle(200, 200, 32, {                         
            restitution: 1, 
            friction: 0,
            frictionAir: 0,
            frictionStatic: 0
        });

        this.wep1 = this.matter.add.rectangle(200, 200, 32, 100);

        this.tweens.add({
            targets: this.wep1,
            rotation: -Math.PI * 2,
            duration: 1000,
            repeat: -1
        });

        this.ball2 = this.matter.add.circle(400, 200, 32, {
            restitution: 1,
            friction: 0,
            frictionAir: 0,
            frictionStatic: 0,
        });

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        var vel1 = this.ball1.velocity;
        var vel2 = this.ball2.velocity;

        // set minimum velocity to prevent the balls from stopping
        if (Math.abs(vel1.x) > MAX_VELOCITY) vel1.x = MAX_VELOCITY * Math.sign(vel1.x);
        if (Math.abs(vel2.x) > MAX_VELOCITY) vel2.x = MAX_VELOCITY * Math.sign(vel2.x);
    }

    changeScene ()
    {
        this.scene.start('GameOver');
    }

    collideCallback (body1: any, body2: any)
    {
        // Handle collision between two bodies
        var vel1 = body1.velocity;
        var vel2 = body2.velocity;

        // add 2 to the total velocity with sign
        body1.setVelocity(vel1.x + VEL_INCREMENT * Math.sign(vel1.x), vel1.y + VEL_INCREMENT * Math.sign(vel1.y));
        body2.setVelocity(vel2.x + VEL_INCREMENT * Math.sign(vel2.x), vel2.y + VEL_INCREMENT * Math.sign(vel2.y));
    }

    attackCallback (body1: any, body2: any)
    {
        console.log('Attack detected between body1 and body2');
    }
}
