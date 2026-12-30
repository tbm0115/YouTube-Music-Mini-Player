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
        window.snapshot = async () => {
            await new Promise(resolve => setTimeout(resolve, 100));
            await new Promise(requestAnimationFrame);
            return byId('artwork-canvas').toDataURL();
        };
        byId('visualizer-mode-button').click();
    `);

    const labels = ['Waveforms', 'Kaleidoscope', 'Magnetosphere', 'MilkDrop 2', 'Chladni Plate', 'Cymatics Dish'];
    for (const label of labels) {
        const [width, height] = label === 'Chladni Plate' ? [260, 180] : [350, 250];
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
        const idle = await run('snapshot()');
        if (label === 'Chladni Plate' || label === 'Cymatics Dish') {
            assert.ok(await run('snapshot()') === idle, label + ' should settle in silence');
        }
        win.webContents.send('mini-window:visualizer-frame', {
            frequencyData: [1, 0.5, 0.2, 0.1, 0.3, 0.5, 0.2, 0.1],
            waveform: [0, -0.5, 0, 0.5, 0],
            energy: 0.7, bass: 0.8, mid: 0.4, treble: 0.2, peak: 1, beat: 0.6,
        });
        assert.ok(await run('snapshot()') !== idle, label + ' should respond to audio');
    }

    await win.loadFile(page);
    assert.equal(await run("document.getElementById('visualizer-picker-label').textContent"), 'Cymatics Dish');
    assert.equal(await run(`
        document.getElementById('album-art-mode-button').click();
        getComputedStyle(document.getElementById('visualizer-picker-wrapper')).display
    `), 'none');
    assert.deepEqual(modeChanges, [false, true, true, false]);
    console.log('Mini-window layout, audio response and saved selection passed.');
}

setTimeout(() => {
    console.error('Mini-window test timed out.');
    app.exit(1);
}, 15000);

app.whenReady().then(testMiniWindow).then(() => app.exit(0)).catch((error) => {
    console.error(error);
    app.exit(1);
});
