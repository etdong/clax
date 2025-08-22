import { EventBus } from '../EventBus';
import { Scene } from 'phaser';
import { Player } from '../Player';
import { Weapon } from '../Weapon';

const MAX_VELOCITY = 10;

export class Game extends Scene
{
    camera: Phaser.Cameras.Scene2D.Camera;
    background: Phaser.GameObjects.Rectangle;
    gameText: Phaser.GameObjects.Text;

    player1: Player;
    player2: Player;
    
    weaponsColliding: boolean = false;
    gameFreezed: boolean = false;
    gameActive: boolean = true;

    // Weapon stats display
    weaponStatsText: Phaser.GameObjects.Text;
    gameOverText: Phaser.GameObjects.Text;

    // Original ball colors for flash effect
    ball1OriginalColor: number = 0xff6b6b;
    ball2OriginalColor: number = 0x4ecdc4;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.camera = this.cameras.main;

        // Set up world bounds with thicker walls
        this.matter.world.setBounds(0, 0, 400, 400, 32, true, true, true, true);
        this.matter.world.update60Hz();

        // Lower gravity for more floating movement
        this.matter.world.engine.world.gravity.y = 1;
        this.matter.world.engine.world.gravity.x = 0;

        // Create background
        this.background = this.add.rectangle(200, 200, 400, 400, 0x1a1a2e);

        // Create ball 1 (red team) - visual circle
        const ball1Graphics = this.add.circle(100, 200, 25, 0xff6b6b);
        this.ball1 = this.matter.add.gameObject(ball1Graphics, {
            shape: { type: 'circle', radius: 25 },
            restitution: 1, 
            friction: 0,
            frictionAir: 0,
            frictionStatic: 0,
            inertia: Infinity,
            label: 'ball1'
        });
        this.matter.body.setVelocity(this.ball1.body, { x: 3, y: 2 });

        // Create weapon 1 (spinning around ball 1) - visual rectangle
        const wep1Graphics = this.add.rectangle(100, 200, 8, 40, 0xff0000);
        this.wep1 = wep1Graphics; // Just use the visual object, no physics body

        // Spinning animation for weapon 1
        this.tweens.add({
            targets: this.wep1,
            rotation: -Math.PI * 2,
            duration: 800,
            repeat: -1,
            ease: 'Linear'
        });

        // Create ball 2 (blue team) - visual circle
        const ball2Graphics = this.add.circle(300, 200, 25, 0x4ecdc4);
        this.ball2 = this.matter.add.gameObject(ball2Graphics, {
            shape: { type: 'circle', radius: 25 },
            restitution: 1,
            friction: 0,
            frictionAir: 0,
            frictionStatic: 0,
            inertia: Infinity,
            label: 'ball2'
        });
        this.matter.body.setVelocity(this.ball2.body, { x: -10, y: -2 });

        // Create weapon 2 (spinning around ball 2) - visual rectangle
        const wep2Graphics = this.add.rectangle(300, 200, 8, 40, 0x0066cc);
        this.wep2 = wep2Graphics; // Just use the visual object, no physics body

        // Spinning animation for weapon 2 (opposite direction)
        this.tweens.add({
            targets: this.wep2,
            rotation: Math.PI * 2,
            duration: 600,
            repeat: -1,
            ease: 'Linear'
        });

        // Set up collision detection
        this.matter.world.on('collisionstart', (event: any) => {
            event.pairs.forEach((pair: any) => {
                const { bodyA, bodyB } = pair;
                this.handleCollision(bodyA, bodyB);
            });
        });

        // Create health overlays on balls
        this.ball1HealthOverlay = this.add.text(this.ball1.x, this.ball1.y, this.ball1Health.toString(), {
            fontSize: '28px',
            color: '#000000',
            fontFamily: 'Anton'
        }).setOrigin(0.5);

        this.ball2HealthOverlay = this.add.text(this.ball2.x, this.ball2.y, this.ball2Health.toString(), {
            fontSize: '28px',
            color: '#000000',
            fontFamily: 'Anton'
        }).setOrigin(0.5);

        // Create weapon stats display at top
        this.weaponStatsText = this.add.text(200, 20, `Red Damage: ${this.weapon1Damage} | Blue Speed: ${this.weapon2SpinSpeed.toFixed(1)}x`, {
            fontSize: '18px',
            color: '#ffffff',
            fontFamily: 'Anton'
        }).setOrigin(0.5);

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        if (!this.gameActive) return;

        // Manually position weapons around balls (no physics constraints)
        const orbitRadius = 45;
        
        // Update weapon orbit angles based on their spinning speed and direction
        if (!this.gameFreezed) {
            const weapon1AngleChange = this.weapon1SpinDirection * Math.PI * 2 / 1000 * 16.67;
            const weapon2AngleChange = this.weapon2SpinDirection * this.weapon2SpinSpeed * Math.PI * 2 / 1000 * 16.67;
            
            this.weapon1OrbitAngle += weapon1AngleChange;
            this.weapon2OrbitAngle += weapon2AngleChange;
            
            // Track cumulative rotation for damage reset
            this.weapon1RotationCount += Math.abs(weapon1AngleChange);
            this.weapon2RotationCount += Math.abs(weapon2AngleChange);
            
            // Reset hit tracking after a full rotation (2π radians)
            if (this.weapon1RotationCount >= Math.PI * 2) {
                this.weapon1HittingBall2 = false;
                this.weapon1RotationCount = 0;
            }
            
            if (this.weapon2RotationCount >= Math.PI * 2) {
                this.weapon2HittingBall1 = false;
                this.weapon2RotationCount = 0;
            }
        }

        // Position weapon 1 around ball 1
        this.wep1.x = this.ball1.x + Math.cos(this.weapon1OrbitAngle) * orbitRadius;
        this.wep1.y = this.ball1.y + Math.sin(this.weapon1OrbitAngle) * orbitRadius;
        // Make weapon 1 perpendicular (pointing radially outward from ball)
        this.wep1.rotation = this.weapon1OrbitAngle + Math.PI / 2;

        // Position weapon 2 around ball 2
        this.wep2.x = this.ball2.x + Math.cos(this.weapon2OrbitAngle) * orbitRadius;
        this.wep2.y = this.ball2.y + Math.sin(this.weapon2OrbitAngle) * orbitRadius;
        // Make weapon 2 perpendicular (pointing radially outward from ball)
        this.wep2.rotation = this.weapon2OrbitAngle + Math.PI / 2;

        // Check for weapon-ball collisions manually
        this.checkWeaponCollisions();

        // Update health overlay positions to follow balls
        this.ball1HealthOverlay.x = this.ball1.x;
        this.ball1HealthOverlay.y = this.ball1.y;
        this.ball2HealthOverlay.x = this.ball2.x;
        this.ball2HealthOverlay.y = this.ball2.y;

        // Maintain minimum velocity to prevent balls from stopping
        const MIN_VELOCITY = 2;
        
        const vel1 = this.ball1.body.velocity;
        const vel2 = this.ball2.body.velocity;

        // Prevent vertical bouncing in corners by ensuring minimum horizontal velocity
        const MIN_HORIZONTAL_VELOCITY = 5;
        
        // Fix ball 1 if stuck bouncing vertically
        if (Math.abs(vel1.x) < MIN_HORIZONTAL_VELOCITY && Math.abs(vel1.y) > MIN_VELOCITY) {
            this.matter.body.setVelocity(this.ball1.body, {
                x: vel1.x + Math.sign(vel1.x) * MIN_HORIZONTAL_VELOCITY, // Add random horizontal nudge
                y: vel1.y
            });
        }

        // Fix ball 2 if stuck bouncing vertically
        if (Math.abs(vel2.x) < MIN_HORIZONTAL_VELOCITY && Math.abs(vel2.y) > MIN_VELOCITY) {
            this.matter.body.setVelocity(this.ball2.body, {
                x: vel2.x + + Math.sign(vel2.x) * MIN_HORIZONTAL_VELOCITY, // Add random horizontal nudge
                y: vel2.y
            });
        }

        // Check if ball 1 is moving too slowly
        const speed1 = Math.sqrt(vel1.x * vel1.x + vel1.y * vel1.y);
        if (speed1 < MIN_VELOCITY) {
            const angle = Math.atan2(vel1.y, vel1.x);
            this.matter.body.setVelocity(this.ball1.body, {
                x: Math.cos(angle) * MIN_VELOCITY,
                y: Math.sin(angle) * MIN_VELOCITY
            });
        }

        // Check if ball 2 is moving too slowly
        const speed2 = Math.sqrt(vel2.x * vel2.x + vel2.y * vel2.y);
        if (speed2 < MIN_VELOCITY) {
            const angle = Math.atan2(vel2.y, vel2.x);
            this.matter.body.setVelocity(this.ball2.body, {
                x: Math.cos(angle) * MIN_VELOCITY,
                y: Math.sin(angle) * MIN_VELOCITY
            });
        }

        // Cap maximum velocity to prevent balls from going too fast
        // Check total speed and scale down if necessary
        const maxSpeed = MAX_VELOCITY;
        
        // Ball 1 speed limit
        const speed1Total = Math.sqrt(vel1.x * vel1.x + vel1.y * vel1.y);
        if (speed1Total > maxSpeed) {
            const scale = maxSpeed / speed1Total;
            this.matter.body.setVelocity(this.ball1.body, {
                x: vel1.x * scale,
                y: vel1.y * scale
            });
        }

        // Ball 2 speed limit
        const speed2Total = Math.sqrt(vel2.x * vel2.x + vel2.y * vel2.y);
        if (speed2Total > maxSpeed) {
            const scale = maxSpeed / speed2Total;
            this.matter.body.setVelocity(this.ball2.body, {
                x: vel2.x * scale,
                y: vel2.y * scale
            });
        }
    }

    checkWeaponCollisions() {
        const weaponHitRadius = 30; // Radius for weapon hit detection
        const weaponParryRadius = 35; // Radius for weapon-vs-weapon collision

        // Check weapon vs weapon collision (parry)
        const weaponDist = Phaser.Math.Distance.Between(this.wep1.x, this.wep1.y, this.wep2.x, this.wep2.y);
        if (weaponDist < weaponParryRadius) {
            // Only parry if weapons weren't already colliding
            if (!this.weaponsColliding) {
                // Reverse both weapon spin directions
                this.weapon1SpinDirection *= -1;
                this.weapon2SpinDirection *= -1;
                
                this.weaponsColliding = true;
            }
        } else {
            // Weapons have separated, reset collision tracking
            this.weaponsColliding = false;
        }

        // Check weapon 1 vs ball 2
        const dist1 = Phaser.Math.Distance.Between(this.wep1.x, this.wep1.y, this.ball2.x, this.ball2.y);
        if (dist1 < weaponHitRadius) {
            // Only deal damage if weapon wasn't already hitting
            if (!this.weapon1HittingBall2) {
                this.dealDamage('ball2', this.weapon1Damage);
                this.flashBall(this.ball2);
                this.weapon1Damage++; // Increase damage for next hit
                this.updateWeaponStats(); // Update display
                this.weapon1HittingBall2 = true;
            }
        } else {
            // Weapon has exited collision zone, reset hit tracking
            this.weapon1HittingBall2 = false;
        }

        // Enhanced collision detection for weapon 2 vs ball 1 (accounts for fast spinning)
        // Check multiple points along the weapon's arc to prevent tunneling
        const orbitRadius = 50;
        const currentAngle = this.weapon2OrbitAngle;
        const angleStep = this.weapon2SpinDirection * this.weapon2SpinSpeed * Math.PI * 2 / 1000 * 16.67;
        const checkSteps = Math.max(3, Math.ceil(Math.abs(angleStep) * 5)); // More steps for faster spinning
        
        let weaponHit = false;
        for (let i = 0; i <= checkSteps; i++) {
            const interpolatedAngle = currentAngle - (angleStep * i / checkSteps);
            const weaponX = this.ball2.x + Math.cos(interpolatedAngle) * orbitRadius;
            const weaponY = this.ball2.y + Math.sin(interpolatedAngle) * orbitRadius;
            
            const dist2 = Phaser.Math.Distance.Between(weaponX, weaponY, this.ball1.x, this.ball1.y);
            if (dist2 < weaponHitRadius) {
                weaponHit = true;
                break;
            }
        }

        if (weaponHit) {
            // Only deal damage if weapon wasn't already hitting
            if (!this.weapon2HittingBall1) {
                this.dealDamage('ball1', 1);
                this.flashBall(this.ball1);
                this.weapon2SpinSpeed += 0.5; // Increase spin speed for next rotation
                this.updateWeaponStats(); // Update display
                this.weapon2HittingBall1 = true;
            }
        } else {
            // Weapon has exited collision zone, reset hit tracking
            this.weapon2HittingBall1 = false;
        }
    }

    handleCollision(bodyA: any, bodyB: any) {
        if (!this.gameActive) return;

        const labelA = bodyA.label;
        const labelB = bodyB.label;

        // Only handle ball vs ball collision since weapons are now visual-only
        if ((labelA === 'ball1' && labelB === 'ball2') || (labelA === 'ball2' && labelB === 'ball1')) {
            this.collideCallback(bodyA, bodyB);
        }
    }

    dealDamage(target: string, damage: number) {
        if (target === 'ball1') {
            this.ball1Health = Math.max(0, this.ball1Health - damage);
            this.ball1HealthOverlay.setText(this.ball1Health.toString());
            if (this.ball1Health <= 0) {
                this.endGame('Ball 2 Wins!');
            }
        } else if (target === 'ball2') {
            this.ball2Health = Math.max(0, this.ball2Health - damage);
            this.ball2HealthOverlay.setText(this.ball2Health.toString());
            if (this.ball2Health <= 0) {
                this.endGame('Ball 1 Wins!');
            }
        }
    }

    updateWeaponStats() {
        this.weaponStatsText.setText(`Red Damage: ${this.weapon1Damage} | Blue Speed: ${this.weapon2SpinSpeed.toFixed(1)}x`);
    }

    flashBall(ball: any) {
        // Store original color
        const originalColor = ball === this.ball1 ? this.ball1OriginalColor : this.ball2OriginalColor;
        
        // Flash white
        ball.setFillStyle(0xffffff);
        
        // Freeze frame effect - pause Matter.js physics and weapon spinning
        this.matter.world.pause();
        this.tweens.pauseAll();
        this.gameFreezed = true;
        
        // Return to original color and resume game after freeze frame
        this.time.delayedCall(150, () => {
            ball.setFillStyle(originalColor);
            this.matter.world.resume();
            this.tweens.resumeAll();
            this.gameFreezed = false;
        });
    }

    createHitEffect(x: number, y: number, color: string) {
        // Create a temporary hit effect
        const hitEffect = this.add.circle(x, y, 30, parseInt(color.replace('#', '0x')), 0.5);
        this.tweens.add({
            targets: hitEffect,
            alpha: 0,
            scaleX: 2,
            scaleY: 2,
            duration: 300,
            onComplete: () => {
                hitEffect.destroy();
            }
        });
    }

    endGame(winner: string) {
        this.gameActive = false;
        
        // Stop ball movement
        this.matter.body.setVelocity(this.ball1.body, { x: 0, y: 0 });
        this.matter.body.setVelocity(this.ball2.body, { x: 0, y: 0 });
        
        // Display winner
        this.gameOverText = this.add.text(200, 200, winner, {
            fontSize: '36px',
            color: '#ffffff',
            backgroundColor: '#000000',
            padding: { x: 20, y: 10 },
            fontFamily: 'Anton'
        }).setOrigin(0.5);

        // Add restart prompt
        this.add.text(200, 250, 'Click to restart', {
            fontSize: '20px',
            color: '#cccccc',
            fontFamily: 'Anton'
        }).setOrigin(0.5);

        // Make screen clickable for restart
        this.input.once('pointerdown', () => {
            this.scene.restart();
        });
    }

    collideCallback (_body1: any, _body2: any)
    {
        // Handle collision between two bodies - no speed changes
        // Let the physics engine handle the natural collision response
        // This preserves energy without artificial speed increases
    }
}
