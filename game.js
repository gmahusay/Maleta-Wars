// Maleta Wars: Cash & Chaos
// Main Game Engine & Controller

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // DPI Scaling
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Game State
        this.state = 'MENU'; // MENU, PLAYING, PAUSED, SHOP, GAMEOVER
        this.score = 0;
        this.budget = 1000;
        this.wave = 1;
        this.maxApprovalRating = 100;
        this.approvalRating = 100;
        this.peoplePacified = 0;
        this.totalSpent = 0;

        // Player / President Stats
        this.activePresident = 'bongbong';
        this.playerY = this.canvas.height / 2;
        this.playerX = 120;
        this.playerSpeed = 6;
        this.playerSize = 45;
        this.fireRate = 3; // shots per second
        this.lastShotTime = 0;
        this.isFiring = false;
        
        // Bomb / Suitcase Stats
        this.bombs = 2;
        this.maxBombs = 2;
        this.lastBombTime = 0;
        this.bombCooldown = 5000; // 5 seconds
        
        // Upgrades Configuration
        this.upgrades = {
            denom: { level: 1, max: 4, baseCost: 300 },
            speed: { level: 1, max: 4, baseCost: 400 },
            bomb: { level: 1, max: 3, baseCost: 500 },
            repair: { cost: 250 }
        };

        // Entities Lists
        this.projectiles = []; // Money bills
        this.suitcases = [];   // Thrown suitcases
        this.protesters = [];  // Protesters / People
        this.shouts = [];      // Megaphone shockwaves
        this.coins = [];       // Floating tax coins
        this.particles = [];   // Visual visual FX
        
        // Keyboard Inputs
        this.keys = {};
        this.mouseY = this.canvas.height / 2;
        this.mouseX = this.canvas.width / 2;
        this.useMouseControl = false;

        // Screen Shake FX
        this.shakeTime = 0;
        this.shakeIntensity = 0;

        // Wave Spawning Controller
        this.waveInProgress = false;
        this.protestersLeftToSpawn = 0;
        this.spawnTimer = 0;
        this.spawnInterval = 2000; // ms between spawns
        
        // Setup Inputs
        this.setupInputListeners();
        this.setupUIListeners();
        
        // Start Render Loop
        this.lastTime = 0;
        requestAnimationFrame((t) => this.loop(t));

        // Funny slogans for cardboard signs
        this.slogans = [
            "AYUDA ILABAS!",
            "BIGAS P20 BABAAN!",
            "SAAN ANG FUNDS?!",
            "VLOG PA MORE!",
            "CONFIDENTIAL FUNDS?!",
            "SAHOD ITAAS!",
            "GIVE US AYUDA!",
            "WE WANT CHANGE!",
            "RICE PRICES!",
            "CONFIDENTIALS PLS!"
        ];
    }

    resizeCanvas() {
        const rect = this.canvas.parentNode.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        // Re-scale player coordinates on resize
        if (this.playerY > this.canvas.height) {
            this.playerY = this.canvas.height / 2;
        }
    }

    setupInputListeners() {
        // Keyboard events
        window.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;

            // Space or E for suitcase bomb
            if ((e.key === ' ' || e.key.toLowerCase() === 'e') && this.state === 'PLAYING') {
                e.preventDefault();
                this.throwSuitcase();
            }
            if (e.key === 'Escape') {
                this.togglePause();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        // Mouse tracking
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouseX = e.clientX - rect.left;
            this.mouseY = e.clientY - rect.top;
            this.useMouseControl = true; // Switch to mouse on movement
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (this.state === 'PLAYING') {
                if (e.button === 0) { // Left Click
                    this.isFiring = true;
                } else if (e.button === 2) { // Right Click
                    e.preventDefault();
                    this.throwSuitcase();
                }
            }
        });

        window.addEventListener('mouseup', () => {
            this.isFiring = false;
        });

        // Disable right click menu inside canvas
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    setupUIListeners() {
        // Character Cards Selection
        const cards = document.querySelectorAll('.char-card');
        cards.forEach(card => {
            card.addEventListener('click', () => {
                cards.forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                this.activePresident = card.dataset.char;
                window.sounds.playShoot(); // short feedback chime
            });
        });

        // Main Menu Start Button
        document.getElementById('btnPlay').addEventListener('click', () => {
            window.sounds.init();
            window.sounds.startBgm();
            this.startGame();
        });

        // Pause Controls
        document.getElementById('btnPause').addEventListener('click', () => {
            this.togglePause();
        });

        document.getElementById('btnResume').addEventListener('click', () => {
            this.togglePause();
        });

        document.getElementById('btnExit').addEventListener('click', () => {
            this.exitToMenu();
        });

        // Mute Controls
        const btnMute = document.getElementById('btnMute');
        btnMute.addEventListener('click', () => {
            const isMuted = window.sounds.toggleMute();
            btnMute.innerText = isMuted ? '🔇' : '🔊';
        });

        // Upgrades Purchases
        document.getElementById('btnBuyDenom').addEventListener('click', () => this.buyUpgrade('denom'));
        document.getElementById('btnBuySpeed').addEventListener('click', () => this.buyUpgrade('speed'));
        document.getElementById('btnBuyBomb').addEventListener('click', () => this.buyUpgrade('bomb'));
        document.getElementById('btnBuyRepair').addEventListener('click', () => this.buyUpgrade('repair'));

        // Launch Next Wave
        document.getElementById('btnNextWave').addEventListener('click', () => {
            this.state = 'PLAYING';
            document.getElementById('shopScreen').classList.remove('active');
            document.getElementById('hudOverlay').style.display = 'flex';
            this.startWave();
        });

        // Restart button
        document.getElementById('btnRestart').addEventListener('click', () => {
            this.startGame();
        });
    }

    startGame() {
        // Reset states
        this.score = 0;
        this.budget = 1000;
        this.wave = 1;
        this.peoplePacified = 0;
        this.totalSpent = 0;

        // Reset upgrades
        this.upgrades.denom.level = 1;
        this.upgrades.speed.level = 1;
        this.upgrades.bomb.level = 1;

        // Apply President Specific Stats
        if (this.activePresident === 'bongbong') {
            this.playerSpeed = 7.2; // Fast
            this.fireRate = 4.0;    // Starts at higher fire rate (30% faster)
            this.maxApprovalRating = 100;
            this.maxBombs = 2;
        } else if (this.activePresident === 'digong') {
            this.playerSpeed = 5.0; // Slower
            this.fireRate = 2.2;    // Slower fire rate
            this.maxApprovalRating = 100;
            this.maxBombs = 3;       // Extra suitcase capacity
        } else if (this.activePresident === 'marcos') {
            this.playerSpeed = 6.0;
            this.fireRate = 3.0;
            this.maxApprovalRating = 150; // Gate is fortified 50% more!
            this.maxBombs = 2;
        }

        this.approvalRating = this.maxApprovalRating;
        this.bombs = this.maxBombs;
        this.playerY = this.canvas.height / 2;

        // Clean lists
        this.projectiles = [];
        this.suitcases = [];
        this.protesters = [];
        this.shouts = [];
        this.coins = [];
        this.particles = [];

        // UI transitions
        document.getElementById('startScreen').classList.remove('active');
        document.getElementById('gameoverScreen').classList.remove('active');
        document.getElementById('pauseScreen').classList.remove('active');
        document.getElementById('hudOverlay').style.display = 'flex';

        this.state = 'PLAYING';
        this.addNotification("DEFEND THE PALACE! PROTESTERS ARE MARCHING!", "warning");
        
        this.updateHUD();
        this.startWave();
    }

    startWave() {
        this.waveInProgress = true;
        
        // Scale number of protesters exponentially
        this.protestersLeftToSpawn = 5 + this.wave * 4;
        
        // Shorten interval as waves progress
        this.spawnInterval = Math.max(800, 2200 - this.wave * 150); 
        this.spawnTimer = 0;
        
        this.addNotification(`WAVE ${this.wave} HAS STARTED!`, "success");
        window.sounds.playPowerup();
    }

    addNotification(text, type = "normal") {
        const feed = document.getElementById('feed-container');
        const item = document.createElement('div');
        item.className = `feed-item ${type}`;
        item.innerText = text;
        feed.appendChild(item);

        // Keep last 3 items
        while (feed.children.length > 3) {
            feed.removeChild(feed.firstChild);
        }

        // Auto remove in 4 seconds
        setTimeout(() => {
            if (feed.contains(item)) {
                feed.removeChild(item);
            }
        }, 4000);
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            document.getElementById('pauseScreen').classList.add('active');
            window.sounds.stopBgm();
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            document.getElementById('pauseScreen').classList.remove('active');
            window.sounds.startBgm();
        }
    }

    exitToMenu() {
        this.state = 'MENU';
        document.getElementById('pauseScreen').classList.remove('active');
        document.getElementById('hudOverlay').style.display = 'none';
        document.getElementById('startScreen').classList.add('active');
        window.sounds.stopBgm();
    }

    // Upgrades Purchases System
    buyUpgrade(type) {
        if (type === 'repair') {
            const cost = this.upgrades.repair.cost;
            if (this.budget >= cost) {
                this.budget -= cost;
                this.totalSpent += cost;
                // Heals 35% of max rating, and boosts gate maximum by 10%
                this.maxApprovalRating = Math.round(this.maxApprovalRating * 1.1);
                this.approvalRating = Math.min(this.maxApprovalRating, this.approvalRating + Math.round(this.maxApprovalRating * 0.35));
                
                window.sounds.playUpgrade();
                this.addNotification("PALACE FORTIFIED! Gate repaired and maximum health boosted!", "success");
                this.updateShopUI();
            }
        } else {
            const upg = this.upgrades[type];
            if (upg.level < upg.max) {
                const cost = upg.baseCost * upg.level;
                if (this.budget >= cost) {
                    this.budget -= cost;
                    this.totalSpent += cost;
                    upg.level++;

                    // Apply upgrades
                    if (type === 'denom') {
                        // Level increases damage automatically in shot calculation
                    } else if (type === 'speed') {
                        // Increase firing speed
                        this.fireRate = (this.activePresident === 'bongbong' ? 4.0 : this.activePresident === 'digong' ? 2.2 : 3.0) + (upg.level - 1) * 2;
                    } else if (type === 'bomb') {
                        // Increase suitcase storage
                        this.maxBombs = (this.activePresident === 'digong' ? 3 : 2) + (upg.level - 1);
                        this.bombs = Math.min(this.maxBombs, this.bombs + 1);
                    }

                    window.sounds.playUpgrade();
                    this.addNotification(`UPGRADED ${type.toUpperCase()} TO LEVEL ${upg.level}!`, "success");
                    this.updateShopUI();
                }
            }
        }
    }

    updateShopUI() {
        document.getElementById('shopBudgetValue').innerText = this.budget.toLocaleString();
        
        // Upgrade 1: Denomination
        const denom = this.upgrades.denom;
        const btnDenom = document.getElementById('btnBuyDenom');
        const denomStats = document.getElementById('denomStats');
        if (denom.level >= denom.max) {
            denomStats.innerText = "MAX LEVEL REACHED";
            btnDenom.disabled = true;
            btnDenom.innerText = "Maxed";
            document.getElementById('shopCardDenom').classList.add('maxed');
        } else {
            const cost = denom.baseCost * denom.level;
            const text = [`₱20 Bills (Dmg: 10)`, `₱100 Bills (Dmg: 25)`, `₱500 Bills (Dmg: 60)`, `₱1000 Bills (Dmg: 150 + Pierce!)`];
            denomStats.innerText = `Current: ${text[denom.level - 1]} ➔ Next: ${text[denom.level]}`;
            btnDenom.innerText = `Upgrade (₱${cost})`;
            btnDenom.disabled = this.budget < cost;
        }

        // Upgrade 2: Speed
        const speed = this.upgrades.speed;
        const btnSpeed = document.getElementById('btnBuySpeed');
        const speedStats = document.getElementById('speedStats');
        if (speed.level >= speed.max) {
            speedStats.innerText = "MAX LEVEL REACHED";
            btnSpeed.disabled = true;
            btnSpeed.innerText = "Maxed";
            document.getElementById('shopCardSpeed').classList.add('maxed');
        } else {
            const cost = speed.baseCost * speed.level;
            const currSpeed = (this.activePresident === 'bongbong' ? 4.0 : this.activePresident === 'digong' ? 2.2 : 3.0) + (speed.level - 1) * 2;
            const nextSpeed = currSpeed + 2;
            speedStats.innerText = `Current: ${currSpeed} bills/sec ➔ Next: ${nextSpeed} bills/sec`;
            btnSpeed.innerText = `Upgrade (₱${cost})`;
            btnSpeed.disabled = this.budget < cost;
        }

        // Upgrade 3: Bombs
        const bomb = this.upgrades.bomb;
        const btnBomb = document.getElementById('btnBuyBomb');
        const bombStats = document.getElementById('bombStats');
        if (bomb.level >= bomb.max) {
            bombStats.innerText = "MAX LEVEL REACHED";
            btnBomb.disabled = true;
            btnBomb.innerText = "Maxed";
            document.getElementById('shopCardBombs').classList.add('maxed');
        } else {
            const cost = bomb.baseCost * bomb.level;
            const currCap = (this.activePresident === 'digong' ? 3 : 2) + (bomb.level - 1);
            const nextCap = currCap + 1;
            bombStats.innerText = `Current: Max ${currCap} Suitcases ➔ Next: Max ${nextCap} Suitcases`;
            btnBomb.innerText = `Upgrade (₱${cost})`;
            btnBomb.disabled = this.budget < cost;
        }

        // Upgrade 4: Repair/Fortify
        const repairCost = this.upgrades.repair.cost;
        const btnRepair = document.getElementById('btnBuyRepair');
        const gateStats = document.getElementById('gateStats');
        const healthPct = Math.round((this.approvalRating / this.maxApprovalRating) * 100);
        gateStats.innerText = `Gate Durability: ${this.approvalRating}/${this.maxApprovalRating} (${healthPct}%)`;
        btnRepair.innerText = `Fortify (₱${repairCost})`;
        btnRepair.disabled = this.budget < repairCost;
    }

    triggerGameOver() {
        this.state = 'GAMEOVER';
        window.sounds.playGameOver();
        
        document.getElementById('hudOverlay').style.display = 'none';
        document.getElementById('gameoverScreen').classList.add('active');
        
        document.getElementById('statWave').innerText = `Wave ${this.wave}`;
        document.getElementById('statScore').innerText = this.score.toLocaleString();
        document.getElementById('statPacified').innerText = this.peoplePacified.toLocaleString();
        document.getElementById('statSpent').innerText = `₱${this.totalSpent.toLocaleString()}`;
    }

    // Money Bills Weapon Shoot Mechanics
    shootMoney() {
        const now = Date.now();
        const interval = 1000 / this.fireRate;
        if (now - this.lastShotTime >= interval) {
            this.lastShotTime = now;
            
            // Deduct minor budget to shoot (adds awesome economic gameplay!), 
            // but make level 1 shoot free so you can't get permanently stuck without money.
            let shotCost = 0;
            let val = 20;
            let dmg = 10;
            let color = '#ffa502'; // orange (₱20)
            let pierce = false;

            if (this.upgrades.denom.level === 1) {
                shotCost = 0; // free!
                val = 20;
                dmg = 10;
                color = '#e58e26'; 
            } else if (this.upgrades.denom.level === 2) {
                shotCost = 5;
                val = 100;
                dmg = 25;
                color = '#8e44ad'; // purple (₱100)
            } else if (this.upgrades.denom.level === 3) {
                shotCost = 15;
                val = 500;
                dmg = 60;
                color = '#f1c40f'; // yellow (₱500)
            } else if (this.upgrades.denom.level === 4) {
                shotCost = 30;
                val = 1000;
                dmg = 150;
                color = '#2980b9'; // blue (₱1000)
                pierce = true; // 1000 peso bills pierce targets!
            }

            // Fallback to free if budget is too low
            if (this.budget < shotCost) {
                shotCost = 0;
                val = 20;
                dmg = 10;
                color = '#e58e26';
                pierce = false;
            }

            this.budget -= shotCost;
            this.totalSpent += shotCost;
            this.updateHUD();

            // Spawn projectile
            this.projectiles.push({
                x: this.playerX + 40,
                y: this.playerY,
                vx: 12,
                vy: (Math.random() - 0.5) * 1.5, // slight spread
                width: 32,
                height: 18,
                color: color,
                denom: val,
                damage: dmg,
                piercing: pierce,
                angle: 0,
                spinSpeed: 0.15,
                hitsLeft: pierce ? 2 : 1
            });

            // Particles flash at muzzle
            this.createMuzzleFlash(this.playerX + 45, this.playerY);
            window.sounds.playShoot();
        }
    }

    createMuzzleFlash(x, y) {
        for (let i = 0; i < 5; i++) {
            this.particles.push({
                x: x,
                y: y,
                vx: 2 + Math.random() * 4,
                vy: (Math.random() - 0.5) * 3,
                radius: 2 + Math.random() * 3,
                color: '#2ecc71',
                alpha: 1,
                decay: 0.05 + Math.random() * 0.05,
                type: 'dot'
            });
        }
    }

    // Suitcase Confidential Bomb Throw Mechanics
    throwSuitcase() {
        if (this.bombs <= 0) return;
        const now = Date.now();
        
        if (now - this.lastBombTime >= 1000) { // 1 second buffer between bomb triggers
            this.lastBombTime = now;
            this.bombs--;
            this.updateHUD();

            // Target spot is where the mouse cursor is (or 400px forward)
            const targetX = this.useMouseControl ? Math.max(250, this.mouseX) : this.playerX + 400;
            const targetY = this.useMouseControl ? this.mouseY : this.playerY;

            // Throw suitcase in an arc
            this.suitcases.push({
                x: this.playerX + 20,
                y: this.playerY - 20,
                startX: this.playerX + 20,
                startY: this.playerY - 20,
                targetX: targetX,
                targetY: targetY,
                t: 0, // travel progress 0 to 1
                speed: 0.025, // speed of flight
                heightArc: 150, // pixel apex height of throw
                width: 36,
                height: 26,
                angle: 0,
                spinSpeed: 0.2
            });

            this.addNotification("CONFIDENTIAL FUNDS LAUNCHED!", "success");
        }
    }

    explodeSuitcase(x, y) {
        window.sounds.playExplosion();
        
        // Trigger Screen Shake
        this.shakeTime = 30; // frames
        this.shakeIntensity = 12; // pixels

        // Explosion properties
        const radius = this.activePresident === 'digong' ? 240 : 160;
        const dmg = 450;

        // Visual Explosion shockwave particle
        this.particles.push({
            x: x,
            y: y,
            radius: 10,
            maxRadius: radius,
            color: 'rgba(255, 215, 0, 0.45)',
            border: '#ffd700',
            alpha: 1.0,
            decay: 0.04,
            type: 'shockwave'
        });

        // Shower of gold coins and bills particles
        const numParticles = 35;
        for (let i = 0; i < numParticles; i++) {
            const angle = Math.random() * Math.PI * 2;
            const force = 3 + Math.random() * 9;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * force,
                vy: Math.sin(angle) * force - (2 + Math.random() * 4), // upward gravity pop
                radius: 4 + Math.random() * 6,
                color: Math.random() > 0.4 ? '#ffd700' : '#2ecc71',
                alpha: 1.0,
                decay: 0.015 + Math.random() * 0.015,
                gravity: 0.25,
                type: Math.random() > 0.6 ? 'peso-bill' : 'coin-sparks'
            });
        }

        // Damage calculation for all protesters in radius
        this.protesters.forEach(pro => {
            const dx = pro.x - x;
            const dy = pro.y - y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist <= radius) {
                // Apply knockback
                const pushForce = Math.max(2, (radius - dist) / 10);
                
                if (this.activePresident === 'marcos') {
                    // Marcos Sr special: Martial blast repels people super far!
                    pro.x = Math.min(this.canvas.width - 20, pro.x + pushForce * 8);
                } else {
                    pro.x = Math.min(this.canvas.width - 20, pro.x + pushForce * 3);
                }

                // Bongbong special vlog coin spawns
                if (this.activePresident === 'bongbong') {
                    this.spawnGoldCoin(pro.x, pro.y, true);
                }

                pro.hp -= dmg;
                
                // Show floating text indicator
                this.particles.push({
                    x: pro.x,
                    y: pro.y - 20,
                    text: `-₱₱₱ CONFIDENTIAL!`,
                    color: '#ffd700',
                    alpha: 1.0,
                    vy: -1.2,
                    type: 'floating-text'
                });
            }
        });
    }

    spawnGoldCoin(x, y, extraBonus = false) {
        const count = extraBonus ? 3 : 1;
        for (let i = 0; i < count; i++) {
            this.coins.push({
                x: x + (Math.random() - 0.5) * 40,
                y: y + (Math.random() - 0.5) * 40,
                val: extraBonus ? 25 : 10,
                radius: 7,
                pulse: 0,
                attractSpeed: 0.08
            });
        }
    }

    spawnProtester() {
        // Different protester archetypes based on wave
        const roll = Math.random() * 100;
        let type = 'normal';
        let hp = 18 + this.wave * 3;
        let speed = 0.8 + Math.random() * 0.5 + (this.wave * 0.05);
        let size = 26;
        let color = '#e74c3c'; // red
        let label = 'Normal';
        
        // Spawn percentages based on waves
        if (this.wave >= 2 && roll < 22) {
            type = 'runner';
            hp = 10 + this.wave * 1.5;
            speed = 2.0 + Math.random() * 0.8 + (this.wave * 0.06);
            color = '#ff6b6b';
            label = 'Runner';
        } else if (this.wave >= 3 && roll > 80) {
            type = 'shouter';
            hp = 45 + this.wave * 5;
            speed = 0.6 + Math.random() * 0.3;
            color = '#f39c12'; // orange
            label = 'Shouter';
        } else if (this.wave >= 4 && roll > 70 && roll <= 80) {
            type = 'oligarch';
            hp = 120 + this.wave * 15;
            speed = 0.4 + Math.random() * 0.2;
            size = 34; // bigger
            color = '#9b59b6'; // purple
            label = 'Wealthy';
        }

        // Random funny Tagalog slogan for card board
        const slogan = this.slogans[Math.floor(Math.random() * this.slogans.length)];

        this.protesters.push({
            x: this.canvas.width + 50,
            y: 80 + Math.random() * (this.canvas.height - 200),
            type: type,
            hp: hp,
            maxHp: hp,
            speed: speed,
            size: size,
            color: color,
            label: label,
            slogan: slogan,
            shoutTimer: Math.random() * 2500 + 1000, // megaphone shout interval
            isPacified: false,
            pacifiedTimer: 0,
            walkCycle: Math.random() * Math.PI * 2,
            flashDuration: 0 // hits flashing white
        });
    }

    spawnBoss() {
        this.addNotification("WARNING: MOVEMENT LEADER DETECTED!", "warning");
        this.protesters.push({
            x: this.canvas.width + 100,
            y: this.canvas.height / 2 - 50,
            type: 'boss',
            hp: 200 + this.wave * 150,
            maxHp: 200 + this.wave * 150,
            speed: 0.35,
            size: 55,
            color: '#c0392b',
            label: 'LEADER',
            slogan: "AYUDA FOR EVERYONE!!!",
            isPacified: false,
            pacifiedTimer: 0,
            walkCycle: 0,
            flashDuration: 0
        });
    }

    updateEntities(dt) {
        // 1. Move Player
        let moveY = 0;
        if (this.keys['w'] || this.keys['arrowup']) moveY = -this.playerSpeed;
        if (this.keys['s'] || this.keys['arrowdown']) moveY = this.playerSpeed;

        if (moveY !== 0) {
            this.playerY += moveY;
            this.useMouseControl = false; // Keyboard overrides mouse control
        } else if (this.useMouseControl) {
            // Easing towards mouse coordinate Y
            const dy = this.mouseY - this.playerY;
            this.playerY += dy * 0.15;
        }

        // Keep player inside boundary
        const minY = 80;
        const maxY = this.canvas.height - 110;
        this.playerY = Math.max(minY, Math.min(maxY, this.playerY));

        // Auto Fire when holding left click
        if (this.isFiring) {
            this.shootMoney();
        }

        // 2. Protesters Spawn Controller
        if (this.waveInProgress) {
            this.spawnTimer += dt;
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnTimer = 0;
                
                if (this.protestersLeftToSpawn > 0) {
                    this.spawnProtester();
                    this.protestersLeftToSpawn--;
                    
                    // Wave Boss Spawn every 5 waves at the final count
                    if (this.wave % 5 === 0 && this.protestersLeftToSpawn === 0) {
                        this.spawnBoss();
                    }
                }
            }

            // Check if wave is fully cleared
            if (this.protestersLeftToSpawn === 0 && this.protesters.length === 0) {
                this.waveInProgress = false;
                this.endWave();
            }
        }

        // 3. Projectiles (Money Bills) Update
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.angle += p.spinSpeed;

            // Out of bounds cleanup
            if (p.x > this.canvas.width + 50) {
                this.projectiles.splice(i, 1);
                continue;
            }

            // Hit detection against protesters
            for (let j = this.protesters.length - 1; j >= 0; j--) {
                const pro = this.protesters[j];
                if (pro.isPacified) continue;

                const dx = p.x - pro.x;
                const dy = p.y - pro.y;
                const dist = Math.sqrt(dx*dx + dy*dy);

                if (dist < pro.size + 15) {
                    // Deal pacification damage
                    pro.hp -= p.damage;
                    pro.flashDuration = 5; // Flash white visual feedback

                    // Marcos Sr special: drops quick coins on projectile hits!
                    if (this.activePresident === 'marcos') {
                        this.spawnGoldCoin(pro.x, pro.y);
                    }

                    // Create sparkle dots on hit
                    for (let s = 0; s < 4; s++) {
                        this.particles.push({
                            x: p.x,
                            y: p.y,
                            vx: (Math.random() - 0.5) * 4 - 2,
                            vy: (Math.random() - 0.5) * 4 - 2,
                            radius: 2 + Math.random() * 2,
                            color: '#2ecc71',
                            alpha: 1.0,
                            decay: 0.08,
                            type: 'dot'
                        });
                    }

                    // Splice projectile or pierce
                    p.hitsLeft--;
                    if (p.hitsLeft <= 0) {
                        this.projectiles.splice(i, 1);
                        break;
                    }
                }
            }
        }

        // 4. Suitcases Update (Bomb projectile arc physics)
        for (let i = this.suitcases.length - 1; i >= 0; i--) {
            const s = this.suitcases[i];
            s.t += s.speed;
            s.angle += s.spinSpeed;

            // Linear interpolation of coordinate X/Y
            const currX = s.startX + (s.targetX - s.startX) * s.t;
            let currY = s.startY + (s.targetY - s.startY) * s.t;
            
            // Add parabolic gravity height curve
            const heightFactor = 4 * s.heightArc * s.t * (1 - s.t);
            currY -= heightFactor;

            s.x = currX;
            s.y = currY;

            // Check arrival / detonation
            if (s.t >= 1.0) {
                this.explodeSuitcase(s.x, s.y);
                this.suitcases.splice(i, 1);
            }
        }

        // 5. Megaphone sound shouts update
        for (let i = this.shouts.length - 1; i >= 0; i--) {
            const sh = this.shouts[i];
            sh.x += sh.vx;
            sh.radius += 0.8; // expands slightly

            // Hits palace gates
            if (sh.x <= 80) {
                this.damageGate(sh.damage);
                this.shouts.splice(i, 1);
                continue;
            }

            // Cleanup
            if (sh.x < -50) {
                this.shouts.splice(i, 1);
            }
        }

        // 6. Protesters Update
        for (let i = this.protesters.length - 1; i >= 0; i--) {
            const pro = this.protesters[i];
            pro.walkCycle += 0.12;

            if (pro.flashDuration > 0) pro.flashDuration--;

            // A. PACIFIED CITIZEN BEHAVIOR
            if (pro.isPacified) {
                pro.pacifiedTimer += dt;
                
                // Floating up to heaven / supporter exit animation!
                pro.y -= 1.8;
                pro.x -= 0.5;
                
                if (pro.y < -50 || pro.pacifiedTimer >= 2000) {
                    this.protesters.splice(i, 1);
                }
                continue;
            }

            // B. CHECK PACIFICATION THRESHOLD (Health < 0)
            if (pro.hp <= 0) {
                pro.isPacified = true;
                pro.pacifiedTimer = 0;
                this.peoplePacified++;
                
                let points = 100;
                let cashDrop = 50;

                if (pro.type === 'runner') {
                    points = 150;
                    cashDrop = 30;
                } else if (pro.type === 'shouter') {
                    points = 250;
                    cashDrop = 120;
                } else if (pro.type === 'oligarch') {
                    points = 600;
                    cashDrop = 400;
                } else if (pro.type === 'boss') {
                    points = 2000;
                    cashDrop = 1000;
                    this.addNotification("MOVEMENT LEADER PACIFIED! REWARDS APPLIED!", "success");
                }

                // Marcos Sr gains 25% extra tax budget
                if (this.activePresident === 'marcos') {
                    cashDrop = Math.round(cashDrop * 1.25);
                }

                this.score += points;
                this.budget += cashDrop;
                window.sounds.playPacify();
                this.updateHUD();

                // Drop some floating physical coins for satisfying visual pop
                this.spawnGoldCoin(pro.x, pro.y, pro.type === 'oligarch' || pro.type === 'boss');

                // Heart particles floating up
                for (let h = 0; h < 3; h++) {
                    this.particles.push({
                        x: pro.x,
                        y: pro.y - 10,
                        vx: (Math.random() - 0.5) * 2,
                        vy: -1.5 - Math.random() * 2,
                        alpha: 1.0,
                        decay: 0.03,
                        type: 'heart'
                    });
                }
                continue;
            }

            // C. MOVE TOWARDS PALACE BARRICADE (Gate is at x = 90)
            pro.x -= pro.speed;

            // Attack Palace Gate
            if (pro.x <= 100) {
                let damage = 4;
                if (pro.type === 'runner') damage = 2;
                if (pro.type === 'shouter') damage = 6;
                if (pro.type === 'oligarch') damage = 18;
                if (pro.type === 'boss') damage = 45;

                this.damageGate(damage);
                
                // Explode protester on impact to avoid continuous ticking damage,
                // or bounce them back a little bit
                pro.x += 40;
                window.sounds.playGateHit();
                
                // Spark particles on gate impact
                for (let g = 0; g < 6; g++) {
                    this.particles.push({
                        x: 95,
                        y: pro.y,
                        vx: 2 + Math.random() * 4,
                        vy: (Math.random() - 0.5) * 5,
                        radius: 3 + Math.random() * 3,
                        color: '#ff3f34',
                        alpha: 1.0,
                        decay: 0.06,
                        type: 'dot'
                    });
                }
            }

            // D. SHOUTING BULLETS (Shouters shoot concentric megaphone wave rings)
            if (pro.type === 'shouter') {
                pro.shoutTimer -= dt;
                if (pro.shoutTimer <= 0) {
                    pro.shoutTimer = 2200 + Math.random() * 1500;
                    this.shouts.push({
                        x: pro.x - 20,
                        y: pro.y,
                        vx: -3.5,
                        radius: 12,
                        damage: 3
                    });
                }
            }
        }

        // 7. Budget Coins Update (Float to the player)
        for (let i = this.coins.length - 1; i >= 0; i--) {
            const coin = this.coins[i];
            coin.pulse += 0.15;
            
            // Attract vector to President Y and X
            const dx = (this.playerX + 20) - coin.x;
            const dy = this.playerY - coin.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < 35) {
                // Collected!
                this.budget += coin.val;
                this.score += Math.round(coin.val * 0.5);
                window.sounds.playPacify();
                this.updateHUD();
                
                // Floating pocket cash splash
                this.particles.push({
                    x: coin.x,
                    y: coin.y - 10,
                    text: `+₱${coin.val}`,
                    color: '#2ecc71',
                    alpha: 1.0,
                    vy: -1.0,
                    type: 'floating-text'
                });

                this.coins.splice(i, 1);
            } else {
                // Pull coin towards the President's gravitational pocket
                coin.x += dx * coin.attractSpeed;
                coin.y += dy * coin.attractSpeed;
            }
        }

        // 8. Particles Engine Update
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            
            if (p.type === 'shockwave') {
                p.radius += (p.maxRadius - p.radius) * 0.12;
                p.alpha -= p.decay;
                if (p.alpha <= 0 || p.radius >= p.maxRadius - 2) {
                    this.particles.splice(i, 1);
                }
            } else if (p.type === 'floating-text') {
                p.y += p.vy;
                p.alpha -= 0.02;
                if (p.alpha <= 0) {
                    this.particles.splice(i, 1);
                }
            } else {
                // Gravity dots, hearts, bill physics
                if (p.gravity) p.vy += p.gravity;
                p.x += p.vx;
                p.y += p.vy;
                p.alpha -= p.decay;
                if (p.alpha <= 0) {
                    this.particles.splice(i, 1);
                }
            }
        }

        // 9. Cooldown Bomb refill over time
        const bombCoold = Date.now() - this.lastBombTime;
        if (this.bombs < this.maxBombs && bombCoold >= this.bombCooldown) {
            this.bombs++;
            this.lastBombTime = Date.now();
            window.sounds.playPowerup();
            this.addNotification("SPECIAL BOMB RELOADED!", "success");
            this.updateHUD();
        }

        // 10. Marcos Sr Gates Passive Healing
        if (this.activePresident === 'marcos' && this.approvalRating < this.maxApprovalRating) {
            if (!this.lastRegenTime) this.lastRegenTime = Date.now();
            if (Date.now() - this.lastRegenTime >= 5000) { // every 5 seconds
                this.lastRegenTime = Date.now();
                this.approvalRating = Math.min(this.maxApprovalRating, this.approvalRating + Math.round(this.maxApprovalRating * 0.015));
                this.updateHUD();
                
                // tiny sparkle particle around gate
                this.particles.push({
                    x: 90,
                    y: 100 + Math.random() * (this.canvas.height - 200),
                    vx: 1,
                    vy: -1,
                    radius: 4,
                    color: '#ffd700',
                    alpha: 1.0,
                    decay: 0.03,
                    type: 'dot'
                });
            }
        }
    }

    damageGate(amt) {
        this.approvalRating = Math.max(0, this.approvalRating - amt);
        this.updateHUD();
        
        // Red flashing alert or check game over
        if (this.approvalRating <= 0) {
            this.triggerGameOver();
        }
    }

    endWave() {
        this.addNotification(`WAVE ${this.wave} CLEARED! OPENING BUDGET UPGRADES...`, "success");
        this.wave++;
        this.state = 'SHOP';
        
        // Transition HUDs to Shop
        document.getElementById('hudOverlay').style.display = 'none';
        
        setTimeout(() => {
            document.getElementById('shopScreen').classList.add('active');
            this.updateShopUI();
        }, 1200);
    }

    updateHUD() {
        // 1. Health Bar width and classes
        const hpPct = Math.max(0, (this.approvalRating / this.maxApprovalRating) * 100);
        const healthBar = document.getElementById('healthBar');
        healthBar.style.width = `${hpPct}%`;
        
        healthBar.classList.remove('warning', 'danger');
        if (hpPct < 30) {
            healthBar.classList.add('danger');
        } else if (hpPct < 65) {
            healthBar.classList.add('warning');
        }

        // 2. Budget Indicator
        document.getElementById('hudBudget').innerText = `₱${this.budget.toLocaleString()}`;

        // 3. Wave Counter
        document.getElementById('hudWave').innerText = this.wave.toString();

        // 4. Score padding
        const paddedScore = String(this.score).padStart(6, '0');
        document.getElementById('hudScore').innerText = paddedScore;

        // 5. Suitcase Bombs slots
        const slotsContainer = document.getElementById('suitcaseSlots');
        slotsContainer.innerHTML = '';
        
        const now = Date.now();
        const timePassed = now - this.lastBombTime;
        const cooldownPct = Math.min(100, (timePassed / this.bombCooldown) * 100);

        for (let i = 0; i < this.maxBombs; i++) {
            const slot = document.createElement('div');
            slot.className = 'suitcase-slot';
            slot.innerText = '💼';

            if (i < this.bombs) {
                slot.className += ' loaded';
            } else if (i === this.bombs) {
                // Show cool dynamic cooldown fill on the slot being loaded next!
                const overlay = document.createElement('div');
                overlay.className = 'cooldown-overlay';
                overlay.style.height = `${100 - cooldownPct}%`;
                slot.appendChild(overlay);
            } else {
                const overlay = document.createElement('div');
                overlay.className = 'cooldown-overlay';
                overlay.style.height = `100%`;
                slot.appendChild(overlay);
            }
            
            // Add click-to-bomb listener inside canvas HUD overlay
            slot.addEventListener('click', (e) => {
                e.stopPropagation();
                this.throwSuitcase();
            });

            slotsContainer.appendChild(slot);
        }
    }

    // Dynamic Render Elements
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Screen Shake offset calculation
        this.ctx.save();
        if (this.shakeTime > 0) {
            const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
            const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
            this.ctx.translate(shakeX, shakeY);
            this.shakeTime--;
        }

        this.drawBackground();
        
        // Sort entities and draw
        this.drawGate();
        
        // Draw coins
        this.coins.forEach(c => this.drawCoin(c));

        // Draw Megaphone shouts
        this.shouts.forEach(sh => this.drawMegaphoneShout(sh));

        // Draw Protesters
        this.protesters.forEach(pro => this.drawProtester(pro));

        // Draw Player (President)
        this.drawPlayer();

        // Draw money bills
        this.projectiles.forEach(p => this.drawProjectile(p));

        // Draw Thrown suitcases
        this.suitcases.forEach(s => this.drawSuitcase(s));

        // Draw visual particles overlay
        this.drawParticles();

        this.ctx.restore();
    }

    drawBackground() {
        // Sky Gradient (Deep Twilight Neon Navy)
        const skyGrad = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        skyGrad.addColorStop(0, '#02040a');
        skyGrad.addColorStop(0.5, '#070b1a');
        skyGrad.addColorStop(0.85, '#13122c');
        skyGrad.addColorStop(1, '#1b1b3a');
        this.ctx.fillStyle = skyGrad;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Distant Manila city buildings skyline silhouettes
        this.ctx.fillStyle = '#060814';
        const numBldgs = 12;
        const bWidth = this.canvas.width / numBldgs;
        for (let i = 0; i < numBldgs; i++) {
            const h = 100 + Math.sin(i * 1.5) * 40 + (i % 3 === 0 ? 60 : 0);
            this.ctx.fillRect(i * bWidth, this.canvas.height - h - 60, bWidth + 2, h);
            
            // Draw cute neon windows on silhouettes
            this.ctx.fillStyle = 'rgba(255, 235, 59, 0.05)';
            for (let w = 15; w < bWidth - 10; w += 16) {
                for (let y = this.canvas.height - h - 45; y < this.canvas.height - 80; y += 22) {
                    if (Math.random() > 0.7) {
                        this.ctx.fillRect(i * bWidth + w, y, 6, 8);
                    }
                }
            }
            this.ctx.fillStyle = '#060814';
        }

        // Draw Pasig River reflections in foreground
        const riverGrad = this.ctx.createLinearGradient(0, this.canvas.height - 75, 0, this.canvas.height);
        riverGrad.addColorStop(0, '#101530');
        riverGrad.addColorStop(1, '#080a18');
        this.ctx.fillStyle = riverGrad;
        this.ctx.fillRect(0, this.canvas.height - 75, this.canvas.width, 75);

        // Pasig River water specular lines
        this.ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
        this.ctx.lineWidth = 2;
        for (let r = 0; r < 5; r++) {
            this.ctx.beginPath();
            const y = this.canvas.height - 60 + r * 11;
            const offset = (Date.now() * 0.03 + r * 150) % this.canvas.width;
            this.ctx.moveTo(-this.canvas.width + offset, y);
            this.ctx.lineTo(offset, y);
            this.ctx.stroke();
        }

        // DRAW MALACAÑANG PALACE IN THE CENTER BACKGROUND
        this.drawMalacanangPalace();
    }

    drawMalacanangPalace() {
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height - 230; // base height position
        
        // Draw the neoclassical white facade
        this.ctx.fillStyle = '#f5f6fa';
        this.ctx.strokeStyle = '#dcdde1';
        this.ctx.lineWidth = 1;
        
        // Main Arch structure
        this.ctx.fillRect(cx - 160, cy, 320, 110);
        this.ctx.strokeRect(cx - 160, cy, 320, 110);
        
        // Columns / Pillars
        this.ctx.fillStyle = '#ffffff';
        for (let col = -140; col <= 140; col += 40) {
            this.ctx.fillRect(cx + col - 5, cy + 15, 10, 95);
            this.ctx.strokeRect(cx + col - 5, cy + 15, 10, 95);
            
            // Pillar capitals
            this.ctx.fillStyle = '#e3e3e3';
            this.ctx.fillRect(cx + col - 8, cy + 10, 16, 6);
            this.ctx.fillRect(cx + col - 8, cy + 107, 16, 4);
            this.ctx.fillStyle = '#ffffff';
        }

        // Triangular Pediment roof top
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 170, cy);
        this.ctx.lineTo(cx, cy - 35);
        this.ctx.lineTo(cx + 170, cy);
        this.ctx.closePath();
        this.ctx.fillStyle = '#e8ecef';
        this.ctx.fill();
        this.ctx.stroke();

        // Pediment internal circular seal / emblem decoration
        this.ctx.beginPath();
        this.ctx.arc(cx, cy - 12, 10, 0, Math.PI * 2);
        this.ctx.fillStyle = '#ffd700';
        this.ctx.fill();

        // Glowing Windows inside Palace
        this.ctx.fillStyle = 'rgba(254, 211, 48, 0.45)';
        this.ctx.shadowColor = '#ffd700';
        this.ctx.shadowBlur = 10;
        
        const winY = cy + 25;
        for (let wx = -120; wx <= 120; wx += 40) {
            if (wx !== 0) { // bypass columns
                this.ctx.fillRect(cx + wx - 8, winY, 16, 25);
            }
        }
        this.ctx.shadowBlur = 0; // reset shadow

        // Balcony rampart
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(cx - 165, cy + 50, 330, 8);
        this.ctx.strokeRect(cx - 165, cy + 50, 330, 8);

        // Draw Flagpole & Waving Philippine Flag on top!
        const poleX = cx;
        const poleY = cy - 35;
        this.ctx.strokeStyle = '#95afc0';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(poleX, poleY);
        this.ctx.lineTo(poleX, poleY - 45);
        this.ctx.stroke();

        // Waving Flag
        const flagY = poleY - 45;
        const wave = Math.sin(Date.now() * 0.01) * 3;
        
        // Flag blue/red/white colors
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(poleX, flagY);
        this.ctx.quadraticCurveTo(poleX + 10, flagY + wave, poleX + 22, flagY + wave / 2);
        this.ctx.lineTo(poleX + 22, flagY + 12 + wave / 2);
        this.ctx.quadraticCurveTo(poleX + 10, flagY + 12 + wave, poleX, flagY + 12);
        this.ctx.closePath();
        this.ctx.fillStyle = '#0652dd'; // Blue
        this.ctx.fill();

        // Red stripe on bottom half
        this.ctx.beginPath();
        this.ctx.moveTo(poleX, flagY + 6);
        this.ctx.quadraticCurveTo(poleX + 10, flagY + 6 + wave, poleX + 22, flagY + 6 + wave / 2);
        this.ctx.lineTo(poleX + 22, flagY + 12 + wave / 2);
        this.ctx.quadraticCurveTo(poleX + 10, flagY + 12 + wave, poleX, flagY + 12);
        this.ctx.closePath();
        this.ctx.fillStyle = '#ea2027'; // Red
        this.ctx.fill();

        // White triangle hoist on left side
        this.ctx.beginPath();
        this.ctx.moveTo(poleX, flagY);
        this.ctx.lineTo(poleX + 8, flagY + 6 + wave * 0.7);
        this.ctx.lineTo(poleX, flagY + 12);
        this.ctx.closePath();
        this.ctx.fillStyle = '#ffffff'; // White
        this.ctx.fill();
        
        // tiny golden sun star on white hoist
        this.ctx.beginPath();
        this.ctx.arc(poleX + 3, flagY + 6 + wave * 0.7, 1.5, 0, Math.PI*2);
        this.ctx.fillStyle = '#ffd700';
        this.ctx.fill();
    }

    drawGate() {
        const gateX = 100;
        
        // Draw the main heavy iron palace security gates
        const numPales = 18;
        const step = this.canvas.height / numPales;

        this.ctx.strokeStyle = '#2c3e50';
        this.ctx.lineWidth = 6;
        
        // Vertical Iron Bars
        this.ctx.beginPath();
        this.ctx.moveTo(gateX, 60);
        this.ctx.lineTo(gateX, this.canvas.height - 60);
        this.ctx.stroke();

        this.ctx.strokeStyle = '#34495e';
        this.ctx.lineWidth = 3;
        for (let i = 2; i < numPales - 1; i++) {
            const y = i * step;
            this.ctx.beginPath();
            this.ctx.moveTo(gateX - 8, y);
            this.ctx.lineTo(gateX + 8, y);
            this.ctx.stroke();
            
            // Gold tips on gates
            this.ctx.fillStyle = '#ffd700';
            this.ctx.beginPath();
            this.ctx.moveTo(gateX - 5, y);
            this.ctx.lineTo(gateX, y - 8);
            this.ctx.lineTo(gateX + 5, y);
            this.ctx.fill();
        }

        // Draw horizontal support rails
        this.ctx.strokeStyle = '#1a252f';
        this.ctx.lineWidth = 5;
        this.ctx.beginPath();
        this.ctx.moveTo(gateX - 5, 80);
        this.ctx.lineTo(gateX - 5, this.canvas.height - 120);
        this.ctx.stroke();
    }

    drawPlayer() {
        this.ctx.save();
        this.ctx.translate(this.playerX, this.playerY);

        // Add soft breathing bounce
        const breath = Math.sin(Date.now() * 0.0075) * 3;
        
        // 1. Draw glowing aura back shadow
        this.ctx.shadowColor = this.activePresident === 'bongbong' ? '#ff4757' : this.activePresident === 'digong' ? '#2ed573' : '#ffd700';
        this.ctx.shadowBlur = 15;
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        this.ctx.beginPath();
        this.ctx.arc(0, breath, this.playerSize * 0.7, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0; // reset

        // 2. Draw feet/legs
        this.ctx.fillStyle = '#2f3542';
        this.ctx.fillRect(-12, this.playerSize - 10 + breath, 8, 12);
        this.ctx.fillRect(4, this.playerSize - 10 + breath, 8, 12);

        // 3. Draw Body (Sash and suit depending on selected President)
        if (this.activePresident === 'bongbong') {
            // Bongbong wearing vibrant red jacket/sash
            this.ctx.fillStyle = '#ff2a5f'; // vibrant red jacket
            this.ctx.fillRect(-18, breath - 5, 36, 40);
            
            // white undershirt
            this.ctx.fillStyle = '#ffffff';
            this.ctx.beginPath();
            this.ctx.moveTo(-6, breath - 5);
            this.ctx.lineTo(0, breath + 12);
            this.ctx.lineTo(6, breath - 5);
            this.ctx.fill();

            // vlog phone camera in hand
            this.ctx.fillStyle = '#000000';
            this.ctx.fillRect(15, breath + 5, 12, 8);
            this.ctx.fillStyle = '#00e5ff'; // glowing lens
            this.ctx.fillRect(23, breath + 7, 3, 4);

        } else if (this.activePresident === 'digong') {
            // Digong in collared light green barong / tactical shirt
            this.ctx.fillStyle = '#26de81';
            this.ctx.fillRect(-18, breath - 5, 36, 40);
            
            // brown belt / utility pouches
            this.ctx.fillStyle = '#a55eea';
            this.ctx.fillStyle = '#57606f';
            this.ctx.fillRect(-19, breath + 28, 38, 6);

            // Punching fist trail
            this.ctx.fillStyle = '#ffd2da';
            this.ctx.beginPath();
            this.ctx.arc(18, breath + 10, 8, 0, Math.PI * 2);
            this.ctx.fill();

        } else if (this.activePresident === 'marcos') {
            // Marcos Sr in highly royal gold/navy presidential uniform with a sash
            this.ctx.fillStyle = '#1e3799'; // Royal blue suit
            this.ctx.fillRect(-18, breath - 5, 36, 40);
            
            // Diagonal Red/Yellow Sash
            this.ctx.fillStyle = '#e1b12c'; // Gold
            this.ctx.beginPath();
            this.ctx.moveTo(-18, breath);
            this.ctx.lineTo(12, breath + 35);
            this.ctx.lineTo(18, breath + 35);
            this.ctx.lineTo(-12, breath);
            this.ctx.closePath();
            this.ctx.fill();

            this.ctx.fillStyle = '#ea2027'; // Red core sash
            this.ctx.beginPath();
            this.ctx.moveTo(-16, breath);
            this.ctx.lineTo(14, breath + 35);
            this.ctx.lineTo(16, breath + 35);
            this.ctx.lineTo(-14, breath);
            this.ctx.closePath();
            this.ctx.fill();

            // Gold epaulets
            this.ctx.fillStyle = '#ffd700';
            this.ctx.fillRect(-22, breath - 8, 8, 5);
            this.ctx.fillRect(14, breath - 8, 8, 5);
        }

        // 4. Head and Face
        this.ctx.fillStyle = '#ffd2da'; // Skin tone
        this.ctx.beginPath();
        this.ctx.arc(0, breath - 20, 18, 0, Math.PI * 2);
        this.ctx.fill();

        // 5. Hair and Extras (Sunglasses!)
        if (this.activePresident === 'bongbong') {
            // Slicked dark side-parted hair
            this.ctx.fillStyle = '#1e272e';
            this.ctx.beginPath();
            this.ctx.arc(-2, breath - 25, 20, Math.PI, 0); // top hair arc
            this.ctx.lineTo(16, breath - 15);
            this.ctx.lineTo(-16, breath - 15);
            this.ctx.closePath();
            this.ctx.fill();

            // Sunglasses!
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.fillRect(0, breath - 23, 14, 8);
            this.ctx.fillRect(-12, breath - 23, 9, 8);
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(0, breath - 23, 14, 8);
            
            // Smile
            this.ctx.strokeStyle = '#e74c3c';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(0, breath - 14, 4, 0, Math.PI);
            this.ctx.stroke();

        } else if (this.activePresident === 'digong') {
            // Signature clean high-and-tight crop hair
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.beginPath();
            this.ctx.arc(0, breath - 26, 18, Math.PI * 1.1, Math.PI * 1.9);
            this.ctx.closePath();
            this.ctx.fill();

            // Angry eyebrows and serious expression
            this.ctx.strokeStyle = '#000000';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(3, breath - 25);
            this.ctx.lineTo(12, breath - 23);
            this.ctx.moveTo(-3, breath - 25);
            this.ctx.lineTo(-12, breath - 23);
            this.ctx.stroke();

            // Serious flat mouth
            this.ctx.fillStyle = '#000000';
            this.ctx.fillRect(-6, breath - 13, 12, 2.5);

        } else if (this.activePresident === 'marcos') {
            // Slick vintage side-burns and crown-like general cap
            this.ctx.fillStyle = '#1e272e';
            this.ctx.fillRect(-18, breath - 32, 36, 10);
            
            // Gold military insignia on hat
            this.ctx.fillStyle = '#ffd700';
            this.ctx.fillRect(-4, breath - 31, 8, 5);

            // Wise smile
            this.ctx.strokeStyle = '#000000';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(0, breath - 16, 5, 0, Math.PI);
            this.ctx.stroke();
        }

        this.ctx.restore();
    }

    drawProjectile(p) {
        this.ctx.save();
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.angle);

        // Draw Money Bill rectangle
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(-p.width/2, -p.height/2, p.width, p.height);

        // Inner security border
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(-p.width/2 + 2, -p.height/2 + 2, p.width - 4, p.height - 4);

        // Drawing a tiny circle center representing the Philippine bank seal!
        this.ctx.fillStyle = '#ffd700';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 4, 0, Math.PI*2);
        this.ctx.fill();

        // Denomination label
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '600 8px Outfit';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(p.denom, 0, 0);

        this.ctx.restore();
    }

    drawSuitcase(s) {
        this.ctx.save();
        this.ctx.translate(s.x, s.y);
        this.ctx.rotate(s.angle);

        // Drawing a beautiful gold-latched leather briefcase
        this.ctx.fillStyle = '#57606f'; // leather color
        this.ctx.fillRect(-s.width/2, -s.height/2, s.width, s.height);

        // Suitcase stitching border
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        this.ctx.lineWidth = 1.5;
        this.ctx.strokeRect(-s.width/2 + 2, -s.height/2 + 2, s.width - 4, s.height - 4);

        // Gold latches locks
        this.ctx.fillStyle = '#ffd700';
        this.ctx.fillRect(-s.width/3 - 2, -s.height/2 - 1, 5, 3);
        this.ctx.fillRect(s.width/3 - 2, -s.height/2 - 1, 5, 3);

        // Case Handle on the top
        this.ctx.strokeStyle = '#2f3542';
        this.ctx.lineWidth = 3.5;
        this.ctx.beginPath();
        this.ctx.moveTo(-10, -s.height/2);
        this.ctx.quadraticCurveTo(0, -s.height/2 - 8, 10, -s.height/2);
        this.ctx.stroke();

        this.ctx.restore();
    }

    drawMegaphoneShout(sh) {
        this.ctx.strokeStyle = 'rgba(0, 229, 255, 0.6)';
        this.ctx.lineWidth = 3;
        
        this.ctx.beginPath();
        // Draw double rings expanding
        this.ctx.arc(sh.x, sh.y, sh.radius, Math.PI * 0.5, Math.PI * 1.5);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.arc(sh.x + 10, sh.y, Math.max(5, sh.radius - 12), Math.PI * 0.5, Math.PI * 1.5);
        this.ctx.strokeStyle = 'rgba(0, 229, 255, 0.3)';
        this.ctx.stroke();
    }

    drawProtester(pro) {
        this.ctx.save();
        this.ctx.translate(pro.x, pro.y);

        // Walk sway
        const sway = pro.isPacified ? 0 : Math.sin(pro.walkCycle) * 3;
        
        // 1. Cardboard sign (drawn behind head)
        if (!pro.isPacified && pro.type !== 'boss') {
            this.ctx.fillStyle = '#cd853f'; // cardboard brown
            this.ctx.fillRect(-35, -pro.size - 28 + sway, 70, 20);
            
            // Sign border
            this.ctx.strokeStyle = '#8b4513';
            this.ctx.lineWidth = 1.5;
            this.ctx.strokeRect(-35, -pro.size - 28 + sway, 70, 20);

            // Cardboard pole
            this.ctx.fillStyle = '#8b4513';
            this.ctx.fillRect(-3, -pro.size - 8 + sway, 6, 20);

            // Slogan typography
            this.ctx.fillStyle = '#000000';
            this.ctx.font = '800 6.5px "Press Start 2P"';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(pro.slogan, 0, -pro.size - 14 + sway);
        }

        // 2. DRAW THE BOSS BANNER
        if (pro.type === 'boss' && !pro.isPacified) {
            // Massive red flag banner waving
            const waveX = Math.sin(pro.walkCycle * 0.7) * 4;
            this.ctx.fillStyle = '#c0392b';
            this.ctx.fillRect(-65, -pro.size - 55 + waveX, 130, 35);
            
            this.ctx.strokeStyle = '#ffd700';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(-65, -pro.size - 55 + waveX, 130, 35);

            this.ctx.fillStyle = '#ffd700';
            this.ctx.font = '800 8.5px "Press Start 2P"';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(pro.slogan, 0, -pro.size - 33 + waveX);

            // Banner pole
            this.ctx.fillStyle = '#7f8c8d';
            this.ctx.fillRect(-5, -pro.size - 20, 10, 45);
        }

        // 3. Protester Body / Clothing
        this.ctx.fillStyle = pro.color;
        this.ctx.beginPath();
        this.ctx.arc(0, sway + 15, pro.size * 0.8, 0, Math.PI, true);
        this.ctx.fill();

        // 4. Protester Head
        if (pro.flashDuration > 0) {
            this.ctx.fillStyle = '#ffffff'; // White hit flashes!
        } else {
            this.ctx.fillStyle = pro.isPacified ? '#ffeaa7' : '#fed330'; // Happy yellow supporters vs angry yellow protesters!
        }
        this.ctx.beginPath();
        this.ctx.arc(0, sway - 5, pro.size * 0.75, 0, Math.PI * 2);
        this.ctx.fill();

        // 5. Angry facial features vs Supporter pacified smileys!
        if (pro.isPacified) {
            // PACIFIED SUPPORTER: heart eyes and big smile 😍
            this.ctx.fillStyle = '#ff2a5f';
            this.ctx.font = '10px Outfit';
            this.ctx.fillText('❤️', -8, sway - 8);
            this.ctx.fillText('❤️', 2, sway - 8);
            
            // Smile
            this.ctx.strokeStyle = '#ea2027';
            this.ctx.lineWidth = 2.5;
            this.ctx.beginPath();
            this.ctx.arc(0, sway - 1, 5, 0, Math.PI);
            this.ctx.stroke();

            // Draw supporter halos
            this.ctx.strokeStyle = 'rgba(255, 235, 59, 0.8)';
            this.ctx.lineWidth = 1.5;
            this.ctx.beginPath();
            this.ctx.ellipse(0, sway - 22, 10, 3, 0, 0, Math.PI*2);
            this.ctx.stroke();

        } else {
            // ANGRY PROTESTER FACES: angry eyebrows, frowning mouth
            this.ctx.strokeStyle = '#000000';
            this.ctx.lineWidth = 2;
            
            // Angry brows
            this.ctx.beginPath();
            this.ctx.moveTo(-10, sway - 12);
            this.ctx.lineTo(-2, sway - 9);
            this.ctx.moveTo(10, sway - 12);
            this.ctx.lineTo(2, sway - 9);
            this.ctx.stroke();

            // Eyes
            this.ctx.fillStyle = '#000';
            this.ctx.beginPath();
            this.ctx.arc(-5, sway - 6, 2, 0, Math.PI*2);
            this.ctx.arc(5, sway - 6, 2, 0, Math.PI*2);
            this.ctx.fill();

            // Frown / Mouth
            this.ctx.beginPath();
            this.ctx.arc(0, sway + 3, 4, Math.PI, 0);
            this.ctx.stroke();
        }

        // 6. Draw Megaphone weapon in hand
        if (pro.type === 'shouter' && !pro.isPacified) {
            this.ctx.fillStyle = '#bdc3c7';
            this.ctx.fillRect(-18, sway, 12, 8);
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.fillRect(-22, sway - 2, 5, 12);
        }

        // 7. Mini Health Bar for Protesters (Visible when damaged)
        if (pro.hp < pro.maxHp && !pro.isPacified) {
            const hBarWidth = pro.size * 1.3;
            const healthPct = pro.hp / pro.maxHp;
            
            this.ctx.fillStyle = 'rgba(0,0,0,0.6)';
            this.ctx.fillRect(-hBarWidth/2, -pro.size - 8 + sway, hBarWidth, 4);
            
            this.ctx.fillStyle = '#2ecc71';
            this.ctx.fillRect(-hBarWidth/2, -pro.size - 8 + sway, hBarWidth * healthPct, 4);
        }

        this.ctx.restore();
    }

    drawCoin(coin) {
        this.ctx.save();
        this.ctx.translate(coin.x, coin.y);

        // Pulsing shiny gold rings
        this.ctx.shadowColor = '#ffd700';
        this.ctx.shadowBlur = 8;
        
        const sizePulse = coin.radius + Math.sin(coin.pulse) * 1.5;

        this.ctx.fillStyle = '#ffd700';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, sizePulse, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.strokeStyle = '#e58e26';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
        
        this.ctx.shadowBlur = 0; // reset
        this.ctx.restore();
    }

    drawParticles() {
        this.particles.forEach(p => {
            this.ctx.save();
            this.ctx.globalAlpha = p.alpha;

            if (p.type === 'shockwave') {
                // Expanding golden glowing shockwave ring
                this.ctx.strokeStyle = p.border;
                this.ctx.lineWidth = 4;
                
                this.ctx.shadowColor = '#ffd700';
                this.ctx.shadowBlur = 20;

                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.stroke();
                
                this.ctx.fillStyle = p.color;
                this.ctx.fill();

            } else if (p.type === 'floating-text') {
                // floating text indicators like +₱50 or -CONFIDENTIAL
                this.ctx.fillStyle = p.color;
                this.ctx.font = '800 13px Outfit';
                this.ctx.textAlign = 'center';
                
                this.ctx.shadowColor = '#000000';
                this.ctx.shadowBlur = 4;
                this.ctx.fillText(p.text, p.x, p.y);

            } else if (p.type === 'heart') {
                // Floating heart icons
                this.ctx.fillStyle = '#ff2a5f';
                this.ctx.font = '14px Outfit';
                this.ctx.fillText('❤️', p.x, p.y);

            } else if (p.type === 'peso-bill') {
                // tiny floating green peso bill details
                this.ctx.fillStyle = p.color;
                this.ctx.fillRect(p.x - 6, p.y - 3, 12, 6);
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 0.5;
                this.ctx.strokeRect(p.x - 6, p.y - 3, 12, 6);

            } else {
                // generic circular sparkle dot spark
                this.ctx.fillStyle = p.color;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.fill();
            }

            this.ctx.restore();
        });
    }

    loop(time) {
        const dt = time - this.lastTime;
        this.lastTime = time;

        if (this.state === 'PLAYING') {
            this.updateEntities(dt);
        }
        
        // Render continues even in menu/shop to show animated silhouettes
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }
}

// Instantiate game globally on page load
window.addEventListener('load', () => {
    window.game = new Game();
});
