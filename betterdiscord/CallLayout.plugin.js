/**
 * @name CallLayout
 * @author justbora
 * @license MIT
 * @version 0.3.0
 * @description Screen shares in a large grid on top, everyone else in a configurable strip.
 * @source https://github.com/boratemur/Discord-Call-Layout/blob/main/betterdiscord/CallLayout.plugin.js
 * @website https://github.com/boratemur/Discord-Call-Layout
 */

const NAME = "CallLayout";
const TAG = "[CallLayout]";

// console output ends up in Discord's renderer_js.log, which is how the developer reads it
function log(...args) {
    console.log(args.map(a => {
        if (typeof a === "string") return a;
        if (a instanceof Error) return a.stack || a.message;
        try { return JSON.stringify(a); } catch { return String(a); }
    }).join(" "));
}
const DEBUG = false; // set to true to log progress (start, scan attempts, layout decisions); errors are always logged
function debug(...args) { if (DEBUG) log(...args); }
const ASPECT = 16 / 9;

const CSS = `
.cl-root { display:flex; position:relative; flex:1 1 0; align-self:stretch; width:100%; height:100%; min-width:0; min-height:0; box-sizing:border-box; padding:56px 8px 84px; gap:8px; }
.cl-pos-bottom { flex-direction:column; }
.cl-pos-top { flex-direction:column-reverse; }
.cl-pos-right { flex-direction:row; }
.cl-pos-left { flex-direction:row-reverse; }
.cl-main { flex:1 1 0; position:relative; min-width:0; min-height:0; overflow:hidden; container-type:size; }
.cl-streams { display:grid; align-items:center; justify-content:center; align-content:center; gap:8px; position:absolute; inset:0; }
.cl-strip { flex:0 0 auto; display:flex; gap:8px; align-items:center; justify-content:center; overflow:auto; scrollbar-width:thin; }
.cl-pos-top .cl-strip, .cl-pos-bottom .cl-strip { flex-direction:row; max-width:100%; }
.cl-pos-left .cl-strip, .cl-pos-right .cl-strip { flex-direction:column; max-height:100%; }
.cl-strip > * { flex:0 0 auto; }
.cl-handle { flex:0 0 6px; margin:-3px; z-index:5; border-radius:3px; background:transparent; touch-action:none; }
.cl-handle:hover, .cl-handle.cl-drag { background:rgba(255,255,255,.35); }
.cl-pos-top .cl-handle, .cl-pos-bottom .cl-handle { cursor:ns-resize; }
.cl-pos-left .cl-handle, .cl-pos-right .cl-handle { cursor:ew-resize; }
.cl-gear { position:absolute; top:60px; right:12px; z-index:20; width:32px; height:32px; border-radius:8px; border:0; cursor:pointer; background:rgba(30,31,34,.85); color:#dbdee1; font-size:18px; line-height:32px; opacity:.35; transition:opacity .15s; }
.cl-root:hover .cl-gear, .cl-gear.cl-on { opacity:1; }
.cl-gear, .cl-bypass { position:absolute; top:60px; z-index:20; height:32px; border-radius:10px; border:1px solid rgba(255,255,255,.08); cursor:pointer; background:rgba(30,31,34,.8); backdrop-filter:blur(8px); color:#dbdee1; font:600 12px/30px inherit; opacity:.4; transition:opacity .15s, background .15s; }
.cl-gear { right:12px; width:32px; font-size:17px; line-height:30px; padding:0; }
.cl-bypass { right:52px; width:32px; padding:0; }
.cl-root:hover .cl-gear, .cl-root:hover .cl-bypass, .cl-gear.cl-on { opacity:1; }
.cl-gear:hover, .cl-bypass:hover { background:rgba(88,101,242,.85); }
.cl-bypass-float { display:flex; align-items:center; justify-content:center; width:36px; height:36px; padding:0; position:fixed; top:64px; right:16px; z-index:1000; }
.cl-panel { position:absolute; top:98px; right:12px; z-index:20; width:290px; max-height:calc(100% - 120px); overflow:auto; scrollbar-width:thin; padding:14px; border-radius:14px; border:1px solid rgba(255,255,255,.08); background:rgba(30,31,34,.92); backdrop-filter:blur(14px); color:#dbdee1; font-size:13px; box-shadow:0 8px 32px rgba(0,0,0,.55); }
.cl-panel-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:4px; font-size:15px; font-weight:700; color:#fff; }
.cl-sec { margin:14px 0 6px; padding-top:14px; border-top:1px solid rgba(255,255,255,.08); font-size:15px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:#949ba4; }
.cl-panel label { display:block; margin-top:10px; }
.cl-sec + label { margin-top:0; }
.cl-panel-head + .cl-sec { margin-top:10px; }
.cl-sec-switch { min-height:22px; }
.cl-panel .cl-row { display:flex; justify-content:space-between; color:#b5bac1; }
.cl-panel .cl-row b { color:#fff; font-weight:600; }
.cl-panel input[type=range] { width:100%; margin:6px 0 0; accent-color:#5865f2; cursor:pointer; }
.cl-seg { display:grid; grid-template-columns:repeat(2,1fr); gap:2px; padding:2px; border-radius:10px; background:#111214; }
.cl-seg button, .cl-panel .cl-btn { padding:6px 4px; border:0; border-radius:8px; cursor:pointer; background:transparent; color:#b5bac1; font:inherit; transition:background .15s, color .15s; }
.cl-seg button:hover { color:#fff; background:#2b2d31; }
.cl-seg button.cl-sel { background:#5865f2; color:#fff; }
.cl-panel .cl-btn { background:#2b2d31; color:#dbdee1; }
.cl-panel .cl-btn:hover { background:#3a3c43; }
.cl-panel .cl-btn.cl-sel { background:#da373c; color:#fff; }
.cl-panel .cl-reset { width:100%; margin-top:14px; }
.cl-coverflow { position:absolute; inset:0; perspective:1800px; /* keep equal to COVER_PERSPECTIVE */ overflow:hidden; }
.cl-tile.cl-cf-item { position:absolute; left:50%; top:50%; transition:transform .45s ease, opacity .45s ease, filter .45s ease; border-radius:8px; overflow:hidden; will-change:transform; }
.cl-cf-cover { position:absolute; inset:0; z-index:5; cursor:pointer; }
.cl-cf-nav { position:absolute; top:50%; transform:translateY(-50%); z-index:300; width:40px; height:56px; border:0; border-radius:8px; cursor:pointer; background:rgba(30,31,34,.7); color:#fff; font-size:28px; line-height:52px; }
.cl-cf-nav:hover { background:rgba(88,101,242,.9); }
.cl-cf-grip { position:absolute; z-index:400; width:26px; height:26px; border-radius:6px; cursor:nwse-resize; touch-action:none; background:rgba(30,31,34,.75); opacity:0; transition:opacity .15s; }
.cl-cf-grip::after { content:""; position:absolute; right:5px; bottom:5px; width:10px; height:10px; border-right:2px solid #fff; border-bottom:2px solid #fff; }
.cl-main:hover .cl-cf-grip, .cl-coverflow:hover .cl-cf-grip, .cl-cf-grip.cl-drag { opacity:.9; }
.cl-cf-prev { left:8px; } .cl-cf-next { right:8px; }
.cl-icons { display:grid; grid-template-columns:repeat(4,1fr); gap:2px; padding:2px; border-radius:10px; background:#111214; }
.cl-icons button { display:flex; align-items:center; justify-content:center; padding:6px 0; border:0; border-radius:8px; cursor:pointer; background:transparent; color:#80848e; transition:background .15s, color .15s; }
.cl-icons button:hover { color:#fff; background:#2b2d31; }
.cl-icons button.cl-sel { background:#5865f2; color:#fff; }
.cl-sec-switch { display:flex; align-items:center; justify-content:space-between; }
.cl-switch { position:relative; width:40px; height:22px; padding:0; border:0; border-radius:11px; cursor:pointer; background:#4e5058; transition:background .2s; }
.cl-switch i { position:absolute; top:3px; left:3px; width:16px; height:16px; border-radius:50%; background:#fff; transition:transform .2s; }
.cl-switch.cl-on { background:#23a55a; }
.cl-switch.cl-on i { transform:translateX(18px); }
.cl-open-cinema { padding:6px 14px; border:0; border-radius:6px; cursor:pointer; background:#5865f2; color:#fff; font:inherit; }
.cl-open-cinema:hover { background:#4752c4; }
.cl-cinema { position:absolute; z-index:30; display:flex; flex-direction:column; flex-wrap:wrap; gap:8px; max-height:calc(100% - 16px); max-width:calc(100% - 16px); pointer-events:none; }
.cl-cinema-tl { top:8px; left:8px; align-content:flex-start; } .cl-cinema-tr { top:8px; right:8px; align-content:flex-end; }
.cl-cinema-bl { bottom:8px; left:8px; flex-direction:column-reverse; align-content:flex-start; } .cl-cinema-br { bottom:8px; right:8px; flex-direction:column-reverse; align-content:flex-end; }
.cl-switch-row { display:flex; align-items:center; justify-content:space-between; margin-top:12px; color:#b5bac1; }
.cl-eye { flex:0 0 auto; width:28px; height:28px; padding:0; border:0; border-radius:50%; cursor:pointer; pointer-events:auto; background:rgba(30,31,34,.75); color:#dbdee1; opacity:.35; transition:opacity .15s, background .15s; }
.cl-eye:hover { opacity:1; background:rgba(88,101,242,.9); }
.cl-cinema-tr, .cl-cinema-br { align-items:flex-end; }
.cl-more { display:flex; align-items:center; justify-content:center; padding:0; border:0; cursor:pointer; color:#fff; font-weight:700; background:rgba(30,31,34,.85); }
.cl-more:hover { background:rgba(88,101,242,.9); }
.cl-bubble-row { display:flex; align-items:center; gap:8px; pointer-events:none; }
.cl-cinema-tr .cl-bubble-row, .cl-cinema-br .cl-bubble-row { flex-direction:row-reverse; }
.cl-bubble-name { max-width:140px; padding:3px 9px; border-radius:10px; background:rgba(30,31,34,.75); backdrop-filter:blur(6px); color:#fff; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 1px 2px rgba(0,0,0,.5); }
.cl-bubble { position:relative; flex:0 0 auto; border-radius:50%; overflow:hidden; pointer-events:auto; box-shadow:0 0 0 2px rgba(255,255,255,.18), 0 4px 14px rgba(0,0,0,.55); background:#1e1f22; }
.cl-bubble > .cl-tile { position:absolute; top:0; }
.cl-bubble { transition:box-shadow .12s; }
.cl-bubble.cl-speaking { box-shadow:0 0 0 3px #23a55a, 0 0 14px 2px rgba(35,165,90,.7), 0 4px 14px rgba(0,0,0,.55); }
.cl-bubble-name.cl-speaking { background:rgba(35,165,90,.9); }
.cl-tile { position:relative; display:flex; }
.cl-tile > * { width:100%; height:100%; }
`;


// participant types in the call grid: 0 = stream, 2 = user (anything else, e.g. activities, is shown large too)
const isBig = p => p.type !== 2;

// coverflow geometry (kept in one place so the spacing maths matches the CSS transforms)
const COVER_PERSPECTIVE = 1800, COVER_TILT = 38 * Math.PI / 180, COVER_MAX_SCALE = 2, COVER_RANGES = { coverSide: [20, 100], coverBlur: [0, 12] }; // user-adjustable coverflow settings (min, max)

// every user-adjustable layout setting with its default (enabled/bypass are not reset)
const DEFAULTS = { stripPosition: "bottom", arrangement: "auto", stripSize: 130, streamScale: 100, gap: 8, coverSide: 50, coverBlur: 3, cinema: false, cinemaCorner: "br", cinemaSize: 64, cinemaHidden: false };

const fnOf = v => typeof v === "function" ? v : (v && typeof v === "object" && v.$$typeof && (v.type || v.render));

// Finds the call grid and the tile component among already-loaded modules. Their source is only
// readable once they have executed, so this only succeeds after the call UI has loaded.
function discover() {
    let grid = null, tile = null;
    BdApi.Webpack.getModule(m => {
        try {
            if (!m || typeof m !== "object") return false;
            for (const key in m) {
                let v;
                try { v = m[key]; } catch { continue; }
                const fn = fnOf(v);
                if (typeof fn !== "function") continue;
                const src = Function.prototype.toString.call(fn);
                if (!grid && src.includes("totalNumberOfParticipants") && src.includes("keyExtractor")) grid = { mod: m, key };
                if (!tile && src.includes("controlsBottom") && src.includes("noVideoRender") && src.includes("onVideoResize")) tile = { mod: m, key };
            }
        } catch { /* ignore broken modules */ }
        return false;
    }, { first: false });
    return grid && tile ? { grid, tile } : null;
}

module.exports = class CallLayout {
    constructor() {
        this.settings = { enabled: true, bypass: false, ...DEFAULTS, ...BdApi.Data.load(NAME, "settings") };
        this.listeners = new Set();
        this.restore = null;
    }

    // ---- lifecycle ----
    start() {
        debug(TAG, "start", location.hostname);
        BdApi.DOM.addStyle(NAME, CSS);
        this.attempts = 0;
        // the call UI is lazy-loaded; only look while in a call, and stop once patched
        this.timer = setInterval(() => {
            try {
                if (BdApi.Webpack.getStore("RTCConnectionStore")?.getChannelId?.() == null) return;
                this.attempts++;
                const found = discover();
                if (!found) {
                    if (this.attempts === 1 || this.attempts % 10 === 0) debug(TAG, "call UI not loaded yet, attempt", this.attempts);
                    return;
                }
                clearInterval(this.timer);
                this.install(found);
            } catch (e) { log(TAG, "ERROR", "start loop failed", e); clearInterval(this.timer); }
        }, 2000);
    }

    stop() {
        clearInterval(this.timer);
        BdApi.DOM.removeStyle(NAME);
        try { this.restore?.(); } catch (e) { log(TAG, "ERROR", e); }
        this.restore = null;
    }

    // ---- settings ----
    update(id, value, save = true) {
        this.settings[id] = value;
        if (save) BdApi.Data.save(NAME, "settings", this.settings);
        this.listeners.forEach(fn => fn());
    }

    openCinemaSettings() {
        const s = this.settings;
        const panel = BdApi.UI.buildSettingsPanel({
            settings: [
                { type: "switch", id: "cinema", name: "Cinema mode", note: "Participants become round bubbles on top of the stream instead of a strip", value: s.cinema },
                {
                    type: "dropdown", id: "cinemaCorner", name: "Bubble corner", value: s.cinemaCorner,
                    options: [{ label: "Bottom right", value: "br" }, { label: "Bottom left", value: "bl" }, { label: "Top right", value: "tr" }, { label: "Top left", value: "tl" }]
                },
                { type: "slider", id: "cinemaSize", name: "Bubble size (px)", min: 32, max: 160, markers: [32, 48, 64, 96, 128, 160], value: s.cinemaSize }
            ],
            onChange: (_cat, id, value) => this.update(id, value)
        });
        BdApi.UI.showConfirmationModal("CallLayout – Cinema mode", panel, { confirmText: "Done", cancelText: null });
    }

    getSettingsPanel() {
        const s = this.settings;
        return BdApi.UI.buildSettingsPanel({
            settings: [
                { type: "switch", id: "enabled", name: "Enabled", note: "Large screen share grid with a participant strip", value: s.enabled },
                { type: "switch", id: "bypass", name: "Bypass", note: "Temporarily show Discord's default call grid (also available as a button in the call)", value: s.bypass },
                {
                    type: "dropdown", id: "stripPosition", name: "Strip position", value: s.stripPosition,
                    options: [
                        { label: "Bottom", value: "bottom" }, { label: "Top", value: "top" },
                        { label: "Left", value: "left" }, { label: "Right", value: "right" }
                    ]
                },
                {
                    type: "dropdown", id: "arrangement", name: "Stream arrangement", note: "Auto picks whatever gives the biggest streams", value: s.arrangement,
                    options: [{ label: "Auto", value: "auto" }, { label: "Side by side", value: "side" }, { label: "Stacked", value: "stacked" }, { label: "3D Coverflow carousel", value: "coverflow" }]
                },
                { type: "slider", id: "stripSize", name: "Strip tile height (px)", note: "Size of the participant tiles", min: 40, max: 400, markers: [40, 60, 90, 130, 170, 220, 300, 400], value: s.stripSize },
                { type: "slider", id: "streamScale", name: "Stream size (%)", note: "Shrink streams below the maximum that fits. In coverflow this is the centre stream (up to 200%, drag its corner to resize); the side tiles follow it. Other layouts stop at 100%", min: 20, max: COVER_MAX_SCALE * 100, markers: [20, 50, 100, 150, 200], value: s.streamScale },
                { type: "slider", id: "coverSide", name: "Coverflow: side tile size (%)", note: "Size of the tiles beside the centre one, relative to it", min: COVER_RANGES.coverSide[0], max: COVER_RANGES.coverSide[1], markers: [20, 40, 50, 60, 80, 100], value: s.coverSide },
                { type: "slider", id: "coverBlur", name: "Coverflow: side blur (px)", note: "0 turns the blur off", min: COVER_RANGES.coverBlur[0], max: COVER_RANGES.coverBlur[1], markers: [0, 3, 6, 9, 12], value: s.coverBlur },
                { type: "slider", id: "gap", name: "Spacing between tiles (px)", min: 0, max: 32, markers: [0, 8, 16, 24, 32], value: s.gap },
                {
                    type: "custom", id: "cinemaOpen", name: "Cinema mode", note: "Participants as round bubbles on top of the stream (for shows and movies). Opens in its own window.",
                    children: BdApi.React.createElement("button", { className: "cl-open-cinema", onClick: () => this.openCinemaSettings() }, s.cinema ? "Cinema settings (on)" : "Cinema settings")
                }
            ],
            onChange: (_cat, id, value) => this.update(id, value)
        });
    }

    install({ grid, tile }) {
        const { React } = BdApi;
        const Tile = tile.mod[tile.key];
        const Original = grid.mod[grid.key];
        const desc = Object.getOwnPropertyDescriptor(grid.mod, grid.key);
        debug(TAG, "found grid/tile", { gridKey: grid.key, tileKey: tile.key, configurable: desc?.configurable });

        const plugin = this;
        const h = React.createElement;

        function useSettings() {
            const [, force] = React.useReducer(x => x + 1, 0);
            React.useEffect(() => {
                plugin.listeners.add(force);
                return () => plugin.listeners.delete(force);
            }, []);
            return plugin.settings;
        }

        function useSize() {
            const ref = React.useRef(null);
            const [size, setSize] = React.useState({ width: 0, height: 0 });
            React.useEffect(() => {
                const el = ref.current;
                if (!el) return;
                const ro = new ResizeObserver(([entry]) => {
                    const { width, height } = entry.contentRect;
                    setSize(p => p.width === width && p.height === height ? p : { width, height });
                });
                ro.observe(el);
                return () => ro.disconnect();
            }, []);
            return [ref, size];
        }

        // picks the column count that gives the largest 16:9 tiles; "side" needs 2+ columns, "stacked" exactly 1
        function bestLayout(count, width, height, gap, arrangement) {
            let best = { width: 0, cols: 1 };
            if (count < 1) return best;
            const minCols = arrangement === "side" ? Math.min(2, count) : 1;
            const maxCols = arrangement === "stacked" ? 1 : count;
            for (let cols = minCols; cols <= maxCols; cols++) {
                const rows = Math.ceil(count / cols);
                const w = Math.min((width - gap * (cols - 1)) / cols, ((height - gap * (rows - 1)) / rows) * ASPECT);
                if (w > best.width) best = { width: w, cols };
            }
            return { width: Math.max(0, Math.floor(best.width)), cols: best.cols };
        }

        const powerIcon = style => h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", style },
            h("path", { d: "M12 3v9" }), h("path", { d: "M6.4 6.6a8 8 0 1 0 11.2 0" }));

        // one cinema bubble; subscribes to Discord's speaking state itself so only the ring re-renders, not the whole layout
        const speakingStore = BdApi.Webpack.getStore("SpeakingStore");
        function useSpeaking(userId) {
            const read = () => { try { return !!(userId && speakingStore?.isSpeaking(userId)); } catch { return false; } };
            const [speaking, setSpeaking] = React.useState(read);
            React.useEffect(() => {
                if (!speakingStore?.addChangeListener) return;
                const onChange = () => setSpeaking(read());
                onChange();
                speakingStore.addChangeListener(onChange);
                return () => speakingStore.removeChangeListener(onChange);
            }, [userId]);
            return speaking;
        }
        function Bubble({ p, d, w, name, tileProps }) {
            const speaking = useSpeaking(p.user?.id);
            // Discord's own name label inside the tile would show in the circle (the name is next to the bubble instead): hide every text
            // label inside the bubble, together with its pill wrapper. Class names are hashed, so labels are found by their text.
            const ref = React.useRef(null);
            React.useEffect(() => {
                const root = ref.current;
                if (!root) return;
                let raf = 0;
                const scrub = () => {
                    raf = 0;
                    root.querySelectorAll("*").forEach(el => {
                        if (el.childElementCount || !el.textContent.trim() || el.closest("svg, button, [role=button]") && !el.textContent.trim()) return;
                        let node = el;
                        // climb to the label's pill wrapper, but never to an element that also holds the avatar or video
                        while (node.parentElement && node.parentElement !== root && node.parentElement.textContent.trim() === el.textContent.trim() && !node.parentElement.querySelector("img, video, canvas, svg, [style*=background-image]")) node = node.parentElement;
                        node.style.setProperty("display", "none", "important");
                    });
                };
                const schedule = () => { if (!raf) raf = requestAnimationFrame(scrub); };
                const mo = new MutationObserver(schedule);
                mo.observe(root, { childList: true, subtree: true, characterData: true });
                scrub();
                return () => { mo.disconnect(); cancelAnimationFrame(raf); };
            }, [p, d]);
            // the video/avatar tile does not depend on the speaking state, so it is not rebuilt when the ring toggles
            const tile = React.useMemo(() => h("div", { className: "cl-tile", style: { width: w, height: d, left: (d - w) / 2 } }, h(Tile, { participant: p, width: w, ...tileProps })),
                [p, d, w, tileProps.channel, tileProps.inCall, tileProps.popoutType, tileProps.onClick, tileProps.onDoubleClick, tileProps.onContextMenu]);
            return h("div", { className: "cl-bubble-row" },
                h("div", { ref, className: `cl-bubble${speaking ? " cl-speaking" : ""}`, style: { width: d, height: d } }, tile),
                name && h("span", { className: `cl-bubble-name${speaking ? " cl-speaking" : ""}`, style: { fontSize: Math.round(Math.min(15, Math.max(11, d / 5))) } }, name));
        }

        const eyeIcon = off => h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", style: { display: "block" } },
            h("path", { d: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" }), h("circle", { cx: 12, cy: 12, r: 3 }), off && h("path", { d: "M3 3l18 18" }));

        // logo: a big stream tile with the participants as small circles underneath
        const logo = (size, style) => h("svg", { width: size, height: size, viewBox: "0 0 32 32", style },
            h("defs", null, h("linearGradient", { id: "cl-logo-g", x1: 0, y1: 0, x2: 1, y2: 1 }, h("stop", { offset: 0, stopColor: "#7983f5" }), h("stop", { offset: 1, stopColor: "#4752c4" }))),
            h("rect", { width: 32, height: 32, rx: 8, fill: "url(#cl-logo-g)" }),
            h("rect", { x: 5, y: 6, width: 22, height: 13, rx: 3, fill: "#fff" }),
            h("path", { d: "M14 9.5v6l5-3z", fill: "#5865f2" }),
            h("circle", { cx: 10, cy: 24.5, r: 2.8, fill: "#fff", opacity: 0.9 }),
            h("circle", { cx: 16, cy: 24.5, r: 2.8, fill: "#fff", opacity: 0.9 }),
            h("circle", { cx: 22, cy: 24.5, r: 2.8, fill: "#fff", opacity: 0.9 }));

        function Layout(props) {
            const { stripPosition, stripSize, streamScale, gap, arrangement, coverSide, coverBlur, cinema, cinemaCorner, cinemaSize, cinemaHidden } = useSettings();
            const clampTo = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Number(v) || 0));
            const sideScale = clampTo(coverSide, COVER_RANGES.coverSide) / 100;
            const blurPx = clampTo(coverBlur, COVER_RANGES.coverBlur);
            const [open, setOpen] = React.useState(false);
            const [rootRef, rootSize] = useSize();
            const [mainRef, main] = useSize();
            // Discord's call container may not shrink with the window, which would push our area (and half the stream) off screen;
            // so the root is also capped to what is left of the window below/right of its own top-left corner
            const [cap, setCap] = React.useState({});
            React.useLayoutEffect(() => {
                const measure = () => {
                    const el = rootRef.current;
                    if (!el) return;
                    const r = el.getBoundingClientRect();
                    const next = { maxHeight: Math.max(0, Math.floor(window.innerHeight - r.top)), maxWidth: Math.max(0, Math.floor(window.innerWidth - r.left)) };
                    setCap(p => p.maxHeight === next.maxHeight && p.maxWidth === next.maxWidth ? p : next);
                };
                measure();
                window.addEventListener("resize", measure);
                return () => window.removeEventListener("resize", measure);
            }, []);
            const big = props.participants.filter(isBig);
            const small = props.participants.filter(p => !isBig(p));
            const cover = arrangement === "coverflow";
            // coverflow may exceed the size that fits (up to 200%); the other layouts cannot
            const scale = Math.min(cover ? COVER_MAX_SCALE : 1, Math.max(10, streamScale) / 100);
            const fit = bestLayout(big.length, main.width, main.height, gap, arrangement);
            // coverflow shows one big tile in the middle and leaves room on both sides for the neighbours
            const coverBase = Math.floor(bestLayout(1, main.width * (big.length > 1 ? 0.72 : 1), main.height, gap, "auto").width);
            const coverWidth = Math.floor(coverBase * scale);
            const bigWidth = Math.floor(fit.width * scale);
            // the same fit as a CSS expression, so tiles follow the window instantly instead of waiting for the JS measurement
            const rows = Math.max(1, Math.ceil(big.length / fit.cols));
            const bigCss = `calc(min((100cqw - ${gap * (fit.cols - 1)}px) / ${fit.cols}, (100cqh - ${gap * (rows - 1)}px) / ${rows} * ${ASPECT}) * ${scale})`;
            // neighbour spacing: tucked half behind the centre tile, but never further out than the container allows
            // (the tilted tile's nearer edge is magnified by the perspective, so it is measured exactly)
            // the tilted tile's nearer edge is magnified by the perspective, so the scale is reduced until that (tallest) edge is exactly sideScale of the centre tile
            const sideEff = sideScale * COVER_PERSPECTIVE / (COVER_PERSPECTIVE + sideScale * coverWidth * Math.sin(COVER_TILT) / 2);
            const sideHalf = coverWidth * sideEff / 2, sideNear = sideHalf * Math.sin(COVER_TILT);
            const coverStep = Math.min(coverWidth * 0.5, Math.max(coverWidth * 0.3, (main.width / 2) * (COVER_PERSPECTIVE - sideNear) / COVER_PERSPECTIVE - sideHalf * Math.cos(COVER_TILT)));
            const [, speakTick] = React.useReducer(x => x + 1, 0);
            const overflowRef = React.useRef(false);
            React.useEffect(() => { // only re-render on speaking changes while the speaker order matters (more bubbles than fit)
                if (!speakingStore?.addChangeListener) return;
                const onChange = () => { if (overflowRef.current) speakTick(); };
                speakingStore.addChangeListener(onChange);
                return () => speakingStore.removeChangeListener(onChange);
            }, []);
            const [activeId, setActiveId] = React.useState(null);
            const activeIdx = Math.max(0, big.findIndex(p => p.id === activeId));
            const go = d => { if (big.length > 1) setActiveId(big[(activeIdx + d + big.length) % big.length].id); };
            const lastWheel = React.useRef(0);
            const onWheel = e => {
                const now = Date.now();
                if (now - lastWheel.current < 350 || Math.abs(e.deltaY) < 5) return;
                lastWheel.current = now;
                go(e.deltaY > 0 ? 1 : -1);
            };
            // the participant tiles may never take more than ~60% of the room along the strip's cross axis, nor be wider than the window
            const vertical = stripPosition === "top" || stripPosition === "bottom";
            const stripMax = rootSize.width > 0 && rootSize.height > 0
                ? Math.max(40, Math.floor(vertical ? Math.min(rootSize.height * 0.6 - gap, rootSize.width / ASPECT) : rootSize.width * 0.5 / ASPECT))
                : Infinity;
            const stripTileWidth = Math.round(Math.min(stripSize, stripMax) * ASPECT);

            const renderTile = (p, width, cssWidth = width) => h("div", { key: p.id, className: "cl-tile", style: { width: cssWidth, aspectRatio: "16 / 9" } },
                h(Tile, {
                    participant: p, channel: props.channel, inCall: props.inCall, popoutType: props.popoutType, width,
                    onClick: props.onClick, onDoubleClick: props.onDoubleClick, onContextMenu: props.onContextMenu
                }));

            // drag the bar between streams and strip to resize the strip tiles
            const onHandleDown = e => {
                e.preventDefault();
                const el = e.currentTarget;
                el.setPointerCapture(e.pointerId);
                el.classList.add("cl-drag");
                const startX = e.clientX, startY = e.clientY, start = plugin.settings.stripSize;
                const move = ev => {
                    const dx = ev.clientX - startX, dy = ev.clientY - startY;
                    let size = start;
                    if (stripPosition === "bottom") size = start - dy;
                    else if (stripPosition === "top") size = start + dy;
                    else if (stripPosition === "right") size = start - dx / ASPECT;
                    else size = start + dx / ASPECT;
                    plugin.update("stripSize", Math.round(Math.min(400, Math.max(40, size))), false);
                };
                const up = () => {
                    el.classList.remove("cl-drag");
                    el.removeEventListener("pointermove", move);
                    el.removeEventListener("pointerup", up);
                    plugin.update("stripSize", plugin.settings.stripSize);
                };
                el.addEventListener("pointermove", move);
                el.addEventListener("pointerup", up);
            };

            // drag the corner of the stream(s) to resize them (the tile is centred, so each pixel moved grows it by two)
            const onGripDown = e => {
                e.preventDefault(); e.stopPropagation();
                const el = e.currentTarget;
                el.setPointerCapture(e.pointerId);
                el.classList.add("cl-drag");
                const startX = e.clientX, startY = e.clientY, startW = cover ? coverWidth : bigWidth;
                const baseW = cover ? coverBase : fit.width, maxScale = cover ? COVER_MAX_SCALE : 1; // the other layouts cannot exceed the size that fits
                const move = ev => {
                    const w = startW + (ev.clientX - startX) + (ev.clientY - startY) * ASPECT;
                    plugin.update("streamScale", Math.round(Math.min(maxScale * 100, Math.max(20, w / baseW * 100))), false);
                };
                const up = () => {
                    el.classList.remove("cl-drag");
                    el.removeEventListener("pointermove", move);
                    el.removeEventListener("pointerup", up);
                    plugin.update("streamScale", plugin.settings.streamScale);
                };
                el.addEventListener("pointermove", move);
                el.addEventListener("pointerup", up);
            };

            const slider = (id, label, min, max, unit) => h("label", { key: id },
                h("div", { className: "cl-row" }, h("span", null, label), h("b", null, `${plugin.settings[id]}${unit}`)),
                h("input", { type: "range", min, max, value: plugin.settings[id], onChange: e => plugin.update(id, Number(e.target.value)) }));
            const seg = (id, current, options) => h("div", { key: id, className: "cl-seg" }, options.map(([v, t]) =>
                h("button", { key: v, className: current === v ? "cl-sel" : "", onClick: () => plugin.update(id, v) }, t)));
            // icon picker: a miniature screen with the participants drawn where they will be (bar = strip, circle = bubble)
            const mark = (kind, v) => {
                const bar = { bottom: [3, 15, 22, 5], top: [3, 4, 22, 5], left: [3, 4, 6, 16], right: [19, 4, 6, 16] }[v];
                const dot = { tl: [8, 9], tr: [22, 9], bl: [8, 19], br: [22, 19] }[v];
                return h("svg", { width: 28, height: 24, viewBox: "0 0 28 24", fill: "none" },
                    h("rect", { x: 1.5, y: 1.5, width: 25, height: 21, rx: 3, stroke: "currentColor", strokeWidth: 1.5 }),
                    kind === "bar" ? h("rect", { x: bar[0] + 0.5, y: bar[1] + 0.5, width: bar[2] - 1, height: bar[3] - 1, rx: 1.5, fill: "currentColor" }) : h("circle", { cx: dot[0] - 1, cy: dot[1] + 0.5, r: 3.5, fill: "currentColor" }));
            };
            // arrangement icons: miniatures of how the streams are laid out
            const arrIcon = v => {
                const r = (x, y, w, hh, extra) => h("rect", { x, y, width: w, height: hh, rx: 1.5, fill: "currentColor", ...extra });
                const parts = {
                    auto: [h("path", { key: 1, d: "M14 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z", fill: "currentColor" }), h("path", { key: 2, d: "M22 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z", fill: "currentColor" })],
                    side: [r(3, 6, 10, 12, { key: 1 }), r(15, 6, 10, 12, { key: 2 })],
                    stacked: [r(6, 3, 16, 8, { key: 1 }), r(6, 13, 16, 8, { key: 2 })],
                    coverflow: [r(9, 5, 10, 14, { key: 1 }), h("path", { key: 2, d: "M2.5 8.5l4.5 1.8v3.4l-4.5 1.8z", fill: "currentColor", opacity: 0.7 }), h("path", { key: 3, d: "M25.5 8.5L21 10.3v3.4l4.5 1.8z", fill: "currentColor", opacity: 0.7 })]
                }[v];
                return h("svg", { width: 28, height: 24, viewBox: "0 0 28 24", fill: "none" }, parts);
            };
            const icons = (id, current, kind, options) => h("div", { key: id, className: "cl-icons" }, options.map(([v, t]) =>
                h("button", { key: v, title: t, className: current === v ? "cl-sel" : "", onClick: () => plugin.update(id, v) }, mark(kind, v))));
            const sec = t => h("div", { className: "cl-sec", lang: "en" }, t) // lang=en: with Discord in Turkish, uppercase i becomes a dotted İ;
            const resetAll = () => { Object.assign(plugin.settings, DEFAULTS); plugin.update("gap", DEFAULTS.gap); };

            // cinema bubbles: when they do not fit in one column the last slot becomes "+N" (click to show all) and the speakers are moved to the front
            const bubbleD = Math.round(clampTo(cinemaSize, [32, 160]));
            const [expanded, setExpanded] = React.useState(false);
            const bubbleCap = Math.max(1, Math.floor((main.height - 16 - 36 + 8) / (bubbleD + 8)));
            const overflowing = cinema && !expanded && main.height > 0 && small.length > bubbleCap;
            overflowRef.current = overflowing;
            const isSpeaking = p => { try { return !!speakingStore?.isSpeaking(p.user?.id); } catch { return false; } };
            const ordered = overflowing ? small.map((p, i) => ({ p, i, s: isSpeaking(p) })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.p) : small;
            const shownBubbles = overflowing ? ordered.slice(0, Math.max(0, bubbleCap - 1)) : small;
            const hiddenCount = overflowing ? small.length - shownBubbles.length : 0;

            const panel = open && h("div", { className: "cl-panel", onMouseDown: e => e.stopPropagation(), onClick: e => e.stopPropagation(), onDoubleClick: e => e.stopPropagation() },
                h("div", { className: "cl-panel-head" }, "CallLayout"),
                sec("Arrangement"),
                h("div", { key: "arrangement", className: "cl-icons" }, [["auto", "Auto"], ["side", "Side by side"], ["stacked", "Stacked"], ["coverflow", "3D Coverflow"]].map(([v, t]) =>
                    h("button", { key: v, title: t, className: arrangement === v ? "cl-sel" : "", onClick: () => plugin.update("arrangement", v) }, arrIcon(v)))),
                sec("Streams"),
                slider("streamScale", arrangement === "coverflow" ? "Centre stream size" : "Stream size", 20, arrangement === "coverflow" ? COVER_MAX_SCALE * 100 : 100, "%"),
                slider("gap", "Spacing", 0, 32, "px"),
                arrangement === "coverflow" && sec("Coverflow"),
                arrangement === "coverflow" && slider("coverSide", "Side tile size", COVER_RANGES.coverSide[0], COVER_RANGES.coverSide[1], "%"),
                arrangement === "coverflow" && slider("coverBlur", "Side blur", COVER_RANGES.coverBlur[0], COVER_RANGES.coverBlur[1], "px"),
                !cinema && sec("Participants"),
                !cinema && icons("stripPosition", stripPosition, "bar", [["bottom", "Bottom"], ["top", "Top"], ["left", "Left"], ["right", "Right"]]),
                !cinema && slider("stripSize", "Tile size", 40, 400, "px"),
                h("div", { className: "cl-sec cl-sec-switch", lang: "en" }, "Cinema mode",
                    h("button", { className: `cl-switch${cinema ? " cl-on" : ""}`, role: "switch", "aria-checked": cinema, onClick: () => plugin.update("cinema", !cinema) }, h("i"))),
                cinema && icons("cinemaCorner", cinemaCorner, "dot", [["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]]),
                cinema && slider("cinemaSize", "Bubble size", 32, 160, "px"),
                cinema && h("div", { key: "hide", className: "cl-switch-row" }, "Hide bubbles",
                    h("button", { className: `cl-switch${cinemaHidden ? " cl-on" : ""}`, role: "switch", "aria-checked": cinemaHidden, onClick: () => plugin.update("cinemaHidden", !cinemaHidden) }, h("i"))),
                h("button", { className: "cl-btn cl-reset", onClick: resetAll }, "Reset to defaults"));

            return h("div", { className: `cl-root cl-pos-${stripPosition}`, style: { gap, ...cap }, ref: rootRef },
                h("button", { className: "cl-bypass", title: "Turn CallLayout off (show Discord's default grid)", onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); plugin.update("bypass", true); } },
                    powerIcon({ display: "block", margin: "0 auto" })),
                h("button", { className: `cl-gear${open ? " cl-on" : ""}`, title: "Call layout sizes", onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); setOpen(o => !o); } }, "⚙"),
                panel,
                h("div", { className: "cl-main", ref: mainRef },
                    cinema && small.length > 0 && h("div", { className: `cl-cinema cl-cinema-${cinemaCorner}` },
                        h("button", { className: "cl-eye", title: cinemaHidden ? "Show participants" : "Hide participants", onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); plugin.update("cinemaHidden", !cinemaHidden); } }, eyeIcon(cinemaHidden)),
                        !cinemaHidden && shownBubbles.map(p => {
                            const name = p.userNick || p.user?.globalName || p.user?.username || "";
                            return h(Bubble, { key: p.id, p, d: bubbleD, w: Math.round(bubbleD * ASPECT), name, tileProps: { channel: props.channel, inCall: props.inCall, popoutType: props.popoutType, onClick: props.onClick, onDoubleClick: props.onDoubleClick, onContextMenu: props.onContextMenu } });
                        }),
                        !cinemaHidden && (hiddenCount > 0 || expanded) && h("button", {
                            className: "cl-bubble cl-more", style: { width: bubbleD, height: bubbleD, fontSize: Math.round(Math.max(11, bubbleD / 3.2)) },
                            title: expanded ? "Show fewer" : `${hiddenCount} more participants`, onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); setExpanded(x => !x); }
                        }, expanded ? "−" : `+${hiddenCount}`)),
                    cover
                        ? h("div", { className: "cl-coverflow", onWheel },
                            coverWidth > 0 && big.map((p, i) => {
                                const o = i - activeIdx, a = Math.abs(o);
                                return h("div", {
                                    key: p.id, className: "cl-tile cl-cf-item",
                                    style: {
                                        width: coverWidth, aspectRatio: "16 / 9", marginLeft: -coverWidth / 2, marginTop: -coverWidth / ASPECT / 2,
                                        transform: `translateX(${Math.sign(o) * (a === 0 ? 0 : coverStep * (1 + (a - 1) * 0.5))}px) rotateY(${o === 0 ? 0 : (o > 0 ? -38 : 38)}deg) scale(${o === 0 ? 1 : sideEff})`,
                                        opacity: a > 3 ? 0 : 1 - a * 0.18, filter: a === 0 || blurPx === 0 ? "none" : `blur(${blurPx + (a - 1)}px)`, zIndex: 100 - a, pointerEvents: a > 3 ? "none" : "auto"
                                    }
                                },
                                    h(Tile, {
                                        participant: p, channel: props.channel, inCall: props.inCall, popoutType: props.popoutType, width: coverWidth,
                                        onClick: o === 0 ? props.onClick : undefined, onDoubleClick: o === 0 ? props.onDoubleClick : undefined, onContextMenu: props.onContextMenu
                                    }),
                                    o !== 0 && h("div", { className: "cl-cf-cover", onClick: () => setActiveId(p.id) }));
                            }),
                            coverWidth > 0 && h("div", {
                                className: "cl-cf-grip", title: "Drag to resize the centre stream", onPointerDown: onGripDown,
                                // sits on the centre tile's bottom-right corner, kept inside the container so it stays reachable when the tile overflows
                                style: {
                                    left: Math.min(main.width - 30, main.width / 2 + coverWidth / 2 - 30),
                                    top: Math.min(main.height - 30, main.height / 2 + coverWidth / ASPECT / 2 - 30)
                                }
                            }),
                            big.length > 1 && h("button", { className: "cl-cf-nav cl-cf-prev", onClick: () => go(-1) }, "‹"),
                            big.length > 1 && h("button", { className: "cl-cf-nav cl-cf-next", onClick: () => go(1) }, "›"))
                        : [h("div", { key: "streams", className: "cl-streams", style: { gap, gridTemplateColumns: `repeat(${fit.cols}, ${bigCss})` } }, bigWidth > 0 && big.map(p => renderTile(p, bigWidth, bigCss))),
                            bigWidth > 0 && h("div", {
                                key: "grip", className: "cl-cf-grip", title: "Drag to resize the streams", onPointerDown: onGripDown,
                                // on the bottom-right corner of the whole stream block (centred in the area)
                                style: {
                                    left: Math.min(main.width - 30, main.width / 2 + (fit.cols * bigWidth + gap * (fit.cols - 1)) / 2 - 30),
                                    top: Math.min(main.height - 30, main.height / 2 + (rows * bigWidth / ASPECT + gap * (rows - 1)) / 2 - 30)
                                }
                            })]),
                !cinema && small.length > 0 && h("div", { className: "cl-handle", onPointerDown: onHandleDown }),
                !cinema && small.length > 0 && h("div", { className: "cl-strip", style: { gap } }, small.map(p => renderTile(p, stripTileWidth))));
        }

        // falls back to the original grid if our layout throws
        class Boundary extends React.Component {
            constructor(p) { super(p); this.state = { failed: false }; }
            static getDerivedStateFromError() { return { failed: true }; }
            componentDidCatch(e) { log(TAG, "ERROR", "layout crashed, using default", e); }
            render() { return this.state.failed ? h(Original, this.props) : h(Layout, this.props); }
        }

        let lastKey = "";
        function Wrapper(props) {
            useSettings(); // re-render when a setting changes, so e.g. the Enabled switch applies immediately
            let handle = false, bypassed = false;
            try {
                const eligible = !!(plugin.settings.enabled && props.inCall && props.participants?.some(isBig));
                handle = eligible && !plugin.settings.bypass;
                bypassed = eligible && plugin.settings.bypass;
                const key = `${handle}|${props.participants?.map(p => p.type).join(",")}`;
                if (key !== lastKey) { lastKey = key; debug(TAG, "handle:", handle, "types:", props.participants?.map(p => p.type)); }
            } catch (e) { log(TAG, "ERROR", e); }
            // dev only: `BdApi.Plugins.get("CallLayout").instance.debugDup = 2` shows extra copies of the first stream (never saved)
            if (handle && plugin.debugDup) { const first = props.participants.find(isBig); props = { ...props, participants: [...props.participants, ...Array.from({ length: plugin.debugDup }, (_, i) => ({ ...first, id: first.id + "#dup" + i }))] }; }
            if (bypassed) return h(React.Fragment, null, h(Original, props), h("button", { className: "cl-bypass cl-bypass-float", style: { opacity: 1 }, title: "Back to CallLayout", onClick: () => plugin.update("bypass", false) }, logo(24, { display: "block", borderRadius: 6 })));
            return handle ? h(Boundary, props) : h(Original, props);
        }
        Wrapper.displayName = "CallLayoutGrid";

        try {
            Object.defineProperty(grid.mod, grid.key, { configurable: true, enumerable: true, value: Wrapper, writable: true });
            // Discord only picks up the swapped component on its next render; a resize event makes it render now
            const rerender = () => setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
            this.restore = () => { Object.defineProperty(grid.mod, grid.key, desc); rerender(); };
            debug(TAG, "patched OK");
            rerender();
        } catch (e) {
            log(TAG, "ERROR", "could not redefine export", e);
        }
    }
};
