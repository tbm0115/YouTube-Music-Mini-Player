const test = require('node:test');
const assert = require('node:assert/strict');
const { getEventListeners } = require('node:events');
const { createAudioAnalyzer, createEmptyFrame } = require('../audio-analyzer.cjs');

function setupAnalyzer(t, sampleRate = 48000, fftSize = 2048) {
    const destination = {};
    const connections = new Map();
    const spectrum = new Uint8Array(fftSize / 2).fill(100);
    let elements = [];
    let tick;

    class AudioContext {
        sampleRate = sampleRate;
        destination = destination;
        createMediaElementSource(element) {
            if (connections.has(element)) throw new Error('Source already created');
            const outputs = new Set();
            connections.set(element, outputs);
            return {
                connect: (node) => outputs.add(node),
                disconnect: (node) => outputs.delete(node),
            };
        }
        createAnalyser() {
            return {
                frequencyBinCount: spectrum.length,
                getByteFrequencyData(buffer) { buffer.set(spectrum); },
                getByteTimeDomainData(buffer) { buffer.fill(128); },
                disconnect() {},
            };
        }
    }

    global.window = Object.assign(new EventTarget(), {
        AudioContext,
        requestAnimationFrame(callback) { tick = callback; return 1; },
        cancelAnimationFrame() {},
    });
    global.document = { querySelectorAll: () => elements };
    global.MutationObserver = class { disconnect() {} };
    const analyzer = createAudioAnalyzer({ fftSize });
    t.after(() => {
        analyzer.stop();
        delete global.window;
        delete global.document;
        delete global.MutationObserver;
    });

    return {
        analyzer, destination, connections, spectrum,
        tick: () => tick(),
        setMedia(...media) {
            for (const element of elements) element.isConnected = false;
            elements = media;
            for (const element of elements) element.isConnected = true;
        },
    };
}

test('returning to an earlier media element reuses its source and preserves playback', (t) => {
    const { analyzer, destination, connections, tick, setMedia } = setupAnalyzer(t);
    const first = new EventTarget();
    const second = new EventTarget();
    setMedia(first);
    analyzer.start();
    setMedia(second);
    tick();
    assert.deepEqual([...connections.get(first)], [destination]);
    setMedia(first);
    tick();
    assert.equal(connections.get(first).size, 2);
    assert.ok(analyzer.getSnapshot().energy > 0);
    setMedia();
    tick();
    assert.deepEqual(analyzer.getSnapshot(), createEmptyFrame());
    analyzer.stop();
    setMedia(first);
    analyzer.start();
    tick();
    assert.ok(analyzer.getSnapshot().energy > 0);
    analyzer.stop();
    assert.equal(getEventListeners(window, 'pointerdown').length, 0);
    assert.equal(getEventListeners(window, 'keydown').length, 0);
});

test('analysis and playback controls follow the playing element and retain it on pause', (t) => {
    const { analyzer, connections, tick, setMedia } = setupAnalyzer(t);
    const video = Object.assign(new EventTarget(), { paused: true });
    const audio = Object.assign(new EventTarget(), { paused: false });
    setMedia(video, audio);
    analyzer.start();
    tick();
    assert.equal(analyzer.getMediaElement(), audio);
    assert.ok(connections.has(audio));
    audio.paused = true;
    tick();
    assert.equal(analyzer.getMediaElement(), audio);
    video.paused = false;
    tick();
    assert.equal(analyzer.getMediaElement(), video);
    assert.ok(connections.has(video));
});

for (const [sampleRate, fftSize] of [[44100, 2048], [48000, 2048], [96000, 4096]]) {
    test(`a frequency sweep drives the correct bands at ${sampleRate} Hz`, (t) => {
        const { analyzer, spectrum, tick, setMedia } = setupAnalyzer(t, sampleRate, fftSize);
        setMedia(new EventTarget());
        analyzer.start();
        for (const [hz, band] of [[5500, 'treble'], [600, 'mid'], [100, 'bass']]) {
            spectrum.fill(0);
            spectrum[Math.round(hz * fftSize / sampleRate)] = 180;
            tick();
            const frame = analyzer.getSnapshot();
            assert.ok(frame[band] > 0.15, `${hz} Hz should drive ${band}`);
            for (const other of ['bass', 'mid', 'treble']) {
                if (other !== band) assert.equal(frame[other], 0);
            }
        }
    });
}
