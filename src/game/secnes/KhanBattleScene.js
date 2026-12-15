import Phaser from "phaser";
import { KHAN_1_CONFIG, BASE_W, BASE_H } from "../levels/khan1Config";
import rostamSheetUrl from "../characters/images/rostam-sheet.png";
import { buildRostamAtlasAndAnims } from "../entities/rostamSpriteBuilder";
import Rostam from "../entities/Rostam";

const ROSTAM_RAW_KEY = "rostam_sheet_raw";
const SEAM_OVERLAP = 96;

export default class KhanBattleScene extends Phaser.Scene {
  constructor() {
    super("KhanBattleScene");
    this.levelConfig = KHAN_1_CONFIG;
    this.touchInput = { left: false, right: false, jump: false, attack: false };
    this.currentZoneIndex = 0;
    this.zoneRanges = [];
    this.worldW = BASE_W;
    this.baseFloorY = 562;
    this.onZoneChange = null;
    this.onRostamHpChange = null;
  }

  init(data) {
    if (data?.levelConfig) this.levelConfig = data.levelConfig;
    if (data?.onZoneChange) this.onZoneChange = data.onZoneChange;
    if (data?.onRostamHpChange) this.onRostamHpChange = data.onRostamHpChange;
  }

  preload() {
    this.levelConfig.zones.forEach((zone) => {
      if (!this.textures.exists(zone.bgKey)) {
        this.load.image(zone.bgKey, zone.bgUrl);
      }
    });

    if (!this.textures.exists(ROSTAM_RAW_KEY)) {
      this.load.image(ROSTAM_RAW_KEY, rostamSheetUrl);
    }
  }

  create() {
    const zones = this.levelConfig.zones;
    this.baseFloorY = zones[0]?.floorY ?? 562;
    this.worldW =
      zones.length > 1
        ? BASE_W + (zones.length - 1) * (BASE_W - SEAM_OVERLAP)
        : BASE_W;

    // افزایش دقت تشخیص برخورد در سرعت‌های بالا (جلوگیری از رد شدن از موانع)
    this.physics.world.OVERLAP_BIAS = 16;
    this.physics.world.TILE_BIAS = 32;

    this.cameras.main.setBackgroundColor(
      this.levelConfig.skyColor || "#5c89c9",
    );
    this.cameras.main.roundPixels = true;
    this.physics.world.setBounds(0, 0, this.worldW, BASE_H);
    this.cameras.main.setBounds(0, 0, this.worldW, BASE_H);

    this.createProceduralEffects();

    // گروه موانع توپر (برخورد از هر ۴ طرف) و سکوهای یک‌طرفه
    this.solidGroup = this.physics.add.staticGroup();
    this.oneWayGroup = this.physics.add.staticGroup();

    this.buildLinearWorld(zones);

    // ذرات سبک غبار طلایی در طول مسیر
    this.add
      .particles(0, 0, "dust_dot", {
        x: { min: 0, max: this.worldW },
        y: { min: 80, max: this.baseFloorY - 90 },
        lifespan: { min: 4500, max: 7000 },
        speedX: { min: -14, max: 16 },
        speedY: { min: -8, max: 8 },
        scale: { start: 0.45, end: 0 },
        alpha: { start: 0.45, end: 0 },
        frequency: 240,
        maxParticles: 24,
        blendMode: "ADD",
      })
      .setDepth(15);

    // ساخت شخصیت رستم روی زمین
    buildRostamAtlasAndAnims(this, ROSTAM_RAW_KEY);
    const startX = zones[0]?.spawnLeft?.x ?? 140;
    this.rostam = new Rostam(
      this,
      startX,
      this.baseFloorY,
      this.onRostamHpChange,
    );

    // برخورد کامل رستم با زمین و تمام موانع توپر (چپ، راست، بالا، پایین)
    this.physics.add.collider(this.rostam.sprite, this.solidGroup);

    // برخورد دقیق با سکوهای یک‌طرفه (بر اساس موقعیت فریم قبلی برای جلوگیری از سقوط از داخل سکو)
    this.physics.add.collider(
      this.rostam.sprite,
      this.oneWayGroup,
      null,
      (player, platform) => {
        const prevBottom = player.body.prev.y + player.body.height;
        return (
          player.body.velocity.y >= 0 && prevBottom <= platform.body.top + 12
        );
      },
      this,
    );

    // دوربین خطی نرم
    this.applyCameraScale(this.scale.width, this.scale.height);
    this.cameras.main.centerOn(this.rostam.x, this.rostam.y);
    this.cameras.main.startFollow(this.rostam.sprite, true, 0.14, 0.14);
    this.scale.on("resize", (gameSize) => {
      this.applyCameraScale(gameSize.width, gameSize.height);
    });

    this.currentZoneIndex = 0;
    if (typeof this.onZoneChange === "function" && zones[0]) {
      this.onZoneChange(zones[0].id, zones[0].title);
    }

    // کنترل کیبورد
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keySpace = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE,
    );
    this.keyJ = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J);
  }

  buildLinearWorld(zones) {
    this.zoneRanges = [];

    // زمین یکپارچه و توپر در طول کل مرحله
    this.addObstacle(
      0,
      this.baseFloorY,
      this.worldW,
      BASE_H - this.baseFloorY + 60,
      false,
    );

    zones.forEach((zone, idx) => {
      const offsetX = idx * (BASE_W - SEAM_OVERLAP);
      const yShift = this.baseFloorY - zone.floorY;
      const blendedKey = `${zone.bgKey}_seamless_${idx}`;

      if (!this.textures.exists(blendedKey)) {
        const srcImg = this.textures.get(zone.bgKey).getSourceImage();
        const canvasTex = this.textures.createCanvas(
          blendedKey,
          BASE_W,
          BASE_H,
        );
        const ctx = canvasTex.getContext();

        if (yShift > 0) {
          ctx.drawImage(
            srcImg,
            0,
            0,
            srcImg.width,
            2,
            0,
            0,
            BASE_W,
            yShift + 2,
          );
          ctx.drawImage(srcImg, 0, yShift, BASE_W, BASE_H);
        } else if (yShift < 0) {
          ctx.drawImage(srcImg, 0, yShift, BASE_W, BASE_H);
          ctx.drawImage(
            srcImg,
            0,
            srcImg.height - 2,
            srcImg.width,
            2,
            0,
            BASE_H + yShift - 1,
            BASE_W,
            Math.abs(yShift) + 2,
          );
        } else {
          ctx.drawImage(srcImg, 0, 0, BASE_W, BASE_H);
        }

        if (idx > 0) {
          const grad = ctx.createLinearGradient(0, 0, SEAM_OVERLAP, 0);
          grad.addColorStop(0, "rgba(0, 0, 0, 0)");
          grad.addColorStop(0.25, "rgba(0, 0, 0, 0.18)");
          grad.addColorStop(0.5, "rgba(0, 0, 0, 0.5)");
          grad.addColorStop(0.75, "rgba(0, 0, 0, 0.82)");
          grad.addColorStop(1, "rgba(0, 0, 0, 1)");

          ctx.globalCompositeOperation = "destination-in";
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, BASE_W, BASE_H);
          ctx.globalCompositeOperation = "source-over";
        }

        canvasTex.refresh();
      }

      this.add.image(offsetX, 0, blendedKey).setOrigin(0, 0).setDepth(idx);

      // ساخت موانع و سکوهای بخش با تراز دقیق
      (zone.platforms || []).forEach((p) => {
        const worldY = p.y + yShift;
        const height = p.toFloor
          ? Math.max(24, this.baseFloorY - worldY + 4)
          : p.height || 30;

        this.addObstacle(
          offsetX + p.x,
          worldY,
          p.width,
          height,
          Boolean(p.oneWay),
        );
      });

      this.zoneRanges.push({
        index: idx,
        id: zone.id,
        title: zone.title,
        startX: idx === 0 ? 0 : offsetX + SEAM_OVERLAP / 2,
        endX:
          idx === zones.length - 1
            ? this.worldW
            : offsetX + BASE_W - SEAM_OVERLAP / 2,
      });
    });
  }

  addObstacle(x, y, width, height, isOneWay = false) {
    const cx = x + width / 2;
    const cy = y + height / 2;

    const rect = this.add.rectangle(
      cx,
      cy,
      width,
      height,
      isOneWay ? 0x00ff88 : 0xff3b30,
      this.levelConfig.debugHitboxes ? 0.38 : 0,
    );
    rect.setDepth(18);

    // ابتدا به گروه استاتیک اضافه می‌شود، سپس ابعاد و جهت برخورد قفل می‌شوند
    if (isOneWay) {
      this.oneWayGroup.add(rect);
      rect.body.setSize(width, height, true);
      rect.body.updateFromGameObject();
      rect.body.checkCollision.up = true;
      rect.body.checkCollision.down = false;
      rect.body.checkCollision.left = false;
      rect.body.checkCollision.right = false;
    } else {
      this.solidGroup.add(rect);
      rect.body.setSize(width, height, true);
      rect.body.updateFromGameObject();
      rect.body.checkCollision.up = true;
      rect.body.checkCollision.down = true;
      rect.body.checkCollision.left = true;
      rect.body.checkCollision.right = true;
    }
  }

  applyCameraScale(viewW, viewH) {
    if (!this.cameras?.main || viewW <= 0 || viewH <= 0) return;
    const zoom = Math.max(viewW / BASE_W, viewH / BASE_H);
    this.cameras.main.setZoom(zoom);
    this.cameras.main.setBounds(0, 0, this.worldW, BASE_H);
  }

  createProceduralEffects() {
    if (!this.textures.exists("dust_dot")) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffe8a3, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture("dust_dot", 8, 8);
      g.destroy();
    }
  }

  setTouchControl(action, isPressed) {
    if (action === "jump" && isPressed) this.rostam?.triggerJump();
    if (action === "attack" && isPressed) this.rostam?.triggerAttack();
    this.touchInput[action] = isPressed;
  }

  healRostam() {
    this.rostam?.healFull();
  }

  update(time, delta) {
    if (!this.rostam) return;

    const wantJump =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keyW);
    if (wantJump) this.rostam.triggerJump();

    const wantAttack =
      Phaser.Input.Keyboard.JustDown(this.keySpace) ||
      Phaser.Input.Keyboard.JustDown(this.keyJ);
    if (wantAttack) this.rostam.triggerAttack();

    this.rostam.update(time, delta, {
      left:
        this.cursors.left.isDown || this.keyA.isDown || this.touchInput.left,
      right:
        this.cursors.right.isDown || this.keyD.isDown || this.touchInput.right,
    });

    const activeRange = this.zoneRanges.find(
      (r) => this.rostam.x >= r.startX && this.rostam.x <= r.endX,
    );
    if (activeRange && activeRange.index !== this.currentZoneIndex) {
      this.currentZoneIndex = activeRange.index;
      if (typeof this.onZoneChange === "function") {
        this.onZoneChange(activeRange.id, activeRange.title);
      }
    }
  }
}
