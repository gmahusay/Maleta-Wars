// Web Audio API Synthesizer for Retro Arcade Sounds and Music
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.bgmInterval = null;
        this.currentBgmNotes = null;
        this.bgmSequence = 0;
        this.masterVolume = null;
    }

    init() {
        if (this.ctx) return;
        
        // Create audio context after user interaction (browser policy)
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
        
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.setValueAtTime(0.3, this.ctx.currentTime);
        this.masterVolume.connect(this.ctx.destination);
    }

    setVolume(volume) {
        if (!this.ctx) this.init();
        if (this.masterVolume) {
            this.masterVolume.gain.setValueAtTime(volume, this.ctx.currentTime);
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) {
            if (this.ctx) this.ctx.suspend();
        } else {
            if (this.ctx) {
                this.ctx.resume();
                this.init();
            }
        }
        return this.muted;
    }

    // Play a basic beep or laser sound
    playShoot() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(400, now);
        // Quick sweep upwards for a cash-shooting sound
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.12);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(now);
        osc.stop(now + 0.12);
    }

    // Play explosion sound for the Suitcase Bomb
    playExplosion() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const dur = 0.8;
        
        // Create noise buffer for crunchiness
        const bufferSize = this.ctx.sampleRate * dur;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        // Bandpass filter to make it rumble
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(10, now + dur);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(1.0, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);

        noise.start(now);
        noise.stop(now + dur);

        // Also add a sub-bass sine wave for punch
        const subOsc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(150, now);
        subOsc.frequency.linearRampToValueAtTime(40, now + 0.4);
        
        subGain.gain.setValueAtTime(0.8, now);
        subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        subOsc.connect(subGain);
        subGain.connect(this.masterVolume);
        subOsc.start(now);
        subOsc.stop(now + 0.4);
    }

    // Play coin/pacify sound when a protester is converted
    playPacify() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Classic retro two-tone chime (e.g. Mario coin)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now); // B5
        osc.frequency.setValueAtTime(1318.51, now + 0.08); // E6

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(now);
        osc.stop(now + 0.35);
    }

    // Play hit sound when gates are attacked
    playGateHit() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.linearRampToValueAtTime(40, now + 0.15);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

        // Lowpass filter to make it sound like a thud
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, now);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(now);
        osc.stop(now + 0.15);
    }

    // Play power-up collected sound
    playPowerup() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        // Arpeggio up
        osc.frequency.setValueAtTime(330, now); // E4
        osc.frequency.setValueAtTime(440, now + 0.07); // A4
        osc.frequency.setValueAtTime(554, now + 0.14); // C#5
        osc.frequency.setValueAtTime(660, now + 0.21); // E5
        osc.frequency.setValueAtTime(880, now + 0.28); // A5

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(now);
        osc.stop(now + 0.45);
    }

    // Play upgrade purchase sound
    playUpgrade() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
        osc.frequency.setValueAtTime(1046.50, now + 0.24); // C6

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(now);
        osc.stop(now + 0.5);
    }

    // Play game over sound (sad tune)
    playGameOver() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        this.stopBgm();

        const now = this.ctx.currentTime;
        const notes = [293.66, 277.18, 261.63, 220.00]; // D4 -> C#4 -> C4 -> A3
        const timing = [0, 0.2, 0.4, 0.6];

        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + timing[idx]);
            
            gain.gain.setValueAtTime(0.15, now + timing[idx]);
            gain.gain.exponentialRampToValueAtTime(0.001, now + timing[idx] + 0.35);
            
            osc.connect(gain);
            gain.connect(this.masterVolume);
            
            osc.start(now + timing[idx]);
            osc.stop(now + timing[idx] + 0.4);
        });
    }

    // Catchy chiptune procedural background music!
    startBgm() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;
        if (this.bgmInterval) return;

        // Simple catchy bassline and melody sequencer
        // A minor / C major feel
        const bassline = [
            55, 55, 65.41, 65.41, // A1, C2
            73.42, 73.42, 82.41, 82.41, // D2, E2
            55, 55, 65.41, 65.41,
            98, 98, 82.41, 82.41 // G2, E2
        ];
        
        const melody = [
            220, 0, 261.63, 293.66, // A3, -, C4, D4
            329.63, 392.00, 329.63, 0, // E4, G4, E4, -
            293.66, 0, 261.63, 0, // D4, -, C4, -
            220, 246.94, 196.00, 220 // A3, B3, G3, A3
        ];

        let index = 0;

        const playTick = () => {
            if (this.muted || !this.ctx) return;
            const now = this.ctx.currentTime;
            
            // 1. Play Bass Note
            const bassFreq = bassline[index % bassline.length];
            const bassOsc = this.ctx.createOscillator();
            const bassGain = this.ctx.createGain();
            
            bassOsc.type = 'triangle';
            bassOsc.frequency.setValueAtTime(bassFreq, now);
            
            bassGain.gain.setValueAtTime(0.15, now);
            bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            
            bassOsc.connect(bassGain);
            bassGain.connect(this.masterVolume);
            bassOsc.start(now);
            bassOsc.stop(now + 0.28);

            // 2. Play Melody Note (occasionally skip or play)
            const melFreq = melody[index % melody.length];
            if (melFreq > 0) {
                const melOsc = this.ctx.createOscillator();
                const melGain = this.ctx.createGain();
                
                melOsc.type = 'sine';
                melOsc.frequency.setValueAtTime(melFreq * 1.5, now); // Make it a bit higher pitch
                
                melGain.gain.setValueAtTime(0.08, now);
                melGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                
                melOsc.connect(melGain);
                melGain.connect(this.masterVolume);
                melOsc.start(now);
                melOsc.stop(now + 0.2);
            }

            index++;
        };

        // 130 BPM -> ~230ms per 16th note
        this.bgmInterval = setInterval(playTick, 230);
    }

    stopBgm() {
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }
}

// Export a single instance globally
window.sounds = new SoundEngine();
