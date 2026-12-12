// The stable EmulatorJS build can detect touch yet still choose desktop UI
// when the browser sends a desktop user-agent. Use the input capabilities too.
(() => {
    const touch = navigator.maxTouchPoints > 0;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const noHover = matchMedia('(hover: none)').matches;
    const compactTouch = matchMedia('(any-pointer: coarse)').matches &&
        Math.min(screen.width, screen.height) <= 820;
    if (!touch || !(coarse || noHover || compactTouch)) return;

    // The option is understood by newer releases. Older stable loaders can
    // ignore it, so enable the virtual gamepad through their existing settings.
    window.EJS_browserMode = 'mobile';
    window.EJS_defaultOptions = {
        ...window.EJS_defaultOptions,
        'virtual-gamepad': 'enabled'
    };

    const previousOnGameStart = window.EJS_onGameStart;
    window.EJS_onGameStart = function (...args) {
        const emulator = window.EJS_emulator;
        if (typeof emulator?.toggleVirtualGamepad === 'function') {
            emulator.toggleVirtualGamepad(true);
        }
        if (typeof previousOnGameStart === 'function') {
            return previousOnGameStart.apply(this, args);
        }
    };
})();
