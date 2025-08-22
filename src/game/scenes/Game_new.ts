import { EventBus } from '../EventBus';
import { Scene } from 'phaser';
import { Player } from '../Player';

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

        // Create players using the new Player class
        this.player1 = new Player(
            this,
            100, 200,           // position
            0xff6b6b,           // ball color (red)
            0xff0000,           // weapon color (red)
            { x: 3, y: 2 },     // initial velocity
            -1,                 // weapon spin direction (counter-clockwise)
            'ball1'             // physics label
        );

        this.player2 = new Player(
            this,
            300, 200,           // position
            0x4ecdc4,           // ball color (blue)
            0x0066cc,           // weapon color (blue)
            { x: -10, y: -2 },  // initial velocity
            1,                  // weapon spin direction (clockwise)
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
        const weaponHitRadius = 30;
        const weaponParryRadius = 35;

        // Check weapon vs weapon collision (parry)
        if (this.player1.weapon.checkWeaponCollision(this.player2.weapon, weaponParryRadius)) {
            if (!this.weaponsColliding) {
                // Reverse both weapon spin directions
                this.player1.weapon.reverseDirection();
                this.player2.weapon.reverseDirection();
                this.weaponsColliding = true;
            }
        } else {
            this.weaponsColliding = false;
        }

        // Check weapon 1 vs player 2
        if (this.player1.weapon.checkCollision(this.player2.ball.x, this.player2.ball.y, weaponHitRadius)) {
            if (!this.player1.weapon.isHitting) {
                const defeated = this.player2.takeDamage(this.player1.weapon.damage);
                this.flashBall(this.player2);
                this.player1.weapon.increaseDamage(1);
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
        if (this.player2.weapon.checkCollision(this.player1.ball.x, this.player1.ball.y, weaponHitRadius)) {
            if (!this.player2.weapon.isHitting) {
                const defeated = this.player1.takeDamage(this.player2.weapon.damage);
                this.flashBall(this.player1);
                this.player2.weapon.increaseSpeed(0.5);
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
            `Red Damage: ${this.player1.weapon.damage} | Blue Speed: ${this.player2.weapon.spinSpeed.toFixed(1)}x`
        );
    }

    flashBall(player: Player) {
        // Flash the player's ball
        player.flash(this, 150);
        
        // Freeze frame effect
        this.matter.world.pause();
        this.tweens.pauseAll();
        this.gameFreezed = true;
        
        // Resume game after freeze frame
        this.time.delayedCall(150, () => {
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
