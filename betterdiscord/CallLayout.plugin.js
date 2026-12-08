/**
 * @name CallLayout
 * @author justbora
 * @license MIT
 * @version 0.2.4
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
.cl-bypass-float { display:flex; align-items:center; gap:6px; width:auto; padding:0 12px; position:fixed; top:64px; right:16px; z-index:1000; }
.cl-panel { position:absolute; top:98px; right:12px; z-index:20; width:290px; max-height:calc(100% - 120px); overflow:auto; scrollbar-width:thin; padding:14px; border-radius:14px; border:1px solid rgba(255,255,255,.08); background:rgba(30,31,34,.92); backdrop-filter:blur(14px); color:#dbdee1; font-size:13px; box-shadow:0 8px 32px rgba(0,0,0,.55); }
.cl-panel-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:4px; font-size:15px; font-weight:700; color:#fff; }
.cl-sec { margin:14px 0 6px; font-size:11px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:#949ba4; }
.cl-panel label { display:block; margin-top:10px; }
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
.cl-coverflow:hover .cl-cf-grip, .cl-cf-grip.cl-drag { opacity:.9; }
.cl-cf-prev { left:8px; } .cl-cf-next { right:8px; }
.cl-tile { position:relative; display:flex; }
.cl-tile > * { width:100%; height:100%; }
`;


// participant types in the call grid: 0 = stream, 2 = user (anything else, e.g. activities, is shown large too)
const isBig = p => p.type !== 2;

// coverflow geometry (kept in one place so the spacing maths matches the CSS transforms)
const COVER_PERSPECTIVE = 1800, COVER_TILT = 38 * Math.PI / 180, COVER_MAX_SCALE = 2, COVER_RANGES = { coverSide: [20, 100], coverBlur: [0, 12] }; // user-adjustable coverflow settings (min, max)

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
        this.settings = { enabled: true, bypass: false, stripPosition: "bottom", arrangement: "auto", stripSize: 130, streamScale: 100, gap: 8, coverSide: 50, coverBlur: 3, ...BdApi.Data.load(NAME, "settings") };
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
                { type: "slider", id: "gap", name: "Spacing between tiles (px)", min: 0, max: 32, markers: [0, 8, 16, 24, 32], value: s.gap }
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

        function Layout(props) {
            const { stripPosition, stripSize, streamScale, gap, arrangement, coverSide, coverBlur } = useSettings();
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

            // drag the corner of the centre stream to resize it (the tile is centred, so each pixel moved grows it by two)
            const onGripDown = e => {
                e.preventDefault(); e.stopPropagation();
                const el = e.currentTarget;
                el.setPointerCapture(e.pointerId);
                el.classList.add("cl-drag");
                const startX = e.clientX, startY = e.clientY, startW = coverWidth;
                const move = ev => {
                    const w = startW + (ev.clientX - startX) + (ev.clientY - startY) * ASPECT;
                    plugin.update("streamScale", Math.round(Math.min(COVER_MAX_SCALE * 100, Math.max(20, w / coverBase * 100))), false);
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
            const seg = (id, current, options) => h("div", { className: "cl-seg" }, options.map(([v, t]) =>
                h("button", { key: v, className: current === v ? "cl-sel" : "", onClick: () => plugin.update(id, v) }, t)));
            const sec = t => h("div", { className: "cl-sec", lang: "en" }, t) // lang=en: with Discord in Turkish, uppercase i becomes a dotted İ;
            const defaults = { stripPosition: "bottom", arrangement: "auto", stripSize: 130, streamScale: 100, gap: 8, coverSide: 50, coverBlur: 3 };

            const panel = open && h("div", { className: "cl-panel", onMouseDown: e => e.stopPropagation(), onClick: e => e.stopPropagation(), onDoubleClick: e => e.stopPropagation() },
                h("div", { className: "cl-panel-head" }, "CallLayout",
                    h("button", { className: "cl-btn", title: "Show Discord's default grid", onClick: () => plugin.update("bypass", true) }, "Bypass")),
                sec("Arrangement"),
                seg("arrangement", arrangement, [["auto", "Auto"], ["side", "Side by side"], ["stacked", "Stacked"], ["coverflow", "3D Coverflow"]]),
                sec("Participants"),
                seg("stripPosition", stripPosition, [["bottom", "Bottom"], ["top", "Top"], ["left", "Left"], ["right", "Right"]]),
                slider("stripSize", "Tile size", 40, 400, "px"),
                sec("Streams"),
                slider("streamScale", arrangement === "coverflow" ? "Centre stream size" : "Stream size", 20, arrangement === "coverflow" ? COVER_MAX_SCALE * 100 : 100, "%"),
                slider("gap", "Spacing", 0, 32, "px"),
                arrangement === "coverflow" && sec("Coverflow"),
                arrangement === "coverflow" && slider("coverSide", "Side tile size", COVER_RANGES.coverSide[0], COVER_RANGES.coverSide[1], "%"),
                arrangement === "coverflow" && slider("coverBlur", "Side blur", COVER_RANGES.coverBlur[0], COVER_RANGES.coverBlur[1], "px"),
                h("button", { className: "cl-btn cl-reset", onClick: () => { Object.entries(defaults).forEach(([k, v]) => plugin.settings[k] = v); plugin.update("gap", defaults.gap); } }, "Reset to defaults"));

            return h("div", { className: `cl-root cl-pos-${stripPosition}`, style: { gap, ...cap }, ref: rootRef },
                h("button", { className: "cl-bypass", title: "Turn CallLayout off (show Discord's default grid)", onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); plugin.update("bypass", true); } },
                    powerIcon({ display: "block", margin: "0 auto" })),
                h("button", { className: `cl-gear${open ? " cl-on" : ""}`, title: "Call layout sizes", onMouseDown: e => e.stopPropagation(), onClick: e => { e.stopPropagation(); setOpen(o => !o); } }, "⚙"),
                panel,
                h("div", { className: "cl-main", ref: mainRef },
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
                        : h("div", { className: "cl-streams", style: { gap, gridTemplateColumns: `repeat(${fit.cols}, ${bigCss})` } }, bigWidth > 0 && big.map(p => renderTile(p, bigWidth, bigCss)))),
                small.length > 0 && h("div", { className: "cl-handle", onPointerDown: onHandleDown }),
                small.length > 0 && h("div", { className: "cl-strip", style: { gap } }, small.map(p => renderTile(p, stripTileWidth))));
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
            if (bypassed) return h(React.Fragment, null, h(Original, props), h("button", { className: "cl-bypass cl-bypass-float", style: { opacity: 1 }, title: "Back to CallLayout", onClick: () => plugin.update("bypass", false) }, powerIcon({ flex: "none" }), "CallLayout"));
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
