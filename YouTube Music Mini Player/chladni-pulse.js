import { ChladniPlateVisualizer } from './resonance-visualizers.js';

const TAU = Math.PI * 2;
const clamp = (value) => Math.min(1, Math.max(0, value));

function createLayer(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
}

// Align successive snippets of the waveform by correlation so sustained notes
// flow left instead of jumping to a different phase on every analyzer update.
function alignWaveform(wave, previous, drive, attack) {
    const search = Math.min(30, Math.floor(wave.length / 4));
    const length = wave.length - search;
    const shift = Math.round(2 + drive * 2);
    const overlap = previous?.length === length ? length - shift : 0;
    let offset = 0;
    let sign = 1;
    let best = 0;
    for (let start = 0; overlap > 0 && start <= search; start++) {
        let correlation = 0;
        let power = 1e-5;
        for (let i = 0; i < overlap; i++) {
            const sample = wave[i + start];
            correlation += previous[i + shift] * sample;
            power += sample * sample;
        }
        const score = Math.abs(correlation) / Math.sqrt(power);
        if (score > best) {
            best = score;
            offset = start;
            sign = Math.sign(correlation);
        }
    }

    const line = new Float32Array(length);
    const mix = 0.34 + 0.2 * drive + 0.21 * attack;
    for (let i = 0; i < length; i++) {
        const sample = wave[i + offset] * sign;
        line[i] = i < overlap ? sample * mix + previous[i + shift] * (1 - mix) : sample;
    }
    return line;
}

function stroke(ctx, path, color, width, opacity) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = opacity;
    ctx.stroke(path);
}

export class ChladniPulseVisualizer extends ChladniPlateVisualizer {
    constructor() {
        super();
        this.phaseOffset = 0;
        this.burstAngle = 0;
        this.resetPulse();
    }

    resetPulse() {
        this.previousBins = null;
        this.trace = null;
        this.attack = 0;
        this.presence = 0;
        this.sinceBurst = 0;
        this.bursts = [];
        this.feedback?.clearRect(0, 0, this.width, this.height);
    }

    resize({ width, height }) {
        // Keep strokes readable in the mini window and cap feedback texture
        // size on large displays. Only the light layer resizes, never the sand.
        const scale = Math.min(456 / Math.min(width, height), 1280 / Math.max(width, height));
        const nextWidth = Math.max(1, Math.round(width * scale));
        const nextHeight = Math.max(1, Math.round(height * scale));
        if (this.width === nextWidth && this.height === nextHeight) {
            return;
        }
        this.width = nextWidth;
        this.height = nextHeight;
        this.radius = ChladniPlateVisualizer.radius(this);
        this.light = createLayer(this.width, this.height);
        this.feedback = createLayer(this.width, this.height);
    }

    render(input) {
        this.punch = input.punch ?? 1;
        super.render(input);
        if (!this.punch || !this.previousBins) {
            return;
        }

        const { ctx, size } = input;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.light.canvas, 0, 0, size.width, size.height);
        ctx.restore();
    }

    // The plate calls update at 30 Hz. Advance the trails and sparks on the
    // same clock so the decay is independent of the display refresh rate.
    update(frame, delta) {
        super.update(frame, delta);
        const ctx = this.light;
        const { width, height, punch } = this;
        if (!punch || !frame.peak || frame.waveform.length < 2) {
            if (this.previousBins) {
                this.resetPulse();
            }
            return;
        }

        this.detectAccents(frame, delta);
        const drive = clamp(0.66 * this.presence + 0.49 * this.attack);
        const boost = clamp(drive * punch);
        const amplitude = frame.waveform.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
        const level = clamp(frame.mid * 4) * clamp(frame.peak * 1.7) * clamp(amplitude * 22);
        const brightness = clamp((0.38 + 0.55 * drive + 0.16 * this.attack) * punch * level);

        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.save();
        const zoom = 1.012 + 0.017 * boost + 0.013 * this.attack;
        ctx.rotate(0.004 + 0.017 * boost + 0.009 * this.attack);
        ctx.scale(zoom, zoom);
        ctx.globalAlpha = 0.70 + 0.125 * boost;
        ctx.drawImage(this.feedback.canvas, -width / 2, -height / 2);
        ctx.restore();

        ctx.globalCompositeOperation = 'lighter';
        ctx.lineJoin = 'round';
        this.trace = alignWaveform(frame.waveform, this.trace, boost, this.attack);
        const line = this.drawTrails(ctx, boost, brightness);

        // Only the soft trails feed back. Keep the bright core, sand and
        // sparks out of the texture so the nodal lines stay crisp.
        this.feedback.globalCompositeOperation = 'copy';
        this.feedback.drawImage(ctx.canvas, 0, 0);
        stroke(ctx, line, this.gradient(ctx), 3.4 + boost * 0.8, brightness * 0.77);
        stroke(ctx, line, '#e4f7ff', 1.25 + boost * 0.7, brightness * 0.93);
        this.drawBursts(ctx, delta);

        const radius = this.radius * (0.15 + 0.25 * boost + 0.23 * this.attack);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        glow.addColorStop(0, '#fefbff');
        glow.addColorStop(0.13, '#c1aaff');
        glow.addColorStop(0.45, '#5332b8a8');
        glow.addColorStop(1, '#25004900');
        ctx.fillStyle = glow;
        ctx.globalAlpha = brightness * (0.63 + 0.28 * this.attack);
        ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        ctx.restore();
    }

    detectAccents({ frequencyData, mid }, delta) {
        // At 48 kHz, bins 1–12 of the app's 96 bands span roughly 250–3250 Hz.
        // Follow sustained midrange energy separately from new note attacks.
        const count = Math.min(12, frequencyData.length - 1);
        let rise = 0;
        let total = 0;
        for (let i = 1; i <= count; i++) {
            const level = frequencyData[i];
            total += level;
            rise += Math.max(0, level - (this.previousBins?.[i] ?? level));
        }
        this.previousBins = frequencyData;
        const weight = 1 / Math.max(1, count);
        const amount = clamp((total * weight - 0.12) * 2.7) * clamp(mid * 2.9);
        const accent = clamp((rise * weight - 0.009) * 23) * clamp(amount * 2);
        this.attack = Math.max(this.attack * Math.exp(-delta * 6.5), accent);
        const rate = amount > this.presence ? 14 : 7;
        this.presence += (amount - this.presence) * (1 - Math.exp(-delta * rate));
        this.phaseOffset += delta * (0.95 + this.presence + this.attack * 2.2);
        this.sinceBurst += delta;
        if (accent > 0.28 && this.sinceBurst > 0.14) {
            this.burstAngle += 2.4;
            this.bursts.push({ age: 0, strength: 0.35 + accent * 0.65, angle: this.burstAngle });
            this.sinceBurst = 0;
        }
    }

    gradient(ctx, offset = 0) {
        const gradient = ctx.createLinearGradient(-this.width / 2, 0, this.width / 2, 0);
        const shift = 16 * Math.sin(this.phaseOffset * 0.52) + offset;
        for (const [at, hue] of [[0, 178], [0.25, 194], [0.42, 226], [0.58, 275], [0.76, 325], [1, 379]]) {
            gradient.addColorStop(at, `hsl(${hue + shift}, 100%, 60%)`);
        }
        return gradient;
    }

    drawTrails(ctx, boost, brightness) {
        const { trace, radius, width } = this;
        const last = trace.length - 1;
        const height = radius * (0.34 + 0.95 * boost + 0.31 * boost * this.attack);
        let path;
        for (let layer = 2; layer >= 0; layer--) {
            path = new Path2D();
            let previousX, previousY;
            for (let i = 0; i <= last; i++) {
                const t = i / last;
                const x = (t - 0.5) * width;
                // Taper the waveform at the edges and anchor it to the mounting pin.
                const edge = Math.sin(t * Math.PI) ** 0.49;
                const anchor = 1 - Math.exp(-Math.abs(t - 0.5) * 31);
                const amplitude = anchor * (0.5 + 0.53 * edge);
                const j = Math.min(last, i + layer * 2);
                const sample = (trace[Math.max(0, j - 1)] + 2 * trace[j] + trace[Math.min(last, j + 1)]) / 4;
                const orbit = Math.sin(3 * TAU * t + this.phaseOffset + layer * 1.8) * (0.02 + 0.055 * boost);
                const y = amplitude * (height * sample * (1 - layer * 0.115) + orbit * radius * (0.30 + layer * 0.88));
                if (i === 0) {
                    path.moveTo(x, y);
                } else {
                    path.quadraticCurveTo(previousX, previousY, (x + previousX) / 2, (y + previousY) / 2);
                }
                previousX = x;
                previousY = y;
            }
            path.lineTo(previousX, previousY);
            if (layer) {
                stroke(ctx, path, this.gradient(ctx, layer === 1 ? -22 : 26), 1.4, brightness * 0.24);
            } else {
                const color = this.gradient(ctx);
                stroke(ctx, path, color, 2.5, brightness * 0.60);
                stroke(ctx, path, color, 9 + 5 * boost, brightness * 0.078);
            }
        }
        return path;
    }

    drawBursts(ctx, delta) {
        if (!this.bursts.length) {
            return;
        }

        const scale = this.radius * 2 / ChladniPlateVisualizer.gridSize;
        ctx.fillStyle = this.gradient(ctx, -12);
        ctx.lineCap = 'round';
        for (const burst of this.bursts) {
            const radius = (burst.age * 2.35 + 0.06) * this.radius;
            const opacity = clamp(burst.strength * (1 - burst.age) * this.punch);

            // Illuminate the actual grains as the wave reaches them.
            ctx.globalAlpha = 0.83 * opacity;
            ctx.beginPath();
            for (let i = 0; i < this.grains.length; i += 4) {
                const x = this.grains[i] * scale - this.radius;
                const y = this.grains[i + 1] * scale - this.radius;
                if (Math.abs(Math.sqrt(x * x + y * y) - radius) < this.radius * 0.093) {
                    ctx.rect(x - 1, y - 1, 2.1, 2.1);
                }
            }
            ctx.fill();

            const length = 0.055 + 0.08 * (1 - burst.age);
            for (let i = 0; i < 19; i++) {
                const angle = i * TAU / 19 + burst.angle + 0.22 * burst.age;
                const distance = radius * (0.89 + 0.39 * Math.sin(i * 84 + burst.angle));
                const x = distance * Math.cos(angle);
                const y = distance * Math.sin(angle) * 0.88;
                const spark = new Path2D();
                spark.moveTo(x * (1 - length), y * (1 - length));
                spark.lineTo(x, y);
                stroke(ctx, spark, ctx.fillStyle, 1.7, opacity * 0.65);
                const tip = new Path2D();
                tip.moveTo(x * 0.988, y * 0.988);
                tip.lineTo(x, y);
                stroke(ctx, tip, '#fff9e8', 2.25, opacity);
            }
            burst.age += delta;
        }
        this.bursts = this.bursts.filter((burst) => burst.age < 0.69);
    }
}
