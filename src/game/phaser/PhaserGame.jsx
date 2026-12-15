import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import KhanBattleScene from '../secnes/KhanBattleScene';
import { KHAN_1_CONFIG } from '../levels/khan1Config';
import { useGameStore } from '../gameStore/gameStore';

export default function PhaserGame() {
    const mountRef = useRef(null);
    const sceneRef = useRef(null);

    const stats = useGameStore((s) => s.stats || {});
    const inventory = useGameStore((s) => s.inventory || {});

    const initialMaxHp = stats.maxHealth ?? 150;
    const [maxHp, setMaxHp] = useState(initialMaxHp);
    const [rostamHp, setRostamHp] = useState(initialMaxHp);
    const [zoneTitle, setZoneTitle] = useState(KHAN_1_CONFIG.subtitle);

    useEffect(() => {
        if (!mountRef.current) return;

        const battleScene = new KhanBattleScene();
        battleScene.levelConfig = KHAN_1_CONFIG;
        battleScene.onZoneChange = (zone, title) => {
            if (title) {
                setZoneTitle(title);
            } else if (zone === 'boss-arena') {
                setZoneTitle('عرصه شیر ژیان')
            }
        };
        battleScene.onRostamHpChange = (newHp, newMaxHp) => {
            setRostamHp(newHp);
            if (newMaxHp) setMaxHp(newMaxHp);
        };
        sceneRef.current = battleScene;

        const game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: mountRef.current,
            width: mountRef.current.clientWidth || window.innerWidth,
            height: mountRef.current.clientHeight || window.innerHeight,
            backgroundColor: KHAN_1_CONFIG.skyColor,
            antialias: true,
            powerPreference: 'default',
            scale: {
                mode: Phaser.Scale.RESIZE,
                autoCenter: Phaser.Scale.CENTER_BOTH,
            },
            physics: {
                default: 'arcade',
                arcade: {
                    gravity: { y: 0 },
                    debug: false,
                },
            },
            scene: [battleScene],
        });

        return () => {
            sceneRef.current = null;
            game.destroy(true);
        };
    }, []);

    const handleExitToMenu = () => {
        const store = useGameStore.getState();
        if (typeof store.setGameStage === 'function') {
            store.setGameStage('MENU');
        } else {
            useGameStore.setState({ gameStage: 'MENU' });
        }
    };

    const bindTouch = (action) => ({
        onPointerDown: (e) => {
            e.preventDefault();
            sceneRef.current?.setTouchControl(action, true);
        },
        onPointerUp: (e) => {
            e.preventDefault();
            sceneRef.current?.setTouchControl(action, false);
        },
        onPointerLeave: () => sceneRef.current?.setTouchControl(action, false),
        onPointerCancel: () => sceneRef.current?.setTouchControl(action, false),
    });

    // مصرف نوشدارو و اتصال مستقیم به شخصیت رستم در Phaser
    const handleUsePotion = () => {
        const count = inventory.nooshdaroo ?? 0;
        if (count <= 0 || rostamHp >= maxHp || rostamHp <= 0) return;

        useGameStore.setState((s) => ({
            inventory: {
                ...(s.inventory || {}),
                nooshdaroo: Math.max(0, (s.inventory?.nooshdaroo ?? 0) - 1),
            },
        }));

        sceneRef.current?.healRostam();
        setRostamHp(maxHp);
    };

    const potionCount = inventory.nooshdaroo ?? 0;
    const canUsePotion = potionCount > 0 && rostamHp < maxHp && rostamHp > 0;

    return (
        <div className="battle-screen-wrapper">
            <div ref={mountRef} className="phaser-canvas-box" />

            <div className="battle-top-hud">
                <div className="hud-fighter-box">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong className="text-warning small">رستم دستان</strong>
                        <span className="small text-light">
                            {rostamHp} / {maxHp}
                        </span>
                    </div>
                    <div className="hud-hp-track mb-2">
                        <div
                            className="hud-hp-fill rostam-hp"
                            style={{ width: `${Math.min(100, (rostamHp / maxHp) * 100)}%` }}
                        />
                    </div>
                    <button
                        className="potion-quick-btn"
                        onClick={handleUsePotion}
                        disabled={!canUsePotion}
                    >
                        🧪 نوشدارو ({potionCount})
                    </button>
                </div>

                <div className="hud-khan-banner text-center">
                    <div className="khan-banner-title">{KHAN_1_CONFIG.title}</div>
                    <div className="khan-banner-sub">{zoneTitle}</div>
                    <button className="hud-retreat-btn mt-1" onClick={handleExitToMenu}>
                        بازگشت به منو
                    </button>
                </div>
            </div>

            <div className="battle-touch-controls">
                <div className="touch-dpad">
                    <button className="touch-ctrl-btn" {...bindTouch('left')} aria-label="چپ">
                        ◀
                    </button>
                    <button className="touch-ctrl-btn" {...bindTouch('right')} aria-label="راست">
                        ▶
                    </button>
                </div>

                <div className="touch-actions">
                    <button className="touch-ctrl-btn jump-btn" {...bindTouch('jump')}>
                        پرش
                    </button>
                    <button className="touch-ctrl-btn mace-attack-btn" {...bindTouch('attack')}>
                        ضربه گرز
                    </button>
                </div>
            </div>
        </div>
    );
}