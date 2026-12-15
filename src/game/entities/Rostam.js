// کلاس ماژولار شخصیت رستم (ثابت و قابل استفاده در هر ۷ خوان)
import {
  ROSTAM_CLEAN_KEY,
  FRAME_W,
  FRAME_H,
  FOOT_BASELINE_Y,
} from "./rostamSpriteBuilder";
import { useGameStore } from "../gameStore/gameStore";

const VISUAL_SCALE = 0.82;
// فاصله دقیق کف پوتین رستم از مرکز عمودی اسپرایت (برای نشستن دقیق روی سکو)
const FOOT_OFFSET_Y = (FOOT_BASELINE_Y - FRAME_H / 2) * VISUAL_SCALE;

export default class Rostam {
  constructor(scene, x, floorY, onHpChange) {
    this.scene = scene;
    this.onHpChange = onHpChange;

    const stats = useGameStore.getState().stats || {};
    this.maxHp = stats.maxHealth ?? 150;
    this.hp = this.maxHp;
    this.attackPower = stats.attackPower ?? 35;

    this.facing = 1; // 1 راست، -1 چپ
    this.isAttacking = false;
    this.isHurt = false;
    this.isDead = false;
    this.isInvulnerable = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.attackCooldown = 0;
    this.wasOnGround = true;

    const startY = floorY - FOOT_OFFSET_Y - 1;

    // سایه پویا دقیقاً روی سطح زمین زیر پا
    this.shadow = scene.add
      .ellipse(x, floorY - 3, 74, 16, 0x000000, 0.42)
      .setDepth(9);

    // ساخت اسپرایت اصلی با فیزیک Arcade
    this.sprite = scene.physics.add.sprite(
      x,
      startY,
      ROSTAM_CLEAN_KEY,
      "idle_1",
    );
    this.sprite.setScale(VISUAL_SCALE);
    this.sprite.setDepth(10);
    this.sprite.setCollideWorldBounds(true);

    // تنظیم دقیق کادر برخورد روی تنه و کف پوتین‌ها
    const bodyW = 78;
    const bodyH = 196;
    this.sprite.body.setSize(bodyW, bodyH);
    this.sprite.body.setOffset((FRAME_W - bodyW) / 2, FOOT_BASELINE_Y - bodyH);
    this.sprite.body.setGravityY(1550);
    this.sprite.body.setMaxVelocity(460, 980);

    // ناحیه برخورد ضربه گرز
    this.attackHitbox = scene.add.zone(x, startY, 130, 125);
    scene.physics.add.existing(this.attackHitbox);
    this.attackHitbox.body.setAllowGravity(false);
    this.attackHitbox.body.enable = false;

    this.sprite.play("rostam_idle");

    this.sprite.on("animationcomplete-rostam_attack", () => {
      this.isAttacking = false;
      this.attackHitbox.body.enable = false;
    });
  }

  get body() {
    return this.sprite.body;
  }

  get x() {
    return this.sprite.x;
  }

  get y() {
    return this.sprite.y;
  }

  // جایگذاری دقیق کف پای رستم روی هر ارتفاع سکو یا زمین
  placeOnFloor(x, floorY) {
    const targetY = floorY - FOOT_OFFSET_Y - 1;
    this.sprite.setPosition(x, targetY);
    this.body.reset(x, targetY);
    this.shadow.setPosition(x, floorY - 3);
    this.wasOnGround = true;
  }

  triggerJump() {
    if (this.isDead) return;
    this.jumpBufferTimer = 150;
  }

  triggerAttack() {
    if (
      this.isDead ||
      this.isHurt ||
      this.isAttacking ||
      this.attackCooldown > 0
    )
      return;

    this.isAttacking = true;
    this.attackCooldown = 460;
    this.sprite.play("rostam_attack", true);

    if (this.body.blocked.down) {
      this.body.setVelocityX(this.facing * 120);
    }

    // فعال شدن Hitbox روی فریم قوس نورانی (بدون لرزش صفحه)
    this.scene.time.delayedCall(95, () => {
      if (this.isDead || !this.isAttacking) return;

      this.attackHitbox.setPosition(
        this.sprite.x + this.facing * 92,
        this.sprite.y + 12,
      );
      this.attackHitbox.body.enable = true;

      this.scene.events.emit(
        "rostam-mace-swing",
        this.attackHitbox,
        this.attackPower,
      );

      this.scene.time.delayedCall(150, () => {
        if (this.attackHitbox?.body) {
          this.attackHitbox.body.enable = false;
        }
      });
    });
  }

  takeDamage(amount, knockbackDir = -1) {
    if (this.isDead || this.isInvulnerable) return;

    this.hp = Math.max(0, this.hp - amount);
    if (this.onHpChange) this.onHpChange(this.hp, this.maxHp);

    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.isHurt = true;
    this.isAttacking = false;
    this.isInvulnerable = true;
    this.attackHitbox.body.enable = false;

    this.sprite.play("rostam_hurt", true);
    this.body.setVelocity(knockbackDir * 240, -280);

    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0.45,
      duration: 85,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        if (this.sprite) this.sprite.setAlpha(1);
        this.isInvulnerable = false;
      },
    });

    this.scene.time.delayedCall(280, () => {
      this.isHurt = false;
    });
  }

  healFull() {
    if (this.isDead) return;
    this.hp = this.maxHp;
    if (this.onHpChange) this.onHpChange(this.hp, this.maxHp);

    this.sprite.setTint(0x7dffb3);
    this.scene.time.delayedCall(240, () => {
      if (this.sprite) this.sprite.clearTint();
    });
  }

  die() {
    this.isDead = true;
    this.isAttacking = false;
    this.attackHitbox.body.enable = false;
    this.body.setVelocityX(0);
    this.sprite.play("rostam_dead", true);
    this.scene.events.emit("rostam-died");
  }

  spawnDust(count = 7) {
    const footY = this.body.bottom - 2;
    const emitter = this.scene.add
      .particles(this.sprite.x, footY, "dust_dot", {
        speedX: { min: -75, max: 75 },
        speedY: { min: -45, max: -8 },
        scale: { start: 0.9, end: 0 },
        alpha: { start: 0.72, end: 0 },
        lifespan: 300,
        tint: 0xd9c29c,
        emitting: false,
      })
      .setDepth(12);

    emitter.explode(count);
    this.scene.time.delayedCall(340, () => emitter.destroy());
  }

  update(time, delta, input) {
    if (!this.sprite?.body) return;

    const onGround = this.body.blocked.down || this.body.touching.down;
    this.shadow.setPosition(
      Math.round(this.sprite.x),
      Math.round(this.body.bottom - 3),
    );
    this.shadow.setAlpha(onGround ? 0.42 : 0.14);
    this.shadow.setScale(onGround ? 1 : 0.65, 1);

    if (this.isDead) return;

    if (onGround && !this.wasOnGround) {
      this.spawnDust(7);
    }
    this.wasOnGround = onGround;

    this.coyoteTimer = onGround ? 120 : Math.max(0, this.coyoteTimer - delta);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - delta);
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);

    if (this.isHurt) return;

    if (this.isAttacking) {
      if (onGround) {
        this.body.setVelocityX(this.body.velocity.x * 0.86);
      }
      return;
    }

    const moveSpeed = 365;
    if (input.left && !input.right) {
      this.body.setVelocityX(-moveSpeed);
      this.facing = -1;
      this.sprite.setFlipX(true);
    } else if (input.right && !input.left) {
      this.body.setVelocityX(moveSpeed);
      this.facing = 1;
      this.sprite.setFlipX(false);
    } else {
      this.body.setVelocityX(0);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.body.setVelocityY(-760);
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.spawnDust(6);
    }

    if (!onGround) {
      if (this.sprite.anims.currentAnim?.key !== "rostam_jump") {
        this.sprite.play("rostam_jump", true);
      }
    } else if (Math.abs(this.body.velocity.x) > 20) {
      if (this.sprite.anims.currentAnim?.key !== "rostam_run") {
        this.sprite.play("rostam_run", true);
      }
    } else {
      if (this.sprite.anims.currentAnim?.key !== "rostam_idle") {
        this.sprite.play("rostam_idle", true);
      }
    }
  }
}
