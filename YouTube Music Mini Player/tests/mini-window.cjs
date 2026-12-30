// Exercise the real picker, preload bridge and canvas without opening YouTube Music.
const assert = require('node:assert/strict');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

async function testMiniWindow() {
    const modeChanges = [];
    ipcMain.on('mini-window:visualizer-enabled', (_event, enabled) => modeChanges.push(enabled));
    ipcMain.handle('mini-window:get-playback-state', () => ({}));
    ipcMain.handle('mini-window:get-visualizer-frame', () => ({}));
    const win = new BrowserWindow({
        width: 260,
        height: 180,
        frame: false,
        show: false,
        webPreferences: {
            offscreen: true,
            partition: 'mini-window-test',
            preload: path.join(__dirname, '..', 'mini-window-preload.cjs'),
        },
    });
    const run = (script) => win.webContents.executeJavaScript(script);
    const page = path.join(__dirname, '..', 'mini-window.html');
    await win.loadFile(page);
    await run(`
        window.byId = id => document.getElementById(id);
        window.afterPaint = async () => {
            await new Promise(resolve => setTimeout(resolve, 100));
            await new Promise(requestAnimationFrame);
        };
        window.snapshot = async () => {
            await afterPaint();
            return byId('artwork-canvas').toDataURL();
        };
        byId('visualizer-mode-button').click();
    `);

    const labels = [
        'Waveforms', 'Kaleidoscope', 'Magnetosphere', 'MilkDrop 2', 'Chladni Plate', 'Cymatics Dish', 'Chladni Pulse',
    ];
    // Cover minimum size, default size, and the first size with descriptions.
    const sizes = [[260, 180], [350, 250], [420, 360]];
    for (const [index, label] of labels.entries()) {
        const [width, height] = sizes[index % sizes.length];
        win.setContentSize(width, height);
        win.webContents.send('mini-window:visualizer-frame', {});
        await run("byId('visualizer-picker-button').click()");
        const reachable = await run(`
            [...document.querySelectorAll('.visualizer-option')].filter(button => {
                const r = button.getBoundingClientRect();
                const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                return button.contains(hit) && r.right <= innerWidth && r.bottom <= innerHeight;
            }).map(button => button.querySelector('.visualizer-option-label').textContent)
        `);
        assert.deepEqual(reachable, labels);
        await run(`document.querySelectorAll('.visualizer-option')[${reachable.indexOf(label)}].click()`);
        assert.equal(await run("byId('visualizer-picker-label').textContent"), label);
        assert.equal(await run("byId('punch-control').getClientRects().length > 0"), label === 'Chladni Pulse');
        const idle = await run('snapshot()');
        if (label.startsWith('Chladni') || label === 'Cymatics Dish') {
            assert.ok(await run('snapshot()') === idle, label + ' should settle in silence');
        }
        if (label === 'Chladni Pulse') {
            // Only the waveform reaches the sides. Compare with the silent
            // backdrop so the random motion of the sand cannot pass the test.
            assert.equal(await run(`
                window.edgePixels = () => {
                    const canvas = byId('artwork-canvas');
                    return canvas.getContext('2d').getImageData(0, 0, Math.floor(canvas.width / 10), canvas.height).data;
                };
                const backdrop = edgePixels();
                window.hasWave = () => edgePixels().some((value, i) => value > backdrop[i] + 20);
                hasWave();
            `), false);
        }
        win.webContents.send('mini-window:visualizer-frame', {
            frequencyData: Array.from({ length: 96 }, (_, i) => i < 12 ? 0.6 : 0.1),
            waveform: Array.from({ length: 160 }, (_, i) => Math.sin(i / 6) * 0.5),
            energy: 0.7, bass: 0.8, mid: 0.4, treble: 0.2, peak: 1, beat: 0.6,
        });
        assert.ok(await run('snapshot()') !== idle, label + ' should respond to audio');
    }

    assert.deepEqual(await run(`
        const slider = byId('punch-slider');
        slider.focus();
        const rect = slider.getBoundingClientRect();
        window.setPunch = async value => {
            slider.value = value;
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            await afterPaint();
            return [byId('punch-value').textContent, hasWave()];
        };
        const fits = rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth &&
            rect.top >= byId('playback-button').getBoundingClientRect().bottom && rect.bottom <= innerHeight;
        [slider.min, slider.max, slider.step, slider.value, fits, hasWave()]
    `), ['0', '160', '5', '100', true, true]);
    assert.deepEqual(await run('setPunch(0)'), ['0%', false]);
    assert.deepEqual(await run('setPunch(135)'), ['135%', true]);
    assert.equal(await run(`
        byId('visualizer-picker-button').click();
        byId('punch-control').getClientRects().length
    `), 0);
    await win.loadFile(page);
    assert.deepEqual(await run(`
        [document.getElementById('visualizer-picker-label').textContent,
            document.getElementById('punch-slider').value,
            document.getElementById('punch-value').textContent]
    `), ['Chladni Pulse', '135', '135%']);
    assert.deepEqual(await run(`
        document.getElementById('album-art-mode-button').click();
        ['visualizer-picker-wrapper', 'punch-control'].map(id => document.getElementById(id).getClientRects().length)
    `), [0, 0]);
    assert.deepEqual(modeChanges, [false, true, true, false]);
    console.log('Mini-window layout, audio response, Punch control and saved preferences passed.');
}

setTimeout(() => {
    console.error('Mini-window test timed out.');
    app.exit(1);
}, 15000);

app.whenReady().then(testMiniWindow).then(() => app.exit(0)).catch((error) => {
    console.error(error);
    app.exit(1);
});
