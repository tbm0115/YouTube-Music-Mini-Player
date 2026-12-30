const TAU = Math.PI * 2;
const STEP = 1 / 30;

// Simulate at a fixed resolution so resizing or changing monitors doesn't
// disturb the pattern or multiply the cost of the per-pixel calculations.
class ResonanceSurface {
    constructor(side) {
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.canvas.height = side;
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        this.image = this.ctx.createImageData(side, side);
        this.elapsed = STEP;
        this.settled = false;
    }

    draw(ctx, radius, frame, delta) {
        // Match the 30 Hz analyzer feed. Reuse the last texture in silence.
        this.elapsed += delta;
        if (this.elapsed >= STEP) {
            this.elapsed %= STEP;
            const silent = !frame.peak && !frame.energy && !frame.beat && !frame.bass
                && !frame.mid && !frame.treble && !frame.frequencyData.some(Boolean);
            if (!silent || !this.settled) {
                this.update(frame, STEP);
                this.ctx.putImageData(this.image, 0, 0);
                this.settled = silent;
            }
        }
        ctx.drawImage(this.canvas, -radius, -radius, 2 * radius, 2 * radius);
    }
}

function drawBackdrop(ctx, { width, height }, tint) {
    const glow = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.min(width, height));
    glow.addColorStop(0, tint);
    glow.addColorStop(1, '#030408');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
}

function metalGradient(ctx, radius) {
    const metal = ctx.createLinearGradient(-radius, -radius, radius, radius);
    metal.addColorStop(0, '#47505c');
    metal.addColorStop(0.19, '#e4edf7');
    metal.addColorStop(0.38, '#424956');
    metal.addColorStop(0.58, '#111620');
    metal.addColorStop(0.8, '#98a8b8');
    metal.addColorStop(1, '#262939');
    return metal;
}

const GRID = 96;
const STRIDE = GRID + 1;
const GRID_LIMIT = GRID - 0.001; // Leave room for the neighboring grid sample.
const GRAINS = 14000;
const PLATE_SIZE = 480;

// Two perpendicular standing waves on a square. Sand collects where their
// displacements cancel. Cache the modes so grains only sample a grid.
function plateMode(m, n) {
    const axis = (order) => Float32Array.from({ length: STRIDE }, (_, i) => Math.cos(order * Math.PI * i / GRID));
    const a = axis(m);
    const b = axis(n);
    const field = new Float32Array(STRIDE * STRIDE);
    for (let y = 0; y <= GRID; y++) {
        for (let x = 0; x <= GRID; x++) {
            field[y * STRIDE + x] = a[x] * b[y] + b[x] * a[y];
        }
    }
    return field;
}

export class ChladniPlateVisualizer extends ResonanceSurface {
    static gridSize = GRID;

    static radius({ width, height }) {
        return Math.min(width, height) * 0.435;
    }

    constructor() {
        super(PLATE_SIZE);
        this.modes = [plateMode(2, 4), plateMode(4, 6), plateMode(2, 8), plateMode(4, 10), plateMode(4, 12)];
        this.field = this.modes[2].slice();
        this.grains = Float32Array.from({ length: GRAINS * 2 }, () => Math.random() * GRID_LIMIT);
        this.mode = 2;
        this.phase = 0;
        this.plate = new Uint8ClampedArray(this.image.data.length);
        for (let i = 0; i < this.plate.length; i += 4) {
            const shade = 14 - 9 * i / this.plate.length + Math.random() * 8;
            this.plate[i] = shade;
            this.plate[i + 1] = shade + 1;
            this.plate[i + 2] = shade + 5;
            this.plate[i + 3] = 255;
        }

        // Start with an established pattern even before audio is available.
        for (let i = 0; i < 12; i++) {
            this.moveSand(0.55, 0.45);
        }
    }

    setField(frame, delta) {
        let power = 0;
        let moment = 0;
        frame.frequencyData.forEach((level, index) => {
            power += level * level;
            moment += level * level * index;
        });
        if (power < 0.001) {
            return;
        }

        // Higher spectral centroids excite finer patterns. Blend adjacent
        // modes so the grains can follow the changing nodal lines.
        const centroid = moment / (power * frame.frequencyData.length);
        this.phase += delta * (frame.energy + frame.beat);
        const excitation = 5 * Math.sqrt(centroid) + frame.mid + 0.6 * Math.sin(this.phase);
        const target = Math.min(this.modes.length - 1, Math.max(0, excitation));
        this.mode += (target - this.mode) * (1 - Math.exp(-delta * (2 + frame.beat * 4)));
        const lower = Math.min(Math.floor(this.mode), this.modes.length - 2);
        const mix = this.mode - lower;
        const a = this.modes[lower];
        const b = this.modes[lower + 1];
        for (let i = 0; i < a.length; i++) {
            this.field[i] = a[i] + (b[i] - a[i]) * mix;
        }
    }

    moveSand(step, jitter, scatter = 0) {
        const { field, grains } = this;
        for (let i = 0; i < grains.length; i += 2) {
            // Redistribute airborne grains so new nodes can fill in when
            // the spectrum changes, even far from the old pattern.
            if (Math.random() < scatter) {
                grains[i] = Math.random() * GRID_LIMIT;
                grains[i + 1] = Math.random() * GRID_LIMIT;
                continue;
            }
            const x = grains[i];
            const y = grains[i + 1];
            const col = Math.floor(x);
            const row = Math.floor(y);
            const k = row * STRIDE + col;
            const dx = x - col;
            const dy = y - row;
            // Bilinear displacement and its gradient give a short step
            // toward the nearest node. Vibration keeps loose grains moving.
            const top = field[k] + dx * (field[k + 1] - field[k]);
            const bottom = field[k + STRIDE] + dx * (field[k + STRIDE + 1] - field[k + STRIDE]);
            const gx = (1 - dy) * (field[k + 1] - field[k]) + dy * (field[k + STRIDE + 1] - field[k + STRIDE]);
            const gy = bottom - top;
            const force = step * (top + dy * gy) / (0.025 + gx * gx + gy * gy);
            const shake = jitter * (1 + (i % 13) * 0.13);
            const nextX = x - force * gx + (Math.random() - 0.5) * shake;
            const nextY = y - force * gy + (Math.random() - 0.5) * shake;
            grains[i] = Math.min(GRID_LIMIT, Math.abs(nextX));
            grains[i + 1] = Math.min(GRID_LIMIT, Math.abs(nextY));
        }
    }

    update(frame, delta) {
        const previousMode = this.mode;
        this.setField(frame, delta);
        const step = 1 - Math.exp(-delta * 24);
        const jitter = Math.sqrt(step) * (0.52 + frame.treble * 0.68 + frame.beat * 1.4);
        const scatter = 0.006 * frame.energy + 0.01 * frame.beat + 0.12 * Math.abs(this.mode - previousMode);
        this.moveSand(step, jitter, scatter);

        const pixels = this.image.data;
        pixels.set(this.plate);
        const scale = (PLATE_SIZE - 1) / GRID;
        for (let i = 0; i < this.grains.length; i += 2) {
            const x = Math.floor(this.grains[i] * scale);
            const y = Math.floor(this.grains[i + 1] * scale);
            const offset = (y * PLATE_SIZE + x) * 4;
            const light = 100 + (i % 113) + 56 * frame.energy;
            pixels[offset] += light;
            pixels[offset + 1] += light * 0.76;
            pixels[offset + 2] += light * 0.46;
            pixels[offset + 4] += light * 0.48;
            pixels[offset + 5] += light * 0.28;
            pixels[offset + 6] += light * 0.1;
        }
    }

    render({ ctx, size, frame, delta }) {
        const radius = ChladniPlateVisualizer.radius(size);
        ctx.save();
        drawBackdrop(ctx, size, '#443326');
        ctx.strokeStyle = metalGradient(ctx, radius);
        ctx.lineWidth = radius * 0.032;
        ctx.strokeRect(-radius, -radius, 2 * radius, 2 * radius);
        this.draw(ctx, radius, frame, delta);
        // The central mounting pin.
        ctx.fillStyle = metalGradient(ctx, radius * 0.03);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.033, 0, TAU);
        ctx.fill();
        ctx.restore();
    }
}

const DISH_SIZE = 416;
const RADIUS = DISH_SIZE / 2;

export class CymaticsDishVisualizer extends ResonanceSurface {
    constructor() {
        super(DISH_SIZE);
        this.phase = 0;
        this.height = new Float32Array(DISH_SIZE * DISH_SIZE);
        this.rings = new Float32Array(this.height.length);
        this.ripples = new Float32Array(this.height.length);
        this.petals = new Float32Array(this.height.length);
        this.facets = new Float32Array(this.height.length);

        // Cache the spatial part of each circular wave. Angular modes fade
        // at the center, where all the directions meet.
        for (let i = 0; i < this.height.length; i++) {
            const x = (i % DISH_SIZE + 0.5 - RADIUS) / RADIUS;
            const y = (Math.floor(i / DISH_SIZE) + 0.5 - RADIUS) / RADIUS;
            const r = Math.sqrt(x * x + y * y);
            const angle = Math.atan2(y, x);
            const envelope = r * r / (r * r + 0.045);
            this.rings[i] = Math.cos(TAU * 4 * r);
            this.ripples[i] = Math.sin(TAU * 4 * r) * envelope;
            this.petals[i] = Math.cos(6 * angle) * Math.sin(TAU * 2.5 * r) * envelope;
            this.facets[i] = Math.cos(12 * angle) * Math.cos(TAU * 5 * r) * envelope;
        }
    }

    update(frame, delta) {
        this.phase += delta * (0.8 + frame.energy * 2.6 + frame.beat * 4);
        const rings = 0.38 + 0.42 * frame.bass + 0.24 * Math.cos(this.phase);
        const ripples = (0.45 + 0.42 * frame.beat) * Math.sin(this.phase);
        const petals = 0.95 + 0.58 * frame.mid + 0.35 * Math.sin(this.phase * 0.67);
        const facets = 0.22 + 0.36 * frame.treble + 0.18 * Math.sin(this.phase * 1.4);
        const h = this.height;
        for (let i = 0; i < h.length; i++) {
            h[i] = rings * this.rings[i] + ripples * this.ripples[i]
                + petals * this.petals[i] + facets * this.facets[i];
        }

        // Local slopes reflect a circular light and two softer side lights.
        const pixels = this.image.data;
        const scale = RADIUS / (TAU * 8);
        for (let i = DISH_SIZE; i < h.length - DISH_SIZE; i++) {
            const dx = (h[i + 1] - h[i - 1]) * scale;
            const dy = (h[i + DISH_SIZE] - h[i - DISH_SIZE]) * scale;
            const tilt = Math.sqrt(dx * dx + dy * dy);
            const ring = tilt - 0.65;
            const shine = 1 / (1 + 240 * ring * ring);
            const sky = 1 / (1 + 9 * ((dx + 0.35) ** 2 + (dy + 0.65) ** 2));
            const violet = 1 / (1 + 14 * ((dx - 0.52) ** 2 + (dy - 0.22) ** 2));
            const light = shine * (0.76 - 0.28 * dy + 0.18 * frame.peak);
            pixels[4 * i] = 3 + 165 * light * light + 48 * sky + 96 * violet;
            pixels[4 * i + 1] = 11 + 184 * light + 122 * sky + 44 * violet;
            pixels[4 * i + 2] = 27 + 200 * light + 158 * sky + 200 * violet;
            pixels[4 * i + 3] = 255;
        }
    }

    render({ ctx, size, frame, delta }) {
        const radius = Math.min(size.width, size.height) * 0.45;
        ctx.save();
        drawBackdrop(ctx, size, '#12334e');
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.strokeStyle = metalGradient(ctx, radius);
        ctx.lineWidth = radius * 0.095;
        ctx.stroke();
        ctx.strokeStyle = '#070c17';
        ctx.lineWidth = radius * 0.048;
        ctx.stroke();
        ctx.clip();
        this.draw(ctx, radius * 1.01, frame, delta);
        ctx.lineWidth = radius * 0.025;
        ctx.strokeStyle = '#82ddfc';
        ctx.stroke();
        ctx.restore();
    }
}
