import { EventBus } from '../EventBus';
import { Scene } from 'phaser';
import { Player } from '../Player';
import { WeaponType, WeaponConfig } from '../WeaponSystem';

const MAX_VELOCITY = 10;

export class Game extends Scene
{
    camera: Phaser.Cameras.Scene2D.Camera;
    background: Phaser.GameObjects.Rectangle;
    
    player1: Player;
    player2: Player;
    
    weaponsColliding: boolean = false;
    gameFreezed: boolean = false;
    gameActive: boolean = true;

    // UI elements
    weaponStatsText: Phaser.GameObjects.Text;
    gameOverText: Phaser.GameObjects.Text;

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

        // Create players using the new Player class with different weapons
        
        // You can easily change weapon types here:
        const player1WeaponConfig: WeaponConfig = {
            type: WeaponType.SWORD,    // Try: SWORD, HAMMER, SPEAR, DAGGER
            color: 0xff0000,
            spinDirection: -1
        };
        
        // Generate random velocity for player 1
        const player1Velocity = {
            x: (Math.random() - 0.5) * 12, // Random between -6 and 6
            y: (Math.random() - 0.5) * 12  // Random between -6 and 6
        };
        
        this.player1 = new Player(
            this,
            100, 200,           // position
            0xff6b6b,           // ball color (red)
            player1WeaponConfig, // weapon configuration
            player1Velocity,    // random initial velocity
            'ball1'             // physics label
        );

        const player2WeaponConfig: WeaponConfig = {
            type: WeaponType.DAGGER,    // Try: SWORD, HAMMER, SPEAR, DAGGER
            color: 0x0066cc,
            spinDirection: 1
        };

        // Generate random velocity for player 2
        const player2Velocity = {
            x: (Math.random() - 0.5) * 12, // Random between -6 and 6
            y: (Math.random() - 0.5) * 12  // Random between -6 and 6
        };

        this.player2 = new Player(
            this,
            300, 200,           // position
            0x4ecdc4,           // ball color (blue)
            player2WeaponConfig, // weapon configuration
            player2Velocity,    // random initial velocity
            'ball2'             // physics label
        );

        // Set up collision detection
        this.matter.world.on('collisionstart', (event: any) => {
            event.pairs.forEach((pair: any) => {
                const { bodyA, bodyB } = pair;
                this.handleCollision(bodyA, bodyB);
            });
        });

        // Create weapon stats display at top
        this.updateWeaponStatsDisplay();

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        if (!this.gameActive) return;

        // Update both players
        this.player1.update(16.67, this.gameFreezed);
        this.player2.update(16.67, this.gameFreezed);

        // Check for weapon-ball collisions
        this.checkWeaponCollisions();

        // Apply physics constraints
        this.applyPhysicsConstraints();
    }

    checkWeaponCollisions() {
        const weaponParryRadius = 35;

        // Check weapon vs weapon collision (parry)
        if (this.player1.weapon.checkWeaponCollision(this.player2.weapon, weaponParryRadius)) {
            if (!this.weaponsColliding) {
                // Reverse both weapon spin directions
                this.player1.weapon.reverseDirection();
                this.player2.weapon.reverseDirection();
                
                // Push balls away from each other
                const ball1X = this.player1.ball.x;
                const ball1Y = this.player1.ball.y;
                const ball2X = this.player2.ball.x;
                const ball2Y = this.player2.ball.y;
                
                // Get current velocities
                const ball1Velocity = this.player1.getVelocity();
                const ball2Velocity = this.player2.getVelocity();
                
                // Calculate direction vector from ball1 to ball2
                const dx = ball2X - ball1X;
                const dy = ball2Y - ball1Y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                // Normalize the direction vector
                const normalizedDx = dx / distance;
                const normalizedDy = dy / distance;
                
                // Redirect velocities: ball1 goes away from ball2, ball2 goes away from ball1
                // Project current velocity onto the separation direction
                const ball1Speed = Math.sqrt(ball1Velocity.x * ball1Velocity.x + ball1Velocity.y * ball1Velocity.y);
                const ball2Speed = Math.sqrt(ball2Velocity.x * ball2Velocity.x + ball2Velocity.y * ball2Velocity.y);
                
                // Add a little speed boost to the parry
                const speedBoost = 2;
                
                // Apply redirected velocities with speed boost
                this.player1.setVelocity({
                    x: -normalizedDx * (ball1Speed + speedBoost),
                    y: -normalizedDy * (ball1Speed + speedBoost)
                });
                
                this.player2.setVelocity({
                    x: normalizedDx * (ball2Speed + speedBoost),
                    y: normalizedDy * (ball2Speed + speedBoost)
                });
                
                // Add freeze frame effect for parry
                this.matter.world.pause();
                this.tweens.pauseAll();
                this.gameFreezed = true;
                
                // Resume game after shorter freeze frame for parry
                this.time.delayedCall(60, () => {
                    this.matter.world.resume();
                    this.tweens.resumeAll();
                    this.gameFreezed = false;
                });
                
                this.weaponsColliding = true;
            }
        } else {
            this.weaponsColliding = false;
        }

        // Check weapon 1 vs player 2
        if (this.player1.weapon.checkCollision(this.player2.ball.x, this.player2.ball.y)) {
            if (!this.player1.weapon.isHitting) {
                const defeated = this.player2.takeDamage(this.player1.weapon.damage);
                this.flashBall(this.player2);
                
                // Weapon-specific bonuses based on weapon type
                if (this.player1.weapon.type === WeaponType.SWORD) {
                    this.player1.weapon.increaseDamage(1); // Sword gets damage boost
                } else if (this.player1.weapon.type === WeaponType.DAGGER) {
                    this.player1.weapon.increaseSpeed(0.5); // Dagger gets speed boost
                } else if (this.player1.weapon.type === WeaponType.SPEAR) {
                    (this.player1.weapon as any).increaseSize(0.2); // Spear gets size boost
                }
                
                this.updateWeaponStatsDisplay();
                this.player1.weapon.isHitting = true;
                
                if (defeated) {
                    this.endGame('Ball 1 Wins!');
                }
            }
        } else {
            this.player1.weapon.isHitting = false;
        }

        // Check weapon 2 vs player 1
        if (this.player2.weapon.checkCollision(this.player1.ball.x, this.player1.ball.y)) {
            if (!this.player2.weapon.isHitting) {
                const defeated = this.player1.takeDamage(this.player2.weapon.damage);
                this.flashBall(this.player1);
                
                // Weapon-specific bonuses based on weapon type
                if (this.player2.weapon.type === WeaponType.SWORD) {
                    this.player2.weapon.increaseDamage(1); // Sword gets damage boost
                } else if (this.player2.weapon.type === WeaponType.DAGGER) {
                    this.player2.weapon.increaseSpeed(0.5); // Dagger gets speed boost
                } else if (this.player2.weapon.type === WeaponType.SPEAR) {
                    (this.player2.weapon as any).increaseSize(0.2); // Spear gets size boost
                }
                
                this.updateWeaponStatsDisplay();
                this.player2.weapon.isHitting = true;
                
                if (defeated) {
                    this.endGame('Ball 2 Wins!');
                }
            }
        } else {
            this.player2.weapon.isHitting = false;
        }
    }

    applyPhysicsConstraints() {
        const MIN_VELOCITY = 2;
        const MIN_HORIZONTAL_VELOCITY = 5;

        // Apply constraints to both players
        [this.player1, this.player2].forEach(player => {
            player.preventVerticalBouncing(MIN_HORIZONTAL_VELOCITY);
            player.ensureMinimumSpeed(MIN_VELOCITY);
            player.limitSpeed(MAX_VELOCITY);
        });
    }

    handleCollision(bodyA: any, bodyB: any) {
        if (!this.gameActive) return;

        const labelA = bodyA.label;
        const labelB = bodyB.label;

        // Only handle ball vs ball collision
        if ((labelA === 'ball1' && labelB === 'ball2') || (labelA === 'ball2' && labelB === 'ball1')) {
            this.collideCallback(bodyA, bodyB);
        }
    }

    updateWeaponStatsDisplay() {
        if (!this.weaponStatsText) {
            this.weaponStatsText = this.add.text(200, 20, '', {
                fontSize: '18px',
                color: '#ffffff',
                fontFamily: 'Anton'
            }).setOrigin(0.5);
        }
        
        this.weaponStatsText.setText(
            `Red ${this.player1.weapon.type} (${this.player1.weapon.damage}dmg, ${this.player1.weapon.spinSpeed.toFixed(1)}x${this.player1.weapon.type === WeaponType.SPEAR ? `, ${(this.player1.weapon as any).getSizeMultiplier().toFixed(1)}x size` : ''}) | Blue ${this.player2.weapon.type} (${this.player2.weapon.damage}dmg, ${this.player2.weapon.spinSpeed.toFixed(1)}x${this.player2.weapon.type === WeaponType.SPEAR ? `, ${(this.player2.weapon as any).getSizeMultiplier().toFixed(1)}x size` : ''})`
        );
    }

    flashBall(player: Player) {
        // Flash the player's ball
        player.flash(this, 100);
        
        // Freeze frame effect
        this.matter.world.pause();
        this.tweens.pauseAll();
        this.gameFreezed = true;
        
        // Resume game after freeze frame
        this.time.delayedCall(100, () => {
            this.matter.world.resume();
            this.tweens.resumeAll();
            this.gameFreezed = false;
        });
    }

    endGame(winner: string) {
        this.gameActive = false;
        
        // Stop both players
        this.player1.setVelocity({ x: 0, y: 0 });
        this.player2.setVelocity({ x: 0, y: 0 });
        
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

    collideCallback (_body1: any, _body2: any) {
        // Handle collision between two bodies - no speed changes
        // Let the physics engine handle the natural collision response
        // This preserves energy without artificial speed increases
    }
}
