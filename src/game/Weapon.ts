export class Weapon {
    public graphics: Phaser.GameObjects.Rectangle;
    public orbitAngle: number = 0;
    public spinDirection: number = 1; // 1 = clockwise, -1 = counter-clockwise
    public damage: number = 1;
    public spinSpeed: number = 1;
    public rotationCount: number = 0;
    public isHitting: boolean = false;
    
    private scene: Phaser.Scene;
    private weaponWidth: number = 8;
    private weaponHeight: number = 40;
    private orbitRadius: number = this.weaponHeight + 5;

    constructor(
        scene: Phaser.Scene, 
        x: number, 
        y: number, 
        color: number,
        spinDirection: number = 1
    ) {
        this.scene = scene;
        this.spinDirection = spinDirection;
        
        // Create weapon visual
        this.graphics = scene.add.rectangle(x, y, this.weaponWidth, this.weaponHeight, color);
        
        // Add spinning animation for visual effect
        scene.tweens.add({
            targets: this.graphics,
            rotation: spinDirection > 0 ? Math.PI * 2 : -Math.PI * 2,
            duration: 800,
            repeat: -1,
            ease: 'Linear'
        });
    }

    update(ballX: number, ballY: number, deltaTime: number = 16.67, gameFreezed: boolean = false): void {
        if (!gameFreezed) {
            // Update orbit angle based on spin speed and direction
            const angleChange = this.spinDirection * this.spinSpeed * Math.PI * 2 / 1000 * deltaTime;
            this.orbitAngle += angleChange;
            
            // Track cumulative rotation for damage reset
            this.rotationCount += Math.abs(angleChange);
            
            // Reset hit tracking after a full rotation (2π radians)
            if (this.rotationCount >= Math.PI * 2) {
                this.isHitting = false;
                this.rotationCount = 0;
            }
        }

        // Position weapon around ball
        this.graphics.x = ballX + Math.cos(this.orbitAngle) * this.orbitRadius;
        this.graphics.y = ballY + Math.sin(this.orbitAngle) * this.orbitRadius;
        
        // Make weapon perpendicular (pointing radially outward from ball)
        this.graphics.rotation = this.orbitAngle + Math.PI / 2;
    }

    checkCollision(targetX: number, targetY: number, hitRadius: number = 30): boolean {
        // For fast spinning weapons, check multiple points along the arc
        if (this.spinSpeed > 2) {
            const angleStep = this.spinDirection * this.spinSpeed * Math.PI * 2 / 1000 * 16.67;
            const checkSteps = Math.max(3, Math.ceil(Math.abs(angleStep) * 5));
            
            for (let i = 0; i <= checkSteps; i++) {
                const interpolatedAngle = this.orbitAngle - (angleStep * i / checkSteps);
                const weaponX = this.graphics.x + Math.cos(interpolatedAngle) * this.orbitRadius;
                const weaponY = this.graphics.y + Math.sin(interpolatedAngle) * this.orbitRadius;
                
                const distance = Phaser.Math.Distance.Between(weaponX, weaponY, targetX, targetY);
                if (distance < hitRadius) {
                    return true;
                }
            }
            return false;
        } else {
            // Simple distance check for slower weapons
            const distance = Phaser.Math.Distance.Between(this.graphics.x, this.graphics.y, targetX, targetY);
            return distance < hitRadius;
        }
    }

    checkWeaponCollision(otherWeapon: Weapon, collisionRadius: number = 35): boolean {
        const distance = Phaser.Math.Distance.Between(
            this.graphics.x, this.graphics.y, 
            otherWeapon.graphics.x, otherWeapon.graphics.y
        );
        return distance < collisionRadius;
    }

    reverseDirection(): void {
        this.spinDirection *= -1;
    }

    increaseDamage(amount: number = 1): void {
        this.damage += amount;
    }

    increaseSpeed(amount: number = 0.5): void {
        this.spinSpeed += amount;
    }

    destroy(): void {
        this.graphics.destroy();
    }
}
