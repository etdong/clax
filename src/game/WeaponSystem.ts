export enum WeaponType {
    SWORD = 'sword',
    HAMMER = 'hammer',
    SPEAR = 'spear',
    DAGGER = 'dagger'
}

export interface WeaponConfig {
    type: WeaponType;
    color: number;
    spinDirection: number;
}

export abstract class BaseWeapon {
    public graphics: Phaser.GameObjects.Shape;
    public orbitAngle: number = 0;
    public spinDirection: number = 1;
    public damage: number = 1;
    public spinSpeed: number = 1;
    public rotationCount: number = 0;
    public isHitting: boolean = false;
    public type: WeaponType;
    
    protected scene: Phaser.Scene;
    protected orbitRadius: number = 50;

    constructor(scene: Phaser.Scene, x: number, y: number, config: WeaponConfig) {
        this.scene = scene;
        this.spinDirection = config.spinDirection;
        this.type = config.type;
        this.graphics = this.createGraphics(x, y, config.color);
        this.addAnimation();
    }

    protected abstract createGraphics(x: number, y: number, color: number): Phaser.GameObjects.Shape;
    protected abstract getHitRadius(): number;
    protected abstract getDamageMultiplier(): number;
    protected abstract getSpeedMultiplier(): number;

    protected addAnimation(): void {
        this.scene.tweens.add({
            targets: this.graphics,
            rotation: this.spinDirection > 0 ? Math.PI * 2 : -Math.PI * 2,
            duration: 800,
            repeat: -1,
            ease: 'Linear'
        });
    }

    update(ballX: number, ballY: number, deltaTime: number = 16.67, gameFreezed: boolean = false): void {
        if (!gameFreezed) {
            const angleChange = this.spinDirection * this.spinSpeed * Math.PI * 2 / 1000 * deltaTime;
            this.orbitAngle += angleChange;
            
            this.rotationCount += Math.abs(angleChange);
            
            if (this.rotationCount >= Math.PI * 2) {
                this.isHitting = false;
                this.rotationCount = 0;
            }
        }

        this.graphics.x = ballX + Math.cos(this.orbitAngle) * this.orbitRadius;
        this.graphics.y = ballY + Math.sin(this.orbitAngle) * this.orbitRadius;
        this.graphics.rotation = this.orbitAngle + Math.PI / 2;
    }

    checkCollision(targetX: number, targetY: number): boolean {
        const hitRadius = this.getHitRadius();
        
        if (this.spinSpeed > 2) {
            const angleStep = this.spinDirection * this.spinSpeed * Math.PI * 2 / 1000 * 16.67;
            const checkSteps = Math.max(2, Math.ceil(Math.abs(angleStep) * 3)); // Reduced multiplier
            
            // Get the ball position (center of orbit)
            const ballX = this.graphics.x - Math.cos(this.orbitAngle) * this.orbitRadius;
            const ballY = this.graphics.y - Math.sin(this.orbitAngle) * this.orbitRadius;
            
            for (let i = 0; i <= checkSteps; i++) {
                const interpolatedAngle = this.orbitAngle - (angleStep * i / checkSteps);
                const weaponX = ballX + Math.cos(interpolatedAngle) * this.orbitRadius;
                const weaponY = ballY + Math.sin(interpolatedAngle) * this.orbitRadius;
                
                const distance = Phaser.Math.Distance.Between(weaponX, weaponY, targetX, targetY);
                if (distance < hitRadius) {
                    return true;
                }
            }
            return false;
        } else {
            const distance = Phaser.Math.Distance.Between(this.graphics.x, this.graphics.y, targetX, targetY);
            return distance < hitRadius;
        }
    }

    checkWeaponCollision(otherWeapon: BaseWeapon, collisionRadius: number = 35): boolean {
        const distance = Phaser.Math.Distance.Between(
            this.graphics.x, this.graphics.y, 
            otherWeapon.graphics.x, otherWeapon.graphics.y
        );
        return distance < collisionRadius;
    }

    reverseDirection(): void {
        this.spinDirection *= -1;
        // Reset rotation count to ensure full rotation cooldown after parry
        this.rotationCount = 0;
        // Keep isHitting true to prevent immediate hits after parry
        this.isHitting = true;
    }

    increaseDamage(amount: number = 1): void {
        this.damage += amount * this.getDamageMultiplier();
    }

    increaseSpeed(amount: number = 0.5): void {
        this.spinSpeed += amount * this.getSpeedMultiplier();
    }

    destroy(): void {
        this.graphics.destroy();
    }
}

// Specific weapon implementations
export class Sword extends BaseWeapon {
    protected createGraphics(x: number, y: number, color: number): Phaser.GameObjects.Rectangle {
        return this.scene.add.rectangle(x, y, 8, 45, color);
    }

    protected getHitRadius(): number { return 45; } // Half the length (45/2) for better match
    protected getDamageMultiplier(): number { return 1; } // Sword gets damage boost
    protected getSpeedMultiplier(): number { return 1; }
}

export class Hammer extends BaseWeapon {
    protected createGraphics(x: number, y: number, color: number): Phaser.GameObjects.Rectangle {
        return this.scene.add.rectangle(x, y, 15, 35, color);
    }

    protected getHitRadius(): number { return 35; } // Slightly larger than half length (35/2) due to width
    protected getDamageMultiplier(): number { return 1; } // Normal damage multiplier
    protected getSpeedMultiplier(): number { return 0.5; } // Slower speed increase
}

export class Spear extends BaseWeapon {
    private baseWidth: number = 4;
    private baseHeight: number = 60;
    private sizeMultiplier: number = 1;

    protected createGraphics(x: number, y: number, color: number): Phaser.GameObjects.Rectangle {
        return this.scene.add.rectangle(x, y, this.baseWidth, this.baseHeight, color);
    }

    protected getHitRadius(): number { return 40 + (this.sizeMultiplier - 1) * 10; } // Reach increases with size
    protected getDamageMultiplier(): number { return 0.8; }
    protected getSpeedMultiplier(): number { return 1.2; } // Faster speed increase

    getSizeMultiplier(): number {
        return this.sizeMultiplier;
    }

    checkCollision(targetX: number, targetY: number): boolean {
        // For spears, check collision along the entire length of the weapon
        const currentLength = this.baseHeight * this.sizeMultiplier;
        const halfLength = currentLength / 2;
        
        // Use the orbit angle + PI/2 (same as graphics.rotation calculation)
        const weaponAngle = this.orbitAngle + Math.PI / 2;
        
        // Calculate the start and end points of the spear based on its center position
        const centerX = this.graphics.x;
        const centerY = this.graphics.y;
        
        const startX = centerX - Math.cos(weaponAngle) * halfLength;
        const startY = centerY - Math.sin(weaponAngle) * halfLength;
        const endX = centerX + Math.cos(weaponAngle) * halfLength;
        const endY = centerY + Math.sin(weaponAngle) * halfLength;
        
        // Check distance from target to the line segment (spear)
        const hitWidth = this.baseWidth + 10; // Add some tolerance
        
        // Calculate distance from point to line segment
        const A = targetX - startX;
        const B = targetY - startY;
        const C = endX - startX;
        const D = endY - startY;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        
        if (lenSq !== 0) {
            param = dot / lenSq;
        }
        
        let xx, yy;
        
        if (param < 0) {
            xx = startX;
            yy = startY;
        } else if (param > 1) {
            xx = endX;
            yy = endY;
        } else {
            xx = startX + param * C;
            yy = startY + param * D;
        }
        
        const dx = targetX - xx;
        const dy = targetY - yy;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        return distance < hitWidth;
    }

    increaseSize(amount: number = 0.2): void {
        this.sizeMultiplier += amount;
        const newWidth = this.baseWidth; // Keep width constant
        const newHeight = this.baseHeight * this.sizeMultiplier; // Only increase length
        
        // Update the graphics size
        (this.graphics as Phaser.GameObjects.Rectangle).setSize(newWidth, newHeight);
        this.graphics.setDisplaySize(newWidth, newHeight);
    }
}

export class Dagger extends BaseWeapon {
    protected createGraphics(x: number, y: number, color: number): Phaser.GameObjects.Rectangle {
        return this.scene.add.rectangle(x, y, 6, 30, color);
    }

    protected getHitRadius(): number { return 30; } // Smaller radius to match the compact dagger size
    protected getDamageMultiplier(): number { return 1; }
    protected getSpeedMultiplier(): number { return 1; } // Much faster spinning
}

export class WeaponFactory {
    static createWeapon(scene: Phaser.Scene, x: number, y: number, config: WeaponConfig): BaseWeapon {
        switch (config.type) {
            case WeaponType.SWORD:
                return new Sword(scene, x, y, config);
            case WeaponType.HAMMER:
                return new Hammer(scene, x, y, config);
            case WeaponType.SPEAR:
                return new Spear(scene, x, y, config);
            case WeaponType.DAGGER:
                return new Dagger(scene, x, y, config);
            default:
                return new Sword(scene, x, y, config); // Default fallback
        }
    }
}
