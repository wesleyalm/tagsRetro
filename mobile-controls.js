// Mobile safeguards shared by the seven existing NFC game URLs.
(() => {
    const game = document.getElementById('game');
    if (!game) return;
    const root = document.documentElement;
    const touch = navigator.maxTouchPoints > 0;
    const mobile = touch || matchMedia('(pointer: coarse)').matches;
    if (mobile) {
        root.classList.add('nfc-touch');
        window.EJS_browserMode = 'mobile';
        window.EJS_defaultOptions = {
            ...window.EJS_defaultOptions,
            'virtual-gamepad': 'enabled'
        };
        // Explicit size overrides also cover screens with the browser in desktop mode.
        const style = document.createElement('style');
        style.textContent = `
.nfc-touch #tela-inicial .nome-jogo {
    font-size:calc(20px * var(--nfc-ui,1)) !important;
    line-height:1.4; max-width:94%; text-align:center; overflow-wrap:anywhere;
}
.nfc-touch #tela-inicial .texto-retro {font-size:calc(24px * var(--nfc-ui,1)) !important;}
.nfc-touch #tela-inicial .botao-jogar {
    font-size:calc(22px * var(--nfc-ui,1)) !important;
    min-height:calc(68px * var(--nfc-ui,1)); max-width:95%;
}
.nfc-touch #status-jogo {font-size:calc(15px * var(--nfc-ui,1)) !important;}
.nfc-touch #game .ejs_virtualGamepad_bottom {
    scale:none !important; transform:none !important;
    width:max-content; max-width:90%; height:auto;
    bottom:0; left:50%; margin-left:0; translate:-50% 0;
    display:flex; align-items:center; justify-content:center;
    gap:calc(10px * var(--nfc-ui,1));
}
.nfc-touch #game .ejs_virtualGamepad_bottom :is(.b_start,.b_select) {
    position:relative !important; left:auto !important; right:auto !important; top:auto !important; bottom:auto !important;
    box-sizing:border-box; width:calc(82px * var(--nfc-ui,1)) !important;
    min-height:calc(50px * var(--nfc-ui,1)) !important;
    height:calc(50px * var(--nfc-ui,1)) !important;
    line-height:normal !important; display:flex; align-items:center; justify-content:center;
    font-size:calc(19px * var(--nfc-ui,1)) !important; font-weight:700 !important;
    color:#fff; background-color:rgba(0,0,0,.58);
    border:2px solid #ddd !important; border-radius:9px !important;
    touch-action:none;
}
.nfc-touch #game .ejs_virtualGamepad_bottom .ejs_virtualGamepad_button_down {background:#555 !important;}

.nfc-touch #game .ejs_menu_bar.ejs_menu_bar_hidden {pointer-events:none !important;}
.nfc-touch.nfc-initial-menu #game .ejs_menu_bar {visibility:hidden !important; pointer-events:none !important;}
.nfc-touch #game .ejs_menu_button .ejs_menu_text {
    font-size:calc(17px * var(--nfc-ui,1)) !important;
    font-weight:600;
}
@media (orientation:landscape) and (max-height:550px) {
    .nfc-touch #tela-inicial .nome-jogo {font-size:calc(18px * var(--nfc-ui,1)) !important;}
    .nfc-touch #tela-inicial .botao-jogar {min-height:calc(54px * var(--nfc-ui,1));}
}
`;
        document.head.appendChild(style);

        // The native touch handler releases immediately on a very short tap.
        // Keep START/SELECT asserted for at least 160 ms so even a busy core
        // samples the input. Long presses still release normally.
        const keys = new Map();
        const codeFor = el => el.classList.contains('b_start') ? 3 : 2;
        const currentManager = () => window.EJS_emulator?.gameManager;
        const release = code => {
            const entry = keys.get(code);
            if (!entry) return;
            clearTimeout(entry.timer);
            entry.manager.simulateInput(0, code, 0);
            entry.element.classList.remove('ejs_virtualGamepad_button_down');
            keys.delete(code);
        };
        const selector = '.ejs_virtualGamepad_bottom :is(.b_start,.b_select)';
        const capture = event => {
            const element = event.target instanceof Element && event.target.closest(selector);
            const manager = currentManager();
            if (!element || !game.contains(element) || typeof manager?.simulateInput !== 'function') return;
            event.preventDefault();
            event.stopImmediatePropagation();
            const code = codeFor(element);
            if (event.type === 'touchstart') {
                release(code);
                const entry = {manager, element, at:performance.now(), timer:null};
                keys.set(code, entry);
                element.classList.add('ejs_virtualGamepad_button_down');
                manager.simulateInput(0, code, 1);
            } else if (event.type === 'touchcancel') {
                release(code);
            } else {
                const entry = keys.get(code);
                if (!entry) return;
                clearTimeout(entry.timer);
                entry.timer = setTimeout(() => release(code), Math.max(0, 160 - (performance.now()-entry.at)));
            }
        };
        for (const type of ['touchstart','touchend','touchcancel']) {
            game.addEventListener(type, capture, {capture:true, passive:false});
        }
        const releaseAll = () => { for (const code of [...keys.keys()]) release(code); };
        window.addEventListener('blur', releaseAll);
        document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
        const previousOnGameStart = window.EJS_onGameStart;
        window.EJS_onGameStart = function (...args) {
            window.EJS_emulator?.toggleVirtualGamepad?.(true);
            const result = typeof previousOnGameStart === 'function' ? previousOnGameStart.apply(this, args) : undefined;
            // Some stable builds open their settings menu during startup,
            // covering START and SELECT. Dismiss only that initial menu.
            const close = () => window.EJS_emulator?.menu?.close?.();
            // A few builds open the menu just after their start callback.
            // Hide that transient overlay without interfering with a user's
            // explicit tap on the gear button.
            root.classList.add('nfc-initial-menu');
            let intentionalMenu = false;
            const menuIntent = event => {
                if (event.target instanceof Element && event.target.closest('.ejs_virtualGamepad_open')) {
                    intentionalMenu = true;
                    root.classList.remove('nfc-initial-menu');
                }
            };
            game.addEventListener('pointerdown', menuIntent, true);
            game.addEventListener('touchstart', menuIntent, {capture:true, passive:true});
            close();
            for (const ms of [100, 400, 900]) setTimeout(() => { if (!intentionalMenu) close(); }, ms);
            setTimeout(() => {
                root.classList.remove('nfc-initial-menu');
                game.removeEventListener('pointerdown', menuIntent, true);
                game.removeEventListener('touchstart', menuIntent, true);
            }, 1000);
            return result;
        };
    }
    // Some pages queue their launch until the emulator's internal START
    // exists. Also react to its insertion, not only EJS_ready, which may
    // have already fired on a fast or cached connection.
    if (typeof window.iniciarCore === 'function') {
        const observer = new MutationObserver(() => {
            if (game.querySelector('.ejs_start_button')) window.iniciarCore();
        });
        observer.observe(game, {childList:true, subtree:true});
        const previous = window.EJS_onGameStart;
        window.EJS_onGameStart = function (...args) {
            observer.disconnect();
            return typeof previous === 'function' ? previous.apply(this, args) : undefined;
        };
    } else if (typeof window.iniciarJogo === 'function') {
        // Older entry pages only hid the branded screen. The same user tap
        // now launches the emulator, rather than asking for a second START.
        let requested = false, launched = false, observer;
        const launch = () => {
            const button = game.querySelector('.ejs_start_button');
            if (!requested || launched || !button) return;
            launched = true;
            observer?.disconnect();
            button.click();
        };
        window.iniciarJogo = function (...args) {
            const overlay = document.getElementById('tela-inicial');
            if (overlay) overlay.style.display = 'none';
            if (requested) return;
            requested = true;
            observer = new MutationObserver(launch);
            observer.observe(game, {childList:true, subtree:true});
            launch();
            setTimeout(() => observer?.disconnect(), 45000);
        };
    }
})();
