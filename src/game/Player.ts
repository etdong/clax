import { BaseWeapon, WeaponConfig, WeaponFactory } from './WeaponSystem';

export class Player {
    public ball: any; // Phaser physics body
    public weapon: BaseWeapon;
    public health: number = 100;
    public healthOverlay: Phaser.GameObjects.Text;
    
    private scene: Phaser.Scene;
    private ballRadius: number = 25;
    private originalColor: number;

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        ballColor: number,
        weaponConfig: WeaponConfig,
        initialVelocity: { x: number, y: number },
        label: string = 'player'
    ) {
        this.scene = scene;
        this.originalColor = ballColor;

        // Create ball visual and physics
        const ballGraphics = scene.add.circle(x, y, this.ballRadius, ballColor);
        this.ball = (scene as any).matter.add.gameObject(ballGraphics, {
            shape: { type: 'circle', radius: this.ballRadius },
            restitution: 1,
            friction: 0,
            frictionAir: 0,
            frictionStatic: 0,
            inertia: Infinity,
            label: label
        });
        
        // Set initial velocity
        (scene as any).matter.body.setVelocity(this.ball.body, initialVelocity);

        // Create weapon using factory
        this.weapon = WeaponFactory.createWeapon(scene, x, y, weaponConfig);

        // Create health overlay
        this.healthOverlay = scene.add.text(x, y, this.health.toString(), {
            fontSize: '28px',
            color: '#000000',
            fontFamily: 'Anton'
        }).setOrigin(0.5);
    }

    update(deltaTime: number = 16.67, gameFreezed: boolean = false): void {
        // Update weapon position around ball
        this.weapon.update(this.ball.x, this.ball.y, deltaTime, gameFreezed);
        
        // Update health overlay position
        this.healthOverlay.x = this.ball.x;
        this.healthOverlay.y = this.ball.y;
    }

    takeDamage(damage: number): boolean {
        this.health = Math.max(0, this.health - damage);
        this.healthOverlay.setText(this.health.toString());
        return this.health <= 0; // Returns true if player is defeated
    }

    flash(scene: Phaser.Scene, duration: number = 150): void {
        // Flash white
        this.ball.setFillStyle(0xffffff);
        
        // Return to original color after duration
        scene.time.delayedCall(duration, () => {
            this.ball.setFillStyle(this.originalColor);
        });
    }

    setVelocity(velocity: { x: number, y: number }): void {
        (this.scene as any).matter.body.setVelocity(this.ball.body, velocity);
    }

    getVelocity(): { x: number, y: number } {
        return this.ball.body.velocity;
    }

    limitSpeed(maxSpeed: number): void {
        const velocity = this.getVelocity();
        const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
        
        if (speed > maxSpeed) {
            const scale = maxSpeed / speed;
            this.setVelocity({
                x: velocity.x * scale,
                y: velocity.y * scale
            });
        }
    }

    ensureMinimumSpeed(minSpeed: number): void {
        const velocity = this.getVelocity();
        const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
        
        if (speed < minSpeed) {
            const angle = Math.atan2(velocity.y, velocity.x);
            this.setVelocity({
                x: Math.cos(angle) * minSpeed,
                y: Math.sin(angle) * minSpeed
            });
        }
    }

    preventVerticalBouncing(minHorizontalVelocity: number): void {
        const velocity = this.getVelocity();
        const minVelocity = 2;
        
        if (Math.abs(velocity.x) < minHorizontalVelocity && Math.abs(velocity.y) > minVelocity) {
            this.setVelocity({
                x: velocity.x + Math.sign(velocity.x) * minHorizontalVelocity,
                y: velocity.y
            });
        }
    }

    destroy(): void {
        this.ball.destroy();
        this.weapon.destroy();
        this.healthOverlay.destroy();
    }
}
