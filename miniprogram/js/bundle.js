(function () {
    "use strict";

    const GAME_WIDTH = 750;
    const GAME_HEIGHT = 1624;
    const TOTAL_LEVELS = 100;
    const VERSION = "V1.0.3";
    const DEFAULT_BOARD_SIZE = 620;
    const CUSTOM_BASE_GRID = 24;
    const CUSTOM_MIN_CELL_SIZE = DEFAULT_BOARD_SIZE / CUSTOM_BASE_GRID;
    const CUSTOM_CAMPAIGN_MAX_LEVELS = 200;
    const MIN_BOARD_SCALE = 0.2;
    const MAX_BOARD_SCALE = 1.36;
    const BOARD_SCALE_STEPS = [0.2, 0.32, 0.46, 0.62, 0.8, 1, 1.18, 1.36];
    const STORAGE_KEY = "arrow-turn-save-v1";
    const TODAY_KEY = () => {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${now.getFullYear()}-${month}-${day}`;
    };

    const COLORS = {
        bg: "#b8d1f6",
        bgDeep: "#8eb8f0",
        panel: "#ffffff",
        panelBlue: "#dce9ff",
        ink: "#1a2342",
        inkSoft: "#536a98",
        accent: "#ffd15b",
        accentDeep: "#f1983a",
        primary: "#5da2ff",
        primaryDeep: "#346fdb",
        success: "#59ca79",
        danger: "#ff6d7a",
        hintGlow: "#ffd6dc",
        hintInk: "#ff4d67",
        shadow: "#8ba7d6",
        overlay: "rgba(17,25,46,0.45)"
    };

    const SIGNIN_REWARDS = [
        { type: "coins", amount: 50, label: "金币 x50" },
        { type: "hint", amount: 1, label: "提示 x1" },
        { type: "energy", amount: 2, label: "体力 x2" },
        { type: "helper", amount: 1, label: "辅助线 x1" },
        { type: "coins", amount: 80, label: "金币 x80" },
        { type: "heart", amount: 1, label: "红心 x1" },
        { type: "skin", amount: 1, skinId: "apple", label: "苹果蛇皮肤" }
    ];

    const SKINS = [
        {
            id: "classic",
            name: "基础黑白",
            color: "#151d3b",
            highlight: "#27335e",
            glow: "#97a7ce",
            price: 0,
            unlock: "default"
        },
        {
            id: "snake",
            name: "贪吃蛇",
            color: "#2b8b55",
            highlight: "#42b86f",
            glow: "#b0efc7",
            price: 120,
            unlock: "coins"
        },
        {
            id: "yarn",
            name: "毛线箭头",
            color: "#af5b94",
            highlight: "#db7fbd",
            glow: "#f2d0e8",
            price: 160,
            unlock: "coins"
        },
        {
            id: "apple",
            name: "苹果蛇",
            color: "#e15b4f",
            highlight: "#f28d73",
            glow: "#ffd9d2",
            price: 220,
            unlock: "signin"
        },
        {
            id: "mini_snake",
            name: "小绿蛇",
            color: "#4cae62",
            highlight: "#7bd889",
            glow: "#d8f7df",
            price: 260,
            unlock: "coins"
        }
    ];

    const MINI_SNAKE_PALETTE = [
        { color: "#4cae62", highlight: "#7bd889", glow: "#d8f7df" },
        { color: "#53a8ff", highlight: "#8bc8ff", glow: "#ddecff" },
        { color: "#f6a54a", highlight: "#ffd08a", glow: "#fff0d8" },
        { color: "#ea6c8d", highlight: "#f7a4bf", glow: "#ffe0ea" },
        { color: "#8f7cff", highlight: "#b5a7ff", glow: "#e9e4ff" },
        { color: "#3fc7b1", highlight: "#7fe7d4", glow: "#d9fff7" }
    ];

    const DAILY_TASKS = [
        { id: "clear1", label: "通过 1 关", reward: { type: "coins", amount: 30 } },
        { id: "combo8", label: "打出 8 连击", reward: { type: "hint", amount: 1 } },
        { id: "useHint", label: "使用 1 次提示", reward: { type: "coins", amount: 20 } }
    ];

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function randomInt(rng, min, max) {
        return Math.floor(rng.next() * (max - min + 1)) + min;
    }

    function shuffle(array, rng) {
        for (let i = array.length - 1; i > 0; i -= 1) {
            const j = randomInt(rng, 0, i);
            const temp = array[i];
            array[i] = array[j];
            array[j] = temp;
        }
        return array;
    }

    function deepCopy(data) {
        return JSON.parse(JSON.stringify(data));
    }

    function formatTime(totalSeconds) {
        const seconds = Math.max(0, totalSeconds | 0);
        const minutes = Math.floor(seconds / 60);
        const remain = seconds % 60;
        return `${String(minutes).padStart(2, "0")}:${String(remain).padStart(2, "0")}`;
    }

    function getProgressionVersion(state) {
        return state && typeof state.progressionVersion === "number" ? state.progressionVersion : 0;
    }

    function getSkinById(id) {
        return SKINS.find((skin) => skin.id === id) || SKINS[0];
    }

    function edgeKey(a, b) {
        if (a.x === b.x) {
            const top = Math.min(a.y, b.y);
            return `v:${a.x}:${top}`;
        }
        const left = Math.min(a.x, b.x);
        return `h:${left}:${a.y}`;
    }

    function pointInCircle(x, y, center, radius) {
        const dx = x - center.x;
        const dy = y - center.y;
        return dx * dx + dy * dy <= radius * radius;
    }

    function pointInSquare(x, y, center, halfSize) {
        return Math.abs(x - center.x) <= halfSize && Math.abs(y - center.y) <= halfSize;
    }

    function distanceToSegment(px, py, ax, ay, bx, by) {
        const abx = bx - ax;
        const aby = by - ay;
        const apx = px - ax;
        const apy = py - ay;
        const ab2 = abx * abx + aby * aby;
        const t = ab2 === 0 ? 0 : clamp((apx * abx + apy * aby) / ab2, 0, 1);
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dx = px - cx;
        const dy = py - cy;
        return Math.sqrt(dx * dx + dy * dy);
    }

    function samplePolyline(points, spacing) {
        if (!points || points.length === 0) {
            return [];
        }
        const samples = [{
            x: points[0].x,
            y: points[0].y
        }];
        for (let i = 0; i < points.length - 1; i += 1) {
            const start = points[i];
            const end = points[i + 1];
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const count = Math.max(1, Math.ceil(len / spacing));
            for (let j = 1; j <= count; j += 1) {
                const t = j / count;
                samples.push({
                    x: lerp(start.x, end.x, t),
                    y: lerp(start.y, end.y, t)
                });
            }
        }
        return samples;
    }

    function buildSmoothPolyline(points, cornerRadius, curveSegments) {
        if (!points || points.length <= 2) {
            return points ? points.slice() : [];
        }
        const smooth = [{
            x: points[0].x,
            y: points[0].y
        }];
        for (let i = 1; i < points.length - 1; i += 1) {
            const prev = points[i - 1];
            const curr = points[i];
            const next = points[i + 1];
            const inX = curr.x - prev.x;
            const inY = curr.y - prev.y;
            const outX = next.x - curr.x;
            const outY = next.y - curr.y;
            const inLen = Math.sqrt(inX * inX + inY * inY) || 1;
            const outLen = Math.sqrt(outX * outX + outY * outY) || 1;
            const inDir = { x: inX / inLen, y: inY / inLen };
            const outDir = { x: outX / outLen, y: outY / outLen };
            const dot = inDir.x * outDir.x + inDir.y * outDir.y;
            if (Math.abs(dot) > 0.98) {
                smooth.push({ x: curr.x, y: curr.y });
                continue;
            }
            const cut = Math.min(cornerRadius, inLen * 0.48, outLen * 0.48);
            const enter = {
                x: curr.x - inDir.x * cut,
                y: curr.y - inDir.y * cut
            };
            const leave = {
                x: curr.x + outDir.x * cut,
                y: curr.y + outDir.y * cut
            };
            smooth.push(enter);
            for (let seg = 1; seg <= curveSegments; seg += 1) {
                const t = seg / curveSegments;
                const oneMinusT = 1 - t;
                smooth.push({
                    x: oneMinusT * oneMinusT * enter.x + 2 * oneMinusT * t * curr.x + t * t * leave.x,
                    y: oneMinusT * oneMinusT * enter.y + 2 * oneMinusT * t * curr.y + t * t * leave.y
                });
            }
        }
        smooth.push({
            x: points[points.length - 1].x,
            y: points[points.length - 1].y
        });
        return smooth;
    }

    function drawArrowAt(graphics, from, to, size, color) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        if (len < size * 1.4) {
            return;
        }
        const ux = dx / len;
        const uy = dy / len;
        const tip = {
            x: lerp(from.x, to.x, 0.68),
            y: lerp(from.y, to.y, 0.68)
        };
        const left = {
            x: tip.x - ux * size - uy * size * 0.72,
            y: tip.y - uy * size + ux * size * 0.72
        };
        const right = {
            x: tip.x - ux * size + uy * size * 0.72,
            y: tip.y - uy * size - ux * size * 0.72
        };
        graphics.drawPoly(0, 0, [tip.x, tip.y, left.x, left.y, right.x, right.y], color);
    }

    function drawSnakePolyline(graphics, samples, width, skin, cellSize) {
        if (!samples || samples.length < 2) {
            return;
        }
        const bodyColor = skin.color;
        const bellyColor = skin.highlight;
        const outlineColor = "#215b31";
        const shadowWidth = width + Math.max(6, cellSize * 0.16);
        for (let i = 0; i < samples.length - 1; i += 1) {
            graphics.drawLine(samples[i].x, samples[i].y, samples[i + 1].x, samples[i + 1].y, outlineColor, shadowWidth);
        }
        const spacing = Math.max(width * 0.92, cellSize * 0.28);
        const segmentRadius = Math.max(width * 0.6, cellSize * 0.12);
        for (let i = 0; i < samples.length; i += 1) {
            const sample = samples[i];
            graphics.drawCircle(sample.x, sample.y, segmentRadius, bodyColor);
            if (i % 2 === 0) {
                graphics.drawCircle(sample.x, sample.y + segmentRadius * 0.15, segmentRadius * 0.5, bellyColor);
            }
            i += Math.max(0, Math.round(spacing / Math.max(1, spacing)) - 1);
        }
    }

    function drawSnakeHead(graphics, last, prev, width, skin, cellSize) {
        const dx = last.x - prev.x;
        const dy = last.y - prev.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;
        const headRadius = Math.max(width * 1.05, cellSize * 0.18);
        graphics.drawCircle(last.x, last.y, headRadius + Math.max(2, cellSize * 0.04), "#215b31");
        graphics.drawCircle(last.x, last.y, headRadius, skin.color);
        const eyeOffset = headRadius * 0.48;
        const eyeForward = headRadius * 0.2;
        const eyeRadius = Math.max(2.5, headRadius * 0.18);
        const leftEye = {
            x: last.x + px * eyeOffset + ux * eyeForward,
            y: last.y + py * eyeOffset + uy * eyeForward
        };
        const rightEye = {
            x: last.x - px * eyeOffset + ux * eyeForward,
            y: last.y - py * eyeOffset + uy * eyeForward
        };
        graphics.drawCircle(leftEye.x, leftEye.y, eyeRadius, "#ffffff");
        graphics.drawCircle(rightEye.x, rightEye.y, eyeRadius, "#ffffff");
        graphics.drawCircle(leftEye.x + ux * eyeRadius * 0.25, leftEye.y + uy * eyeRadius * 0.25, eyeRadius * 0.45, "#17301f");
        graphics.drawCircle(rightEye.x + ux * eyeRadius * 0.25, rightEye.y + uy * eyeRadius * 0.25, eyeRadius * 0.45, "#17301f");
    }

    function getMiniSnakeSkin(path, skin) {
        if (!path) {
            return skin;
        }
        if (!path.miniSnakeSkin) {
            const head = path.points && path.points.length ? path.points[path.points.length - 1] : { x: 0, y: 0 };
            const hash = ((path.id || 0) * 131 + head.x * 17 + head.y * 31 + (path.points ? path.points.length : 0) * 19) >>> 0;
            const palette = MINI_SNAKE_PALETTE[hash % MINI_SNAKE_PALETTE.length];
            path.miniSnakeSkin = Object.assign({}, skin, palette);
        }
        return path.miniSnakeSkin;
    }

    function drawArrowsOnPolyline(graphics, samples, interval, size, color) {
        if (!samples || samples.length < 2) {
            return;
        }
        let acc = 0;
        for (let i = 1; i < samples.length; i += 1) {
            const dx = samples[i].x - samples[i - 1].x;
            const dy = samples[i].y - samples[i - 1].y;
            const len = Math.sqrt(dx * dx + dy * dy);
            acc += len;
            if (acc >= interval) {
                drawArrowAt(graphics, samples[i - 1], samples[i], size, color);
                acc = 0;
            }
        }
    }

    function easeInOutSine(t) {
        return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    class RNG {
        constructor(seed) {
            this.seed = seed >>> 0;
        }

        next() {
            this.seed = (1664525 * this.seed + 1013904223) >>> 0;
            return this.seed / 4294967296;
        }
    }

    class StorageModel {
        constructor() {
            this.state = this.load();
        }

        defaults() {
            return {
                energy: 5,
                maxEnergy: 5,
                coins: 150,
                hearts: 3,
                currentLevel: 1,
                maxUnlockedLevel: TOTAL_LEVELS,
                progressionVersion: 2,
                winStreak: 5,
                monthlyProgress: 0,
                monthlyTarget: 12,
                selectedSkin: "classic",
                skins: {
                    classic: true,
                    snake: false,
                    yarn: false,
                    apple: false
                },
                items: {
                    hint: 3,
                    helper: 1
                },
                lastSigninDate: "",
                signinCount: 0,
                daily: {
                    date: "",
                    clear1Done: false,
                    clear1Claimed: false,
                    combo8Done: false,
                    combo8Claimed: false,
                    useHintDone: false,
                    useHintClaimed: false
                },
                pvpUnlocked: false
            };
        }

        load() {
            let text = "";
            try {
                text = Laya.LocalStorage.getItem(STORAGE_KEY) || "";
            } catch (error) {
                text = "";
            }
            const defaults = this.defaults();
            if (!text) {
                return defaults;
            }
            try {
                const state = Object.assign(defaults, JSON.parse(text));
                if (getProgressionVersion(state) < 2) {
                    state.currentLevel = 1;
                    state.maxUnlockedLevel = TOTAL_LEVELS;
                    state.progressionVersion = 2;
                }
                state.currentLevel = clamp(state.currentLevel || 1, 1, TOTAL_LEVELS);
                state.maxUnlockedLevel = TOTAL_LEVELS;
                return state;
            } catch (error) {
                return defaults;
            }
        }

        save() {
            try {
                Laya.LocalStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
            } catch (error) {
                console.warn("save failed", error);
            }
        }

        ensureDailyState() {
            const today = TODAY_KEY();
            if (this.state.daily.date !== today) {
                this.state.daily = {
                    date: today,
                    clear1Done: false,
                    clear1Claimed: false,
                    combo8Done: false,
                    combo8Claimed: false,
                    useHintDone: false,
                    useHintClaimed: false
                };
                this.save();
            }
        }

        canStartLevel() {
            return true;
        }

        consumeEnergy() {
            return true;
        }

        grantReward(reward) {
            if (!reward) {
                return;
            }
            if (reward.type === "coins") {
                this.state.coins += reward.amount;
            } else if (reward.type === "hint") {
                this.state.items.hint += reward.amount;
            } else if (reward.type === "helper") {
                this.state.items.helper += reward.amount;
            } else if (reward.type === "energy") {
                this.state.energy = clamp(this.state.energy + reward.amount, 0, this.state.maxEnergy);
            } else if (reward.type === "heart") {
                this.state.hearts = clamp(this.state.hearts + reward.amount, 1, 5);
            } else if (reward.type === "skin" && reward.skinId) {
                this.state.skins[reward.skinId] = true;
            }
            this.save();
        }

        canClaimSignin() {
            return this.state.lastSigninDate !== TODAY_KEY();
        }

        claimSignin() {
            if (!this.canClaimSignin()) {
                return null;
            }
            const rewardIndex = Math.min(this.state.signinCount, SIGNIN_REWARDS.length - 1);
            const reward = deepCopy(SIGNIN_REWARDS[rewardIndex]);
            this.state.lastSigninDate = TODAY_KEY();
            this.state.signinCount += 1;
            this.grantReward(reward);
            this.save();
            return reward;
        }

        unlockSkin(skinId) {
            const skin = getSkinById(skinId);
            if (this.state.skins[skinId]) {
                this.state.selectedSkin = skinId;
                this.save();
                return { ok: true, selected: true };
            }
            if (skin.unlock === "coins" && this.state.coins >= skin.price) {
                this.state.coins -= skin.price;
                this.state.skins[skinId] = true;
                this.state.selectedSkin = skinId;
                this.save();
                return { ok: true, unlocked: true };
            }
            return { ok: false, needCoins: skin.price - this.state.coins };
        }

        useHint() {
            this.state.daily.useHintDone = true;
            this.save();
            return true;
        }

        useHelper() {
            this.save();
            return true;
        }

        markLevelComplete(level, bestCombo) {
            this.ensureDailyState();
            this.state.currentLevel = clamp(Math.max(this.state.currentLevel, level + 1), 1, TOTAL_LEVELS);
            this.state.maxUnlockedLevel = TOTAL_LEVELS;
            this.state.winStreak += 1;
            this.state.monthlyProgress = clamp(this.state.monthlyProgress + 1, 0, this.state.monthlyTarget);
            this.state.coins += 35 + bestCombo * 2;
            this.state.daily.clear1Done = true;
            if (bestCombo >= 8) {
                this.state.daily.combo8Done = true;
            }
            if (this.state.currentLevel > 20) {
                this.state.pvpUnlocked = true;
            }
            this.save();
        }

        markLevelFailed() {
            this.state.winStreak = 0;
            this.save();
        }

        setCurrentLevel(level) {
            this.state.currentLevel = clamp(level, 1, TOTAL_LEVELS);
            this.save();
        }

        claimTask(taskId) {
            this.ensureDailyState();
            const keyDone = `${taskId}Done`;
            const keyClaimed = `${taskId}Claimed`;
            if (!this.state.daily[keyDone] || this.state.daily[keyClaimed]) {
                return null;
            }
            const task = DAILY_TASKS.find((item) => item.id === taskId);
            if (!task) {
                return null;
            }
            this.state.daily[keyClaimed] = true;
            this.grantReward(task.reward);
            this.save();
            return task.reward;
        }
    }

    class LevelFactory {
        static getCache() {
            if (!this.cache) {
                this.cache = new Map();
                this.cacheOrder = [];
            }
            return this.cache;
        }

        static rememberLevel(levelNumber, levelData) {
            const cache = this.getCache();
            cache.set(levelNumber, levelData);
            this.cacheOrder = this.cacheOrder.filter((item) => item !== levelNumber);
            this.cacheOrder.push(levelNumber);
            while (this.cacheOrder.length > 4) {
                const removed = this.cacheOrder.shift();
                cache.delete(removed);
            }
        }

        static buildLevel(levelNumber) {
            const rng = new RNG(7000 + levelNumber * 917);
            const pathCount = 40 + (levelNumber - 1) * 1;
            const squareCount = pathCount * 8 + 40;
            const layout = this.getSubGridLayout(squareCount);
            const boardCells = Math.max(layout.cols, layout.rows);
            const grid = boardCells * 2;
            const paths = this.generateGridSnakes(rng, pathCount, layout, boardCells, squareCount);
            return {
                number: levelNumber,
                grid,
                squareCount,
                boardCols: layout.cols,
                boardRows: layout.rows,
                timeLimit: clamp(140 - levelNumber, 75, 120),
                paths
            };
        }

        static buildCustomLevel(options) {
            const difficulty = clamp(options && options.difficulty ? options.difficulty : 5, 1, 10);
            const arrowCount = clamp(options && options.arrowCount ? options.arrowCount : 120, 1, 500);
            const lengthMultiplier = options && options.lengthMultiplier ? options.lengthMultiplier : 3;
            const exactPathCount = !!(options && options.exactPathCount);
            const densityMultiplier = options && options.densityMultiplier ? options.densityMultiplier : 1;
            const seedOffset = options && options.seedOffset ? options.seedOffset : 0;
            const difficultyRatio = (difficulty - 1) / 9;
            const baseMinLength = lerp(2, 5, difficultyRatio);
            const baseMaxLength = lerp(5, 11, difficultyRatio);
            const minLength = options && options.minLengthOverride
                ? clamp(options.minLengthOverride, 2, 24)
                : Math.max(2, Math.round(baseMinLength * lengthMultiplier));
            const maxLength = options && options.maxLengthOverride
                ? clamp(options.maxLengthOverride, Math.max(minLength + 1, 4), 24)
                : Math.max(minLength + 2, Math.round(baseMaxLength * lengthMultiplier));
            const midLength = Math.max(minLength, Math.round((minLength + maxLength) / 2));
            const squareCount = exactPathCount
                ? Math.max(arrowCount * 2, Math.round(arrowCount * midLength * densityMultiplier))
                : arrowCount * 10 * lengthMultiplier; // 调整游戏区域大小，确保箭头紧密排列，同时随箭头数量增加而增加
            const rng = new RNG(900000 + difficulty * 1009 + arrowCount * 17 + lengthMultiplier * 101 + seedOffset);
            const layout = this.getSubGridLayout(squareCount);
            const boardCells = Math.max(layout.cols, layout.rows);
            const grid = boardCells * 2;
            const pathCount = arrowCount;
            const straightBias = options && options.straightBiasOverride
                ? options.straightBiasOverride
                : lerp(4.4, 1.05, difficultyRatio);
            const paths = this.generateGridSnakes(rng, pathCount, layout, boardCells, squareCount, {
                minLength: minLength,
                maxLength: maxLength,
                straightBias: straightBias,
                fillerLengths: [maxLength, midLength, minLength].filter((value, index, array) => array.indexOf(value) === index),
                exactPathCount
            });
            return {
                number: 0,
                isCustom: true,
                difficulty,
                arrowCount: arrowCount,
                lengthMultiplier: lengthMultiplier,
                grid,
                squareCount,
                boardCols: layout.cols,
                boardRows: layout.rows,
                timeLimit: clamp(Math.round(180 - difficulty * 10 - arrowCount * 0.05 * lengthMultiplier), 50, 180),
                paths
            };
        }

        static buildCustomCampaignLevel(levelNumber, totalLevels) {
            const currentLevel = clamp(levelNumber, 1, CUSTOM_CAMPAIGN_MAX_LEVELS);
            const progress = (currentLevel - 1) / Math.max(1, CUSTOM_CAMPAIGN_MAX_LEVELS - 1);
            const difficulty = clamp(lerp(1, 10, progress), 1, 10);
            const lengthMultiplier = lerp(6, 12, progress);
            const baseArrowCount = currentLevel <= 100 ? 80 : 100;
            const difficultyRatio = (difficulty - 1) / 9;
            const baseMinLength = lerp(2, 5, difficultyRatio);
            const baseMaxLength = lerp(5, 11, difficultyRatio);
            const minLength = 8;
            const maxLength = clamp(Math.round(lerp(14, 22, progress)), 14, 22);
            const midLength = Math.max(minLength, Math.round((minLength + maxLength) / 2));
            const targetCells = Math.max(baseArrowCount * 2, Math.round(baseArrowCount * midLength * 1.04));
            const rng = new RNG(900000 + difficulty * 1009 + baseArrowCount * 17 + lengthMultiplier * 101 + currentLevel * 977);
            const layout = this.getSubGridLayout(targetCells);
            const boardCells = Math.max(layout.cols, layout.rows);
            const grid = boardCells * 2;
            const fullBoardCells = layout.rows * layout.cols;
            const fillerLengths = [];
            for (let length = maxLength; length >= 2; length -= 1) {
                fillerLengths.push(length);
            }
            const paths = this.generateGridSnakes(rng, baseArrowCount, layout, boardCells, fullBoardCells, {
                minLength: minLength,
                maxLength: maxLength,
                straightBias: lerp(1.1, 0.82, progress),
                fillerLengths: fillerLengths,
                fillSafetyMultiplier: 20
            });
            return {
                number: levelNumber,
                isCustomCampaign: true,
                difficulty,
                arrowCount: paths.length,
                lengthMultiplier
                ,
                grid,
                squareCount: fullBoardCells,
                boardCols: layout.cols,
                boardRows: layout.rows,
                timeLimit: clamp(Math.round(180 - difficulty * 10 - paths.length * 0.05 * lengthMultiplier), 50, 180),
                paths
            };
        }

        static create(levelNumber) {
            const cache = this.getCache();
            if (!cache.has(levelNumber)) {
                this.rememberLevel(levelNumber, this.buildLevel(levelNumber));
            }
            return deepCopy(cache.get(levelNumber));
        }

        static prewarm(levelNumber) {
            const cache = this.getCache();
            if (!cache.has(levelNumber)) {
                this.rememberLevel(levelNumber, this.buildLevel(levelNumber));
            }
        }

        static getSubGridLayout(squareCount) {
            const sqrt = Math.sqrt(squareCount);
            const size = Math.ceil(sqrt);
            return {
                rows: size,
                cols: size
            };
        }

        static generateFullyCoveredSnakes(rng, layout, boardCells) {
            const cells = this.buildSerpentineCells(layout);
            const paths = [];
            let start = 0;
            let end = cells.length - 1;
            let fromStart = rng.next() < 0.5;
            while (start <= end) {
                const remaining = end - start + 1;
                let length = this.pickSnakeLength(rng, remaining, layout);
                if (remaining - length === 1) {
                    length += 1;
                }
                if (remaining <= 3) {
                    length = remaining;
                }
                if (fromStart) {
                    const segment = cells.slice(start, start + length).reverse();
                    paths.push(this.makePathFromCells(segment, layout, boardCells, paths.length));
                    start += length;
                } else {
                    const segment = cells.slice(end - length + 1, end + 1);
                    paths.push(this.makePathFromCells(segment, layout, boardCells, paths.length));
                    end -= length;
                }
                fromStart = !fromStart;
            }
            return paths;
        }

        static buildSerpentineCells(layout) {
            const cells = [];
            let left = 0;
            let right = layout.cols - 1;
            let top = 0;
            let bottom = layout.rows - 1;
            while (left <= right && top <= bottom) {
                for (let col = left; col <= right; col += 1) {
                    cells.push({ col, row: top });
                }
                top += 1;
                for (let row = top; row <= bottom; row += 1) {
                    cells.push({ col: right, row });
                }
                right -= 1;
                if (top <= bottom) {
                    for (let col = right; col >= left; col -= 1) {
                        cells.push({ col, row: bottom });
                    }
                    bottom -= 1;
                }
                if (left <= right) {
                    for (let row = bottom; row >= top; row -= 1) {
                        cells.push({ col: left, row });
                    }
                    left += 1;
                }
            }
            return cells;
        }

        static pickSnakeLength(rng, remaining, layout) {
            const maxPart = Math.max(3, Math.min(8, Math.floor(Math.max(layout.cols, layout.rows) * 0.7)));
            if (remaining <= maxPart && remaining !== 1) {
                return remaining;
            }
            const maxAllowed = Math.min(maxPart, remaining - 2);
            if (maxAllowed <= 2) {
                return Math.min(remaining, 2);
            }
            return randomInt(rng, 2, maxAllowed);
        }


        static makePathFromCells(cells, layout, boardCells, index) {
            const points = this.cellsToPoints(cells, layout, boardCells);
            const tail = points[points.length - 2];
            const head = points[points.length - 1];
            return {
                id: `path-${index}`,
                layer: index,
                points,
                edges: [],
                exit: {
                    x: Math.sign(head.x - tail.x),
                    y: Math.sign(head.y - tail.y)
                },
                active: true,
                available: true,
                highlighted: false
            };
        }

        static generateGridSnakes(rng, pathCount, layout, boardCells, targetOccupiedCells, options = null) {
            const occupancy = new Set();
            const paths = [];
            const config = Object.assign({
                minLength: 6,
                maxLength: Math.max(18, Math.min(24, Math.floor((layout.rows * layout.cols) / 20) + 12)),
                straightBias: 3,
                fillerLengths: [6, 4, 2],
                fillSafetyMultiplier: 12
            }, options || {});
            const exactPathCount = !!config.exactPathCount;
            let safety = 0;
            while ((paths.length < pathCount || (!exactPathCount && occupancy.size < targetOccupiedCells)) && safety < pathCount * 150) {
                safety += 1;
                const cells = this.generateSnakeCells(rng, layout, occupancy, config);
                if (!cells || cells.length < config.minLength) {
                    continue;
                }
                if (!this.headRayClearAgainstOccupancy(cells, occupancy, layout)) {
                    continue;
                }
                cells.forEach((cell) => occupancy.add(this.cellKey(cell.col, cell.row)));
                const points = this.cellsToPoints(cells, layout, boardCells);
                const tail = points[points.length - 2];
                const head = points[points.length - 1];
                const exit = {
                    x: Math.sign(head.x - tail.x),
                    y: Math.sign(head.y - tail.y)
                };
                paths.push({
                    id: `path-${paths.length}`,
                    layer: paths.length,
                    points,
                    edges: [],
                    exit,
                    active: true,
                    available: true,
                    highlighted: false
                });
            }
            if (!exactPathCount) {
                let fillSafety = 0;
                while (occupancy.size < targetOccupiedCells && fillSafety < targetOccupiedCells * config.fillSafetyMultiplier) {
                    fillSafety += 1;
                    const filler = this.generateFillerSnakeCells(rng, layout, occupancy, config);
                    if (!filler || filler.length < Math.min(2, config.minLength)) {
                        break;
                    }
                    if (!this.headRayClearAgainstOccupancy(filler, occupancy, layout)) {
                        continue;
                    }
                    filler.forEach((cell) => occupancy.add(this.cellKey(cell.col, cell.row)));
                    const points = this.cellsToPoints(filler, layout, boardCells);
                    const tail = points[points.length - 2];
                    const head = points[points.length - 1];
                    paths.push({
                        id: `path-${paths.length}`,
                        layer: paths.length,
                        points,
                        edges: [],
                        exit: {
                            x: Math.sign(head.x - tail.x),
                            y: Math.sign(head.y - tail.y)
                        },
                        active: true,
                        available: true,
                        highlighted: false
                    });
                }
                if (occupancy.size < targetOccupiedCells) {
                    const remainingCells = [];
                    for (let row = 0; row < layout.rows; row += 1) {
                        for (let col = 0; col < layout.cols; col += 1) {
                            if (!occupancy.has(this.cellKey(col, row))) {
                                remainingCells.push({ col, row });
                            }
                        }
                    }
                    for (let i = 0; i < remainingCells.length; i += 1) {
                        const start = remainingCells[i];
                        if (occupancy.has(this.cellKey(start.col, start.row))) {
                            continue;
                        }
                        const dirs = [
                            { dc: 1, dr: 0 },
                            { dc: -1, dr: 0 },
                            { dc: 0, dr: 1 },
                            { dc: 0, dr: -1 }
                        ];
                        let bestPath = null;
                        for (const dir of dirs) {
                            const cells = [start];
                            let current = start;
                            for (let step = 1; step < config.minLength; step += 1) {
                                const next = {
                                    col: current.col + dir.dc,
                                    row: current.row + dir.dr
                                };
                                if (next.col < 0 || next.col >= layout.cols || next.row < 0 || next.row >= layout.rows) {
                                    break;
                                }
                                if (occupancy.has(this.cellKey(next.col, next.row))) {
                                    break;
                                }
                                cells.push(next);
                                current = next;
                            }
                            if (cells.length === config.minLength) {
                                bestPath = cells;
                                break;
                            }
                        }
                        if (bestPath) {
                            bestPath.forEach((cell) => occupancy.add(this.cellKey(cell.col, cell.row)));
                            const points = this.cellsToPoints(bestPath, layout, boardCells);
                            const tail = points[points.length - 2];
                            const head = points[points.length - 1];
                            paths.push({
                                id: `path-${paths.length}`,
                                layer: paths.length,
                                points,
                                edges: [],
                                exit: {
                                    x: Math.sign(head.x - tail.x),
                                    y: Math.sign(head.y - tail.y)
                                },
                                active: true,
                                available: true,
                                highlighted: false
                            });
                            i += Math.max(1, config.minLength - 1);
                        }
                    }
                }
            }
            return paths;
        }

        static cellKey(col, row) {
            return `${col},${row}`;
        }

        static cellsToPoints(cells, layout, boardCells) {
            const offsetCol = Math.floor((boardCells - layout.cols) / 2);
            const offsetRow = Math.floor((boardCells - layout.rows) / 2);
            return cells.map((cell) => ({
                x: (offsetCol + cell.col) * 2 + 1,
                y: (offsetRow + cell.row) * 2 + 1
            }));
        }

        static generateSnakeCells(rng, layout, occupancy, options = null) {
            const dirs = [
                { dc: 1, dr: 0 },
                { dc: -1, dr: 0 },
                { dc: 0, dr: 1 },
                { dc: 0, dr: -1 }
            ];
            const minLength = clamp(options && options.minLength ? options.minLength : 6, 2, 24);
            const maxLength = clamp(options && options.maxLength ? options.maxLength : Math.max(18, Math.min(24, Math.floor((layout.rows * layout.cols) / 20) + 12)), minLength, Math.max(minLength, 24));
            const lengthOptions = [minLength, Math.max(minLength + 2, Math.round((minLength + maxLength) / 2)), maxLength]
                .filter((value, index, array) => value <= maxLength && array.indexOf(value) === index);
            const straightBias = options && options.straightBias ? options.straightBias : 3;
            for (let attempt = 0; attempt < 320; attempt += 1) {
                const start = {
                    col: randomInt(rng, 0, layout.cols - 1),
                    row: randomInt(rng, 0, layout.rows - 1)
                };
                if (occupancy.has(this.cellKey(start.col, start.row))) {
                    continue;
                }
                let targetLength = lengthOptions[randomInt(rng, 0, lengthOptions.length - 1)];
                while (targetLength > maxLength) {
                    targetLength = lengthOptions[randomInt(rng, 0, lengthOptions.length - 1)];
                }
                const cells = [start];
                const localUsed = new Set([this.cellKey(start.col, start.row)]);
                let lastDir = null;
                while (cells.length < targetLength) {
                    const current = cells[cells.length - 1];
                    const options = [];
                    dirs.forEach((dir) => {
                        const next = {
                            col: current.col + dir.dc,
                            row: current.row + dir.dr
                        };
                        if (next.col < 0 || next.col >= layout.cols || next.row < 0 || next.row >= layout.rows) {
                            return;
                        }
                        const nextKey = this.cellKey(next.col, next.row);
                        if (occupancy.has(nextKey) || localUsed.has(nextKey)) {
                            return;
                        }
                        const weight = lastDir && dir.dc === lastDir.dc && dir.dr === lastDir.dr ? Math.max(1, Math.round(straightBias)) : 1;
                        for (let repeat = 0; repeat < weight; repeat += 1) {
                            options.push({
                                col: next.col,
                                row: next.row,
                                dc: dir.dc,
                                dr: dir.dr
                            });
                        }
                    });
                    if (options.length === 0) {
                        break;
                    }
                    const choice = options[randomInt(rng, 0, options.length - 1)];
                    const nextCell = { col: choice.col, row: choice.row };
                    cells.push(nextCell);
                    localUsed.add(this.cellKey(nextCell.col, nextCell.row));
                    lastDir = { dc: choice.dc, dr: choice.dr };
                }
                if (cells.length >= minLength && !this.headRayHitsOwnBody(cells, layout)) {
                    let collision = false;
                    for (let i = 1; i < cells.length - 1; i += 1) {
                        const current = cells[i];
                        const prev = cells[i - 1];
                        const next = cells[i + 1];
                        if ((prev.col !== current.col && next.col !== current.col) || (prev.row !== current.row && next.row !== current.row)) {
                            const cornerKey = this.cellKey(current.col, current.row);
                            if (occupancy.has(cornerKey)) {
                                collision = true;
                                break;
                            }
                        }
                    }
                    if (!collision) {
                        return cells;
                    }
                }
            }
            return null;
        }

        static generateFillerSnakeCells(rng, layout, occupancy, options = null) {
            const dirs = shuffle([
                { dc: 1, dr: 0 },
                { dc: -1, dr: 0 },
                { dc: 0, dr: 1 },
                { dc: 0, dr: -1 }
            ], rng);
            const fillerLengths = options && options.fillerLengths ? options.fillerLengths : [6, 4, 2];
            const fillerMaxLength = Math.max(2, fillerLengths[0] || 2);
            const candidates = [];
            for (let row = 0; row < layout.rows; row += 1) {
                for (let col = 0; col < layout.cols; col += 1) {
                    if (!occupancy.has(this.cellKey(col, row))) {
                        candidates.push({ col, row });
                    }
                }
            }
            shuffle(candidates, rng);
            for (let i = 0; i < candidates.length; i += 1) {
                const start = candidates[i];
                for (let d = 0; d < dirs.length; d += 1) {
                    const dir = dirs[d];
                    for (let index = 0; index < fillerLengths.length; index += 1) {
                        const length = fillerLengths[index];
                        const cells = [start];
                        let ok = true;
                        for (let step = 1; step < length; step += 1) {
                            const next = {
                                col: start.col + dir.dc * step,
                                row: start.row + dir.dr * step
                            };
                            if (next.col < 0 || next.col >= layout.cols || next.row < 0 || next.row >= layout.rows || occupancy.has(this.cellKey(next.col, next.row))) {
                                ok = false;
                                break;
                            }
                            cells.push(next);
                        }
                        if (!ok || !this.headRayClearAgainstOccupancy(cells, occupancy, layout)) {
                            continue;
                        }
                        return cells;
                    }
                }
            }
            const bentFill = this.generateSnakeCells(rng, layout, occupancy, {
                minLength: 2,
                maxLength: fillerMaxLength,
                straightBias: 1.05
            });
            if (bentFill && bentFill.length >= 2 && this.headRayClearAgainstOccupancy(bentFill, occupancy, layout)) {
                return bentFill;
            }
            return null;
        }

        static headRayHitsOwnBody(cells, layout) {
            if (!cells || cells.length < 2) {
                return false;
            }
            const body = new Set(cells.slice(0, cells.length - 1).map((cell) => this.cellKey(cell.col, cell.row)));
            const head = cells[cells.length - 1];
            const neck = cells[cells.length - 2];
            const dc = Math.sign(head.col - neck.col);
            const dr = Math.sign(head.row - neck.row);
            let col = head.col + dc;
            let row = head.row + dr;
            while (col >= 0 && col < layout.cols && row >= 0 && row < layout.rows) {
                if (body.has(this.cellKey(col, row))) {
                    return true;
                }
                col += dc;
                row += dr;
            }
            return false;
        }

        static headRayClearAgainstOccupancy(cells, occupancy, layout) {
            if (!cells || cells.length < 2) {
                return false;
            }
            const head = cells[cells.length - 1];
            const neck = cells[cells.length - 2];
            const dc = Math.sign(head.col - neck.col);
            const dr = Math.sign(head.row - neck.row);
            let col = head.col + dc;
            let row = head.row + dr;
            while (col >= 0 && col < layout.cols && row >= 0 && row < layout.rows) {
                if (occupancy.has(this.cellKey(col, row))) {
                    return false;
                }
                col += dc;
                row += dr;
            }
            return true;
        }

        static collectPathCells(points) {
            const cells = [];
            const seen = new Set();
            for (let i = 0; i < points.length - 1; i += 1) {
                const start = points[i];
                const end = points[i + 1];
                const dx = Math.sign(end.x - start.x);
                const dy = Math.sign(end.y - start.y);
                const steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
                for (let step = 0; step <= steps; step += 1) {
                    const x = start.x + dx * step;
                    const y = start.y + dy * step;
                    const key = `${x},${y}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        cells.push(key);
                    }
                }
            }
            return cells;
        }
    }

    class UI {
        static roundRect(width, height, radius, fillColor, strokeColor, lineWidth) {
            const sprite = new Laya.Sprite();
            this.drawRoundRect(sprite, width, height, radius, fillColor, strokeColor, lineWidth);
            return sprite;
        }

        static drawRoundRect(sprite, width, height, radius, fillColor, strokeColor, lineWidth) {
            sprite.size(width, height);
            sprite.hitArea = new Laya.Rectangle(0, 0, width, height);
            const r = Math.min(radius, width / 2, height / 2);
            sprite.graphics.clear();
            if (r <= 0) {
                if (fillColor) {
                    sprite.graphics.drawRect(0, 0, width, height, fillColor);
                }
                if (strokeColor) {
                    sprite.graphics.drawRect(0, 0, width, height, null, strokeColor, lineWidth || 2);
                }
                return;
            }
            const path = [
                ["moveTo", r, 0],
                ["lineTo", width - r, 0],
                ["arcTo", width, 0, width, r, r],
                ["lineTo", width, height - r],
                ["arcTo", width, height, width - r, height, r],
                ["lineTo", r, height],
                ["arcTo", 0, height, 0, height - r, r],
                ["lineTo", 0, r],
                ["arcTo", 0, 0, r, 0, r],
                ["closePath"]
            ];
            sprite.graphics.drawPath(0, 0, path, fillColor ? { fillStyle: fillColor } : null, strokeColor ? {
                strokeStyle: strokeColor,
                lineWidth: lineWidth || 2
            } : null);
        }

        static label(text, fontSize, color, bold) {
            const label = new Laya.Text();
            label.text = text;
            label.fontSize = fontSize;
            label.color = color;
            label.font = "Arial";
            label.bold = !!bold;
            label.valign = "middle";
            return label;
        }

        static button(text, width, height, fillColor, strokeColor, fontColor) {
            const button = new Laya.Sprite();
            button.size(width, height);
            button.mouseEnabled = true;
            const shadow = this.roundRect(width, height, 28, COLORS.shadow, null, 0);
            shadow.pos(0, 10);
            shadow.alpha = 0.25;
            button.addChild(shadow);
            const body = this.roundRect(width, height, 28, fillColor, strokeColor, 4);
            button.addChild(body);
            const label = this.label(text, 34, fontColor || "#ffffff", true);
            label.width = width;
            label.height = height;
            label.align = "center";
            button.addChild(label);
            button.on(Laya.Event.MOUSE_DOWN, button, () => {
                button.scale(0.98, 0.98);
            });
            const reset = () => button.scale(1, 1);
            button.on(Laya.Event.MOUSE_UP, button, reset);
            button.on(Laya.Event.MOUSE_OUT, button, reset);
            button._body = body;
            button._label = label;
            return button;
        }

        static iconBadge(width, height, fillColor, iconText, valueText) {
            const box = this.roundRect(width, height, 24, "#ffffff", "#dce7ff", 4);
            const icon = this.roundRect(54, 54, 27, fillColor, null, 0);
            icon.pos(10, (height - 54) / 2);
            box.addChild(icon);
            const iconLabel = this.label(iconText, 28, "#ffffff", true);
            iconLabel.width = 54;
            iconLabel.height = 54;
            iconLabel.align = "center";
            iconLabel.pos(10, (height - 54) / 2);
            box.addChild(iconLabel);
            const value = this.label(valueText, 30, COLORS.primaryDeep, true);
            value.pos(78, 17);
            box.addChild(value);
            const plus = this.label("+", 36, COLORS.primaryDeep, true);
            plus.pos(width - 36, 14);
            box.addChild(plus);
            box._value = value;
            return box;
        }

        static toast(parent, text, color) {
            const label = this.label(text, 34, color || "#ffffff", true);
            label.stroke = 4;
            label.strokeColor = "rgba(20,34,70,0.35)";
            label.anchorX = 0.5;
            label.pos(GAME_WIDTH / 2, GAME_HEIGHT * 0.42);
            parent.addChild(label);
            Laya.Tween.to(label, { y: label.y - 80, alpha: 0 }, 700, null, Laya.Handler.create(null, () => {
                label.removeSelf();
                label.destroy();
            }));
        }
    }

    class Modal extends Laya.Sprite {
        constructor(width, height) {
            super();
            this.size(GAME_WIDTH, GAME_HEIGHT);
            this.mouseEnabled = true;
            this.graphics.drawRect(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.overlay);
            this.card = UI.roundRect(width, height, 36, "#f8fbff", "#d9e5ff", 4);
            this.card.pos((GAME_WIDTH - width) / 2, (GAME_HEIGHT - height) / 2);
            this.addChild(this.card);
        }
    }

    class LevelSelectModal extends Modal {
        constructor(app) {
            super(640, 1080);
            this.app = app;
            this.build();
        }

        build() {
            const title = UI.label("选择关卡", 42, COLORS.primaryDeep, true);
            title.pos(236, 28);
            this.card.addChild(title);
            const close = UI.button("关闭", 116, 56, "#dfe9ff", "#ffffff", COLORS.primaryDeep);
            close.pos(494, 20);
            close.on(Laya.Event.CLICK, this, () => this.removeSelf());
            this.card.addChild(close);

            const tip = UI.label(`共 ${TOTAL_LEVELS} 关，可自由挑战`, 24, COLORS.inkSoft, false);
            tip.width = 640;
            tip.align = "center";
            tip.pos(0, 86);
            this.card.addChild(tip);

            const gridWrap = new Laya.Sprite();
            gridWrap.pos(36, 142);
            this.card.addChild(gridWrap);

            const currentLevel = this.app.model.state.currentLevel;
            const cols = 7;
            const btnWidth = 74;
            const btnHeight = 56;
            const gapX = 8;
            const gapY = 10;
            for (let level = 1; level <= TOTAL_LEVELS; level += 1) {
                const fill = level === currentLevel ? "#f8c94a" : "#7aa9ea";
                const btn = UI.button(`${level}`, btnWidth, btnHeight, fill, "#ffffff", "#ffffff");
                const col = (level - 1) % cols;
                const row = Math.floor((level - 1) / cols);
                btn.pos(col * (btnWidth + gapX), row * (btnHeight + gapY));
                gridWrap.addChild(btn);
                btn.on(Laya.Event.CLICK, this, () => {
                    this.app.model.setCurrentLevel(level);
                    this.app.refreshActiveScene();
                    this.removeSelf();
                    this.app.showGame();
                });
            }
        }
    }

    class CustomGameModal extends Modal {
        constructor(app) {
            super(560, 736);
            this.app = app;
            this.difficulty = 5;
            this.arrowCount = 120;
            this.lengthMultiplier = 3;
            this.build();
            this.refreshValues();
        }

        build() {
            const title = UI.label("自定义游戏", 42, COLORS.primaryDeep, true);
            title.pos(180, 34);
            this.card.addChild(title);
            const close = UI.button("关闭", 116, 56, "#dfe9ff", "#ffffff", COLORS.primaryDeep);
            close.pos(410, 24);
            close.on(Laya.Event.CLICK, this, () => this.removeSelf());
            this.card.addChild(close);

            const difficultyPanel = UI.roundRect(488, 168, 28, "#f7fbff", "#dfe9ff", 4);
            difficultyPanel.pos(36, 112);
            this.card.addChild(difficultyPanel);
            const difficultyTitle = UI.label("游戏难度", 32, COLORS.ink, true);
            difficultyTitle.pos(28, 22);
            difficultyPanel.addChild(difficultyTitle);
            const difficultyTip = UI.label("1 最简单，10 最难", 24, COLORS.inkSoft, false);
            difficultyTip.pos(28, 66);
            difficultyPanel.addChild(difficultyTip);
            this.difficultyValue = UI.label("", 54, COLORS.accentDeep, true);
            this.difficultyValue.width = 120;
            this.difficultyValue.align = "center";
            this.difficultyValue.pos(184, 96);
            difficultyPanel.addChild(this.difficultyValue);
            const difficultyMinus = UI.button("－", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            difficultyMinus.pos(86, 92);
            difficultyPanel.addChild(difficultyMinus);
            difficultyMinus.on(Laya.Event.CLICK, this, () => this.adjustDifficulty(-1));
            const difficultyPlus = UI.button("＋", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            difficultyPlus.pos(324, 92);
            difficultyPanel.addChild(difficultyPlus);
            difficultyPlus.on(Laya.Event.CLICK, this, () => this.adjustDifficulty(1));

            const arrowPanel = UI.roundRect(488, 168, 28, "#f7fbff", "#dfe9ff", 4);
            arrowPanel.pos(36, 304);
            this.card.addChild(arrowPanel);
            const arrowTitle = UI.label("箭头数量", 32, COLORS.ink, true);
            arrowTitle.pos(28, 22);
            arrowPanel.addChild(arrowTitle);
            const arrowTip = UI.label("1 到 500，建议 60 到 220", 24, COLORS.inkSoft, false);
            arrowTip.pos(28, 66);
            arrowPanel.addChild(arrowTip);
            this.arrowValue = UI.label("", 54, COLORS.accentDeep, true);
            this.arrowValue.width = 160;
            this.arrowValue.align = "center";
            this.arrowValue.pos(164, 96);
            arrowPanel.addChild(this.arrowValue);
            const arrowMinus = UI.button("－", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            arrowMinus.pos(58, 92);
            arrowPanel.addChild(arrowMinus);
            arrowMinus.on(Laya.Event.CLICK, this, () => this.adjustArrowCount(-10));
            const arrowPlus = UI.button("＋", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            arrowPlus.pos(352, 92);
            arrowPanel.addChild(arrowPlus);
            arrowPlus.on(Laya.Event.CLICK, this, () => this.adjustArrowCount(10));

            const lengthPanel = UI.roundRect(488, 168, 28, "#f7fbff", "#dfe9ff", 4);
            lengthPanel.pos(36, 496);
            this.card.addChild(lengthPanel);
            const lengthTitle = UI.label("箭头长度", 32, COLORS.ink, true);
            lengthTitle.pos(28, 22);
            lengthPanel.addChild(lengthTitle);
            const lengthTip = UI.label("3、6、9，越高箭头越长", 24, COLORS.inkSoft, false);
            lengthTip.pos(28, 66);
            lengthPanel.addChild(lengthTip);
            this.lengthValue = UI.label("", 54, COLORS.accentDeep, true);
            this.lengthValue.width = 160;
            this.lengthValue.align = "center";
            this.lengthValue.pos(164, 96);
            lengthPanel.addChild(this.lengthValue);
            const lengthMinus = UI.button("－", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            lengthMinus.pos(58, 92);
            lengthPanel.addChild(lengthMinus);
            lengthMinus.on(Laya.Event.CLICK, this, () => this.adjustLengthMultiplier(-1));
            const lengthPlus = UI.button("＋", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            lengthPlus.pos(352, 92);
            lengthPanel.addChild(lengthPlus);
            lengthPlus.on(Laya.Event.CLICK, this, () => this.adjustLengthMultiplier(1));

            const start = UI.button("开始自定义游戏", 300, 82, "#f8c94a", "#f1d995", "#ffffff");
            start.pos(130, 640);
            this.card.addChild(start);
            start.on(Laya.Event.CLICK, this, this.onStart);
        }

        adjustDifficulty(delta) {
            this.difficulty = clamp(this.difficulty + delta, 1, 10);
            this.refreshValues();
        }

        adjustArrowCount(delta) {
            this.arrowCount = clamp(this.arrowCount + delta, 1, 500);
            this.refreshValues();
        }

        adjustLengthMultiplier(delta) {
            const values = [3, 6, 9];
            const currentIndex = values.indexOf(this.lengthMultiplier);
            let newIndex = currentIndex + delta;
            if (newIndex < 0) newIndex = 0;
            if (newIndex >= values.length) newIndex = values.length - 1;
            this.lengthMultiplier = values[newIndex];
            this.refreshValues();
        }

        refreshValues() {
            this.difficultyValue.text = `${this.difficulty}`;
            this.arrowValue.text = `${this.arrowCount}`;
            this.lengthValue.text = `${this.lengthMultiplier}x`;
        }

        onStart() {
            this.app.startCustomGame({
                difficulty: this.difficulty,
                arrowCount: this.arrowCount,
                lengthMultiplier: this.lengthMultiplier
            });
            this.removeSelf();
        }
    }

    class CustomLevelModal extends Modal {
        constructor(app) {
            super(560, 420);
            this.app = app;
            this.levelCount = 20;
            this.build();
            this.refreshValues();
        }

        build() {
            const title = UI.label("自定义关卡", 42, COLORS.primaryDeep, true);
            title.pos(180, 34);
            this.card.addChild(title);
            const close = UI.button("关闭", 116, 56, "#dfe9ff", "#ffffff", COLORS.primaryDeep);
            close.pos(410, 24);
            close.on(Laya.Event.CLICK, this, () => this.removeSelf());
            this.card.addChild(close);

            const panel = UI.roundRect(488, 168, 28, "#f7fbff", "#dfe9ff", 4);
            panel.pos(36, 112);
            this.card.addChild(panel);
            const panelTitle = UI.label("关卡编号", 32, COLORS.ink, true);
            panelTitle.pos(28, 22);
            panel.addChild(panelTitle);
            const panelTip = UI.label("1-100关约80箭头，101-200关约100箭头", 24, COLORS.inkSoft, false);
            panelTip.pos(28, 66);
            panel.addChild(panelTip);
            const inputBg = UI.roundRect(220, 78, 24, "#ffffff", "#cfe3ff", 3);
            inputBg.pos(134, 90);
            panel.addChild(inputBg);
            const InputCtor = Laya.TextInput || Laya.Input;
            if (InputCtor) {
                this.levelInput = new InputCtor();
                this.levelInput.size(208, 66);
                this.levelInput.pos(140, 96);
                this.levelInput.fontSize = 40;
                this.levelInput.color = COLORS.accentDeep;
                this.levelInput.bold = true;
                this.levelInput.align = "center";
                this.levelInput.valign = "middle";
                this.levelInput.skin = "";
                this.levelInput.restrict = "0-9";
                this.levelInput.maxChars = 3;
                this.levelInput.on(Laya.Event.INPUT, this, this.onLevelInputChange);
                this.levelInput.on(Laya.Event.BLUR, this, this.onLevelInputBlur);
                panel.addChild(this.levelInput);
            } else {
                this.levelValue = UI.label("", 54, COLORS.accentDeep, true);
                this.levelValue.width = 160;
                this.levelValue.align = "center";
                this.levelValue.pos(164, 96);
                panel.addChild(this.levelValue);
            }
            const minus = UI.button("－", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            minus.pos(58, 92);
            panel.addChild(minus);
            minus.on(Laya.Event.CLICK, this, () => this.adjustLevelCount(-1));
            const plus = UI.button("＋", 78, 68, "#6fa6ef", "#cfe3ff", "#ffffff");
            plus.pos(352, 92);
            panel.addChild(plus);
            plus.on(Laya.Event.CLICK, this, () => this.adjustLevelCount(1));

            const start = UI.button("开始自定义关卡", 300, 82, "#f8c94a", "#f1d995", "#ffffff");
            start.pos(130, 324);
            this.card.addChild(start);
            start.on(Laya.Event.CLICK, this, this.onStart);
        }

        adjustLevelCount(delta) {
            this.levelCount = clamp(this.levelCount + delta, 1, CUSTOM_CAMPAIGN_MAX_LEVELS);
            this.refreshValues();
        }

        refreshValues() {
            if (this.levelInput) {
                this.levelInput.text = `${this.levelCount}`;
            } else if (this.levelValue) {
                this.levelValue.text = `${this.levelCount}`;
            }
        }

        onLevelInputChange() {
            const numeric = parseInt(this.levelInput.text.replace(/\D/g, ""), 10);
            if (!Number.isNaN(numeric)) {
                this.levelCount = clamp(numeric, 1, CUSTOM_CAMPAIGN_MAX_LEVELS);
            }
        }

        onLevelInputBlur() {
            const numeric = parseInt(this.levelInput.text.replace(/\D/g, ""), 10);
            this.levelCount = clamp(Number.isNaN(numeric) ? this.levelCount : numeric, 1, CUSTOM_CAMPAIGN_MAX_LEVELS);
            this.refreshValues();
        }

        onStart() {
            this.app.startCustomCampaign({
                totalLevels: this.levelCount,
                currentLevel: this.levelCount
            });
            this.removeSelf();
        }
    }

    class HomeScene extends Laya.Sprite {
        constructor(app) {
            super();
            this.app = app;
            this.size(GAME_WIDTH, GAME_HEIGHT);
            this.build();
        }

        build() {
            this.graphics.drawRect(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.bg);
            this.drawPattern();
            this.createTopBar();
            this.createCenterLogo();
            this.createMainButtons();
            this.createSideButtons();
            this.createBottomNav();
            this.refresh();
        }

        drawPattern() {
            const pattern = new Laya.Sprite();
            pattern.alpha = 0.12;
            this.addChild(pattern);
            const createArrow = (scale) => {
                const arrow = new Laya.Sprite();
                const line = 12 * scale;
                arrow.graphics.drawLine(-28 * scale, -10 * scale, 10 * scale, -10 * scale, "#ffffff", line);
                arrow.graphics.drawLine(10 * scale, -10 * scale, 10 * scale, 14 * scale, "#ffffff", line);
                arrow.graphics.drawLine(10 * scale, 14 * scale, 34 * scale, 14 * scale, "#ffffff", line);
                arrow.graphics.drawLine(34 * scale, 14 * scale, 18 * scale, 2 * scale, "#ffffff", line);
                arrow.graphics.drawLine(34 * scale, 14 * scale, 18 * scale, 26 * scale, "#ffffff", line);
                return arrow;
            };
            const centerX = GAME_WIDTH * 0.5;
            const centerY = GAME_HEIGHT * 0.53;
            const rows = [
                { y: -292, xs: [-132, -88, 88, 132] },
                { y: -246, xs: [-220, -176, -132, -88, 88, 132, 176, 220] },
                { y: -200, xs: [-264, -220, -176, -132, -88, -44, 44, 88, 132, 176, 220, 264] },
                { y: -154, xs: [-264, -220, -176, -132, -88, -44, 0, 44, 88, 132, 176, 220, 264] },
                { y: -108, xs: [-242, -198, -154, -110, -66, -22, 22, 66, 110, 154, 198, 242] },
                { y: -62, xs: [-220, -176, -132, -88, -44, 0, 44, 88, 132, 176, 220] },
                { y: -16, xs: [-198, -154, -110, -66, -22, 22, 66, 110, 154, 198] },
                { y: 30, xs: [-176, -132, -88, -44, 0, 44, 88, 132, 176] },
                { y: 76, xs: [-154, -110, -66, -22, 22, 66, 110, 154] },
                { y: 122, xs: [-132, -88, -44, 0, 44, 88, 132] },
                { y: 168, xs: [-110, -66, -22, 22, 66, 110] },
                { y: 214, xs: [-88, -44, 0, 44, 88] },
                { y: 260, xs: [-66, -22, 22, 66] },
                { y: 306, xs: [-44, 0, 44] },
                { y: 352, xs: [-22, 22] },
                { y: 398, xs: [0] }
            ];
            for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
                const row = rows[rowIndex];
                for (let colIndex = 0; colIndex < row.xs.length; colIndex += 1) {
                    const offsetX = row.xs[colIndex];
                    const offsetY = row.y;
                    const arrow = createArrow(0.9);
                    arrow.pos(centerX + offsetX, centerY + offsetY);
                    arrow.rotation = Math.atan2(offsetY + 40, offsetX) * 180 / Math.PI + 90;
                    pattern.addChild(arrow);
                }
            }
        }

        createTopBar() {
            const setting = UI.roundRect(84, 84, 42, "#63bef7", "#ffffff", 6);
            setting.pos(24, 58);
            setting.mouseEnabled = true;
            this.addChild(setting);
            const gear = UI.label("⚙", 40, "#ffffff", true);
            gear.width = 84;
            gear.height = 84;
            gear.align = "center";
            setting.addChild(gear);

            this.energyBadge = UI.iconBadge(170, 66, COLORS.accent, "⚡", "5");
            this.energyBadge.pos(132, 68);
            this.addChild(this.energyBadge);

            this.coinBadge = UI.iconBadge(170, 66, "#f5b651", "◎", "150");
            this.coinBadge.pos(320, 68);
            this.addChild(this.coinBadge);

            const more = UI.roundRect(148, 66, 33, "rgba(133,153,186,0.45)", null, 0);
            more.pos(576, 68);
            this.addChild(more);
            const dot = UI.label("···", 44, "#ffffff", true);
            dot.width = 88;
            dot.height = 66;
            dot.align = "center";
            more.addChild(dot);
            const ring = UI.label("◎", 32, "#ffffff", true);
            ring.pos(112, 16);
            more.addChild(ring);

            const monthlyBox = UI.roundRect(540, 118, 26, "#f7faff", "#e0ecff", 4);
            monthlyBox.pos(108, 176);
            this.addChild(monthlyBox);
            const title = UI.label("每月闯关", 32, COLORS.primaryDeep, true);
            title.width = 540;
            title.align = "center";
            title.pos(0, 12);
            monthlyBox.addChild(title);
            const progressBg = UI.roundRect(472, 34, 17, "#cfcbff", null, 0);
            progressBg.pos(34, 54);
            monthlyBox.addChild(progressBg);
            this.monthlyBar = UI.roundRect(180, 34, 17, "#68b0ff", null, 0);
            this.monthlyBar.pos(34, 54);
            monthlyBox.addChild(this.monthlyBar);
            this.monthlyText = UI.label("0/12", 28, "#ffffff", true);
            this.monthlyText.width = 472;
            this.monthlyText.align = "center";
            this.monthlyText.pos(34, 53);
            monthlyBox.addChild(this.monthlyText);
            const reward = UI.roundRect(148, 56, 26, "#ff5a63", null, 0);
            reward.pos(390, -10);
            monthlyBox.addChild(reward);
            const rewardText = UI.label("有奖励", 26, "#ffffff", true);
            rewardText.width = 148;
            rewardText.align = "center";
            rewardText.pos(0, 10);
            reward.addChild(rewardText);
        }

        createCenterLogo() {
            const logoBack = UI.roundRect(438, 326, 40, "#ffffff", "#dce8ff", 5);
            logoBack.pos(156, 350);
            this.addChild(logoBack);
            const big = UI.label("箭头", 102, COLORS.primaryDeep, true);
            big.width = 438;
            big.align = "center";
            big.pos(0, 38);
            logoBack.addChild(big);
            const middle = UI.label("会拐", 98, COLORS.primaryDeep, true);
            middle.pos(68, 146);
            logoBack.addChild(middle);
            const turn = UI.label("弯", 98, COLORS.accentDeep, true);
            turn.pos(262, 146);
            logoBack.addChild(turn);
            const arrow = new Laya.Sprite();
            arrow.graphics.drawLine(258, 268, 146, 268, COLORS.accent, 12);
            arrow.graphics.drawLine(146, 268, 174, 248, COLORS.accent, 12);
            arrow.graphics.drawLine(146, 268, 174, 288, COLORS.accent, 12);
            logoBack.addChild(arrow);
        }

        createMainButtons() {
            const versionTag = UI.label(VERSION, 24, "#5c6f97", true);
            versionTag.width = 180;
            versionTag.align = "center";
            versionTag.pos(285, 958);
            this.addChild(versionTag);

            this.customLevelBtn = UI.button("自定义关卡", 220, 64, "#77a9f2", "#d6e8ff", "#ffffff");
            this.customLevelBtn.pos(265, 996);
            this.addChild(this.customLevelBtn);
            this.customLevelBtn._label.fontSize = 30;
            this.customLevelBtn.on(Laya.Event.CLICK, this, () => this.app.openCustomLevelModal());

            this.customBtn = UI.button("自定义游戏", 320, 118, "#ef8aa8", "#ffc6d4", "#ffffff");
            this.customBtn.pos(215, 1078);
            this.addChild(this.customBtn);
            this.customBtn._label.fontSize = 50;
            this.customBtn._label.height = 58;
            this.customBtn._label.valign = "middle";
            this.customBtn._label.pos(0, 26);
            this.customBtn.on(Laya.Event.CLICK, this, () => this.app.openCustomGameModal());

            this.startBtn = UI.button("开始游戏", 320, 118, "#f8c94a", "#f1d995", "#ffffff");
            this.startBtn.pos(215, 1216);
            this.addChild(this.startBtn);
            this.startBtn._label.fontSize = 54;
            this.startBtn._label.height = 58;
            this.startBtn._label.valign = "middle";
            this.startBtn._label.pos(0, 10);
            const sub = UI.label("第6关", 42, "#7d5f1c", true);
            sub.width = 320;
            sub.align = "center";
            sub.pos(0, 68);
            this.startBtn.addChild(sub);
            this.startBtn._sub = sub;
            this.startBtn.on(Laya.Event.CLICK, this, this.onStart);

            this.levelBtn = UI.button("选择关卡", 220, 64, "#6fa6ef", "#cfe3ff", "#ffffff");
            this.levelBtn.pos(265, 1350);
            this.addChild(this.levelBtn);
            this.levelBtn._label.fontSize = 30;
            this.levelBtn.on(Laya.Event.CLICK, this, () => this.app.openLevelSelectModal());

            this.pvpBtn = UI.button("联机对抗", 320, 112, "#4e85ea", "#80abff", "#ffffff");
            this.pvpBtn.pos(215, 1420);
            this.addChild(this.pvpBtn);
            this.pvpBtn._label.fontSize = 50;
            this.pvpBtn._label.height = 52;
            this.pvpBtn._label.valign = "middle";
            this.pvpBtn._label.pos(0, 10);
            const lockSub = UI.label("通关20关解锁", 30, "#d6e7ff", true);
            lockSub.width = 320;
            lockSub.align = "center";
            lockSub.pos(0, 62);
            this.pvpBtn.addChild(lockSub);
            this.pvpBtn._sub = lockSub;
            this.pvpBtn.on(Laya.Event.CLICK, this, this.onPvp);
        }

        createSideButtons() {
            const leftTexts = ["吉祥话", "玩法入口"];
            for (let i = 0; i < leftTexts.length; i += 1) {
                const btn = UI.roundRect(112, 112, 30, "#ffffff", "#dbe8ff", 4);
                btn.pos(26, 1198 + i * 132);
                this.addChild(btn);
                const icon = UI.label(i === 0 ? "吉" : "🎮", 48, i === 0 ? "#f5c248" : COLORS.primaryDeep, true);
                icon.width = 112;
                icon.height = 60;
                icon.align = "center";
                icon.pos(0, 8);
                btn.addChild(icon);
                const text = UI.label(leftTexts[i], 22, COLORS.primaryDeep, true);
                text.width = 112;
                text.align = "center";
                text.pos(0, 72);
                btn.addChild(text);
            }

            const taskBtn = UI.roundRect(112, 112, 30, "#ffffff", "#dbe8ff", 4);
            taskBtn.pos(612, 884);
            taskBtn.mouseEnabled = true;
            this.addChild(taskBtn);
            const cal = UI.label("📅", 42, COLORS.accentDeep, true);
            cal.width = 112;
            cal.height = 54;
            cal.align = "center";
            cal.pos(0, 12);
            taskBtn.addChild(cal);
            const taskText = UI.label("每日任务", 22, COLORS.primaryDeep, true);
            taskText.width = 112;
            taskText.align = "center";
            taskText.pos(0, 72);
            taskBtn.addChild(taskText);
            taskBtn.on(Laya.Event.CLICK, this, () => this.app.openDailyModal());

            const themeBtn = UI.roundRect(112, 112, 30, "#ffffff", "#dbe8ff", 4);
            themeBtn.pos(612, 1184);
            themeBtn.mouseEnabled = true;
            this.addChild(themeBtn);
            const themeIcon = UI.label("◉", 54, "#f0697b", true);
            themeIcon.width = 112;
            themeIcon.height = 54;
            themeIcon.align = "center";
            themeIcon.pos(0, 10);
            themeBtn.addChild(themeIcon);
            const themeText = UI.label("主题", 26, COLORS.primaryDeep, true);
            themeText.width = 112;
            themeText.align = "center";
            themeText.pos(0, 74);
            themeBtn.addChild(themeText);
            themeBtn.on(Laya.Event.CLICK, this, () => this.app.openThemeModal());
        }

        createBottomNav() {
            const nav = UI.roundRect(750, 142, 0, "#7eb3f2", null, 0);
            nav.pos(0, GAME_HEIGHT - 142);
            this.addChild(nav);
            const items = [
                { label: "挑战", icon: "🔒" },
                { label: "主页", icon: "⌂" },
                { label: "收藏", icon: "📖" },
                { label: "排行", icon: "☰" }
            ];
            items.forEach((item, index) => {
                const slot = new Laya.Sprite();
                slot.size(180, 142);
                slot.pos(10 + index * 182, GAME_HEIGHT - 142);
                this.addChild(slot);
                const circle = UI.roundRect(92, 92, 46, index === 1 ? "#ffffff" : "#65a0ea", "#cfe3ff", index === 1 ? 6 : 0);
                circle.pos(44, 10);
                slot.addChild(circle);
                const icon = UI.label(item.icon, 42, index === 1 ? COLORS.primaryDeep : "#dce7ff", true);
                icon.width = 92;
                icon.height = 92;
                icon.align = "center";
                icon.pos(44, 10);
                slot.addChild(icon);
                const text = UI.label(item.label, 28, "#ffffff", true);
                text.width = 180;
                text.align = "center";
                text.pos(0, 104);
                slot.addChild(text);
            });
        }

        refresh() {
            const state = this.app.model.state;
            this.energyBadge._value.text = `${state.energy}`;
            this.coinBadge._value.text = `${state.coins}`;
            this.startBtn._sub.text = `第${state.currentLevel}关`;
            this.monthlyText.text = `${state.monthlyProgress}/${state.monthlyTarget}`;
            const progressRatio = state.monthlyTarget === 0 ? 0 : state.monthlyProgress / state.monthlyTarget;
            UI.drawRoundRect(this.monthlyBar, lerp(60, 472, progressRatio), 34, 17, "#68b0ff", null, 0);
            this.pvpBtn._sub.text = state.pvpUnlocked ? "已开放，等待匹配" : "通关20关解锁";
            Laya.timer.callLater(this, () => this.app.prewarmLevels(state.currentLevel));
        }

        onStart() {
            this.app.model.consumeEnergy();
            this.app.showGame();
        }

        onPvp() {
            if (!this.app.model.state.pvpUnlocked) {
                UI.toast(this, "再闯 20 关后开放联机对抗", COLORS.accentDeep);
                return;
            }
            UI.toast(this, "PVP 原型预留中，当前先体验单机闯关", COLORS.primaryDeep);
        }
    }

    class ThemeModal extends Modal {
        constructor(app) {
            super(620, 980);
            this.app = app;
            this.build();
        }

        build() {
            const title = UI.label("主题与皮肤", 42, COLORS.primaryDeep, true);
            title.pos(220, 34);
            this.card.addChild(title);
            const close = UI.button("关闭", 116, 56, "#dfe9ff", "#ffffff", COLORS.primaryDeep);
            close.pos(470, 24);
            close.on(Laya.Event.CLICK, this, () => this.removeSelf());
            this.card.addChild(close);

            SKINS.forEach((skin, index) => {
                const panel = UI.roundRect(548, 150, 28, "#ffffff", "#dfe9ff", 4);
                panel.pos(36, 118 + index * 168);
                this.card.addChild(panel);
                const sample = UI.roundRect(120, 120, 26, skin.glow, null, 0);
                sample.pos(18, 15);
                panel.addChild(sample);
                if (skin.id === "mini_snake") {
                    const snakeSamples = [
                        { x: 24, y: 88 },
                        { x: 24, y: 60 },
                        { x: 48, y: 60 },
                        { x: 48, y: 42 },
                        { x: 78, y: 42 },
                        { x: 78, y: 72 },
                        { x: 96, y: 72 }
                    ];
                    drawSnakePolyline(sample.graphics, snakeSamples, 10, skin, 24);
                    drawSnakeHead(sample.graphics, snakeSamples[snakeSamples.length - 1], snakeSamples[snakeSamples.length - 2], 10, skin, 24);
                } else {
                    sample.graphics.drawLine(24, 88, 24, 42, skin.color, 12);
                    sample.graphics.drawLine(24, 42, 78, 42, skin.color, 12);
                    sample.graphics.drawLine(78, 42, 78, 72, skin.color, 12);
                    sample.graphics.drawLine(78, 72, 96, 72, skin.color, 12);
                    sample.graphics.drawLine(96, 72, 82, 60, skin.highlight, 8);
                    sample.graphics.drawLine(96, 72, 82, 84, skin.highlight, 8);
                }

                const name = UI.label(skin.name, 32, COLORS.ink, true);
                name.pos(160, 22);
                panel.addChild(name);
                const desc = UI.label(
                    skin.unlock === "default" ? "初始皮肤" : skin.unlock === "signin" ? "七日签到解锁" : `金币解锁：${skin.price}`,
                    24,
                    COLORS.inkSoft,
                    false
                );
                desc.pos(160, 66);
                panel.addChild(desc);

                const state = this.app.model.state;
                let buttonText = "使用";
                let fill = "#6bb7ff";
                if (state.selectedSkin === skin.id) {
                    buttonText = "当前使用";
                    fill = "#6ccf8c";
                } else if (!state.skins[skin.id]) {
                    buttonText = skin.unlock === "signin" ? "签到解锁" : "购买";
                    fill = skin.unlock === "signin" ? "#b6c5e6" : "#f6b453";
                }
                const button = UI.button(buttonText, 146, 66, fill, "#ffffff", "#ffffff");
                button.pos(378, 44);
                panel.addChild(button);
                button.on(Laya.Event.CLICK, this, () => {
                    if (skin.unlock === "signin" && !this.app.model.state.skins[skin.id]) {
                        UI.toast(this, "这个皮肤需要七日签到获取", COLORS.primaryDeep);
                        return;
                    }
                    const result = this.app.model.unlockSkin(skin.id);
                    if (!result.ok) {
                        UI.toast(this, `金币不足，还差 ${result.needCoins}`, COLORS.danger);
                        return;
                    }
                    this.app.refreshActiveScene();
                    this.removeSelf();
                    UI.toast(this.app.root, result.unlocked ? "皮肤解锁并已装备" : "皮肤已切换", COLORS.success);
                });
            });
        }
    }

    class DailyModal extends Modal {
        constructor(app) {
            super(620, 860);
            this.app = app;
            this.build();
        }

        build() {
            const title = UI.label("签到与每日任务", 40, COLORS.primaryDeep, true);
            title.pos(168, 34);
            this.card.addChild(title);

            const close = UI.button("关闭", 116, 56, "#dfe9ff", "#ffffff", COLORS.primaryDeep);
            close.pos(470, 24);
            close.on(Laya.Event.CLICK, this, () => this.removeSelf());
            this.card.addChild(close);

            const signPanel = UI.roundRect(552, 290, 30, "#ffffff", "#dfe9ff", 4);
            signPanel.pos(34, 104);
            this.card.addChild(signPanel);
            const signTitle = UI.label("七日签到", 34, COLORS.ink, true);
            signTitle.pos(24, 20);
            signPanel.addChild(signTitle);
            for (let i = 0; i < 7; i += 1) {
                const item = UI.roundRect(68, 132, 18, "#eff5ff", "#dbe6ff", 3);
                const row = i < 4 ? 0 : 1;
                const col = i < 4 ? i : i - 4;
                item.pos(24 + col * 130, 72 + row * 146);
                signPanel.addChild(item);
                const day = UI.label(`Day ${i + 1}`, 20, COLORS.primaryDeep, true);
                day.width = 68;
                day.align = "center";
                day.pos(0, 10);
                item.addChild(day);
                const reward = UI.label(SIGNIN_REWARDS[i].type === "skin" ? "皮肤" : `${SIGNIN_REWARDS[i].amount}`, 26, COLORS.accentDeep, true);
                reward.width = 68;
                reward.align = "center";
                reward.pos(0, 56);
                item.addChild(reward);
                const state = this.app.model.state;
                if (i < state.signinCount) {
                    const ok = UI.label("已领", 22, COLORS.success, true);
                    ok.width = 68;
                    ok.align = "center";
                    ok.pos(0, 96);
                    item.addChild(ok);
                }
            }
            const claimBtn = UI.button(this.app.model.canClaimSignin() ? "领取签到" : "今日已签到", 180, 68, this.app.model.canClaimSignin() ? "#f6b453" : "#b6c5e6", "#ffffff", "#ffffff");
            claimBtn.pos(348, 206);
            signPanel.addChild(claimBtn);
            claimBtn.on(Laya.Event.CLICK, this, () => {
                const reward = this.app.model.claimSignin();
                if (!reward) {
                    UI.toast(this, "今天已经签到过了", COLORS.primaryDeep);
                    return;
                }
                this.app.refreshActiveScene();
                this.removeSelf();
                UI.toast(this.app.root, `签到成功：${reward.label}`, COLORS.success);
            });

            const taskPanel = UI.roundRect(552, 360, 30, "#ffffff", "#dfe9ff", 4);
            taskPanel.pos(34, 428);
            this.card.addChild(taskPanel);
            const taskTitle = UI.label("每日任务", 34, COLORS.ink, true);
            taskTitle.pos(24, 20);
            taskPanel.addChild(taskTitle);
            DAILY_TASKS.forEach((task, index) => {
                const line = UI.roundRect(508, 88, 24, "#eff5ff", null, 0);
                line.pos(22, 74 + index * 102);
                taskPanel.addChild(line);
                const name = UI.label(task.label, 28, COLORS.ink, true);
                name.pos(18, 24);
                line.addChild(name);
                const reward = UI.label(`奖励 ${task.reward.amount}${task.reward.type === "coins" ? "金币" : task.reward.type === "hint" ? "提示" : ""}`, 22, COLORS.inkSoft, false);
                reward.pos(18, 52);
                line.addChild(reward);
                const daily = this.app.model.state.daily;
                const done = daily[`${task.id}Done`];
                const claimed = daily[`${task.id}Claimed`];
                let btnText = claimed ? "已领取" : done ? "领取" : "进行中";
                let fill = claimed ? "#b6c5e6" : done ? "#6ccf8c" : "#7aa9ea";
                const btn = UI.button(btnText, 128, 54, fill, "#ffffff", "#ffffff");
                btn.pos(360, 17);
                line.addChild(btn);
                btn.on(Laya.Event.CLICK, this, () => {
                    if (!done || claimed) {
                        UI.toast(this, claimed ? "这个奖励已经领取过了" : "还没完成这个任务", COLORS.primaryDeep);
                        return;
                    }
                    const result = this.app.model.claimTask(task.id);
                    if (!result) {
                        return;
                    }
                    this.app.refreshActiveScene();
                    this.removeSelf();
                    UI.toast(this.app.root, "任务奖励已发放", COLORS.success);
                });
            });
        }
    }

    class GameScene extends Laya.Sprite {
        constructor(app) {
            super();
            this.app = app;
            this.scaleValue = 1;
            this.combo = 0;
            this.bestCombo = 0;
            this.elapsedSeconds = 0;
            this.hearts = 3;
            this.isBusy = false;
            this.helperEnabled = false;
            this.hintMode = false;
            this.pathSprites = {};
            this.customConfig = this.app.pendingCustomGameConfig || null;
            this.customCampaignConfig = this.app.pendingCustomCampaignConfig || null;
            this.size(GAME_WIDTH, GAME_HEIGHT);
            this.build();
            this.loadLevel(this.customConfig ? 0 : this.customCampaignConfig ? this.customCampaignConfig.currentLevel : this.app.model.state.currentLevel);
        }

        build() {
            this.graphics.drawRect(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.bg);
            const top = UI.roundRect(GAME_WIDTH, 240, 0, "#b2c6ea", null, 0);
            this.addChild(top);

            const homeBtn = UI.roundRect(76, 76, 38, "#63bef7", "#ffffff", 6);
            homeBtn.pos(26, 70);
            homeBtn.mouseEnabled = true;
            this.addChild(homeBtn);
            const homeIcon = UI.label("⌂", 34, "#ffffff", true);
            homeIcon.width = 76;
            homeIcon.height = 76;
            homeIcon.align = "center";
            homeBtn.addChild(homeIcon);
            homeBtn.on(Laya.Event.CLICK, this, this.goHome);

            const eyeBtn = UI.roundRect(76, 76, 38, "#63bef7", "#ffffff", 6);
            eyeBtn.pos(120, 70);
            eyeBtn.mouseEnabled = true;
            this.addChild(eyeBtn);
            const eyeIcon = UI.label("◉", 30, "#ffffff", true);
            eyeIcon.width = 76;
            eyeIcon.height = 76;
            eyeIcon.align = "center";
            eyeBtn.addChild(eyeIcon);
            eyeBtn.on(Laya.Event.CLICK, this, () => {
                this.helperEnabled = !this.helperEnabled;
                this.refreshHelperDots();
            });

            this.levelText = UI.label("关卡: 6", 46, "#ffffff", true);
            this.levelText.stroke = 6;
            this.levelText.strokeColor = "#8aa3ca";
            this.levelText.anchorX = 0.5;
            this.levelText.pos(GAME_WIDTH / 2, 76);
            this.addChild(this.levelText);

            this.heartText = UI.label("❤ ❤ ❤", 52, "#ff5e76", true);
            this.heartText.anchorX = 0.5;
            this.heartText.pos(GAME_WIDTH / 2, 130);
            this.addChild(this.heartText);

            const more = UI.roundRect(154, 66, 33, "rgba(133,153,186,0.45)", null, 0);
            more.pos(564, 74);
            this.addChild(more);
            const dot = UI.label("···", 44, "#ffffff", true);
            dot.width = 90;
            dot.height = 66;
            dot.align = "center";
            more.addChild(dot);
            const ring = UI.label("◎", 32, "#ffffff", true);
            ring.pos(112, 16);
            more.addChild(ring);

            this.comboText = UI.label("COMBO x0", 48, "#f5c248", true);
            this.comboText.stroke = 6;
            this.comboText.strokeColor = "#9a5c0b";
            this.comboText.pos(28, 252);
            this.addChild(this.comboText);

            this.comboBarBg = UI.roundRect(286, 22, 11, "#f0e7b9", null, 0);
            this.comboBarBg.pos(28, 208);
            this.addChild(this.comboBarBg);
            this.comboBar = UI.roundRect(186, 22, 11, "#f5d868", null, 0);
            this.comboBar.pos(28, 208);
            this.addChild(this.comboBar);
            const fever = UI.label("!!", 36, "#ff7a72", true);
            fever.pos(280, 188);
            this.addChild(fever);

            const timerIcon = UI.roundRect(110, 48, 22, "#6d8fc5", null, 0);
            timerIcon.pos(332, 198);
            this.addChild(timerIcon);
            const clock = UI.label("◷", 28, "#f6d05b", true);
            clock.pos(12, 10);
            timerIcon.addChild(clock);
            this.timerText = UI.label("00:00", 26, "#ffffff", true);
            this.timerText.pos(42, 10);
            timerIcon.addChild(this.timerText);

            this.boardFrame = UI.roundRect(750, 1100, 0, "#ffffff", null, 0);
            this.boardFrame.pos(0, 240);
            this.boardFrame.mouseEnabled = true;
            this.boardFrame.scrollRect = new Laya.Rectangle(0, 0, 750, 1100);
            this.boardFrame.on(Laya.Event.MOUSE_DOWN, this, this.onBoardPointerDown);
            this.addChild(this.boardFrame);

            this.board = new Laya.Sprite();
            this.board.pos(this.boardFrame.width / 2, this.boardFrame.height / 2);
            this.board.pivot(0, 0);
            this.boardFrame.addChild(this.board);

            this.helperLayer = new Laya.Sprite();
            this.board.addChild(this.helperLayer);

            this.pathLayer = new Laya.Sprite();
            this.board.addChild(this.pathLayer);

            const bottom = UI.roundRect(750, 164, 0, "#b0c5ea", null, 0);
            bottom.pos(0, 1460);
            this.addChild(bottom);

            this.hintBtn = UI.roundRect(110, 110, 55, "#ffffff", "#dce7ff", 4);
            this.hintBtn.pos(14, 1488);
            this.hintBtn.mouseEnabled = true;
            this.addChild(this.hintBtn);
            const bulb = UI.label("💡", 44, COLORS.primaryDeep, true);
            bulb.width = 110;
            bulb.height = 60;
            bulb.align = "center";
            bulb.pos(0, 8);
            bulb.mouseEnabled = false;
            this.hintBtn.addChild(bulb);
            const hintText = UI.label("提示", 28, COLORS.primaryDeep, true);
            hintText.width = 110;
            hintText.align = "center";
            hintText.pos(0, 72);
            hintText.mouseEnabled = false;
            this.hintBtn.addChild(hintText);
            this.hintBtn.on(Laya.Event.CLICK, this, this.useHint);
            this.hintBtn.on(Laya.Event.MOUSE_DOWN, this, this.useHint);

            this.helperBtn = UI.roundRect(110, 110, 55, "#ffffff", "#dce7ff", 4);
            this.helperBtn.pos(626, 1488);
            this.helperBtn.mouseEnabled = true;
            this.addChild(this.helperBtn);
            const hash = UI.label("#", 44, COLORS.primaryDeep, true);
            hash.width = 110;
            hash.height = 60;
            hash.align = "center";
            hash.pos(0, 8);
            this.helperBtn.addChild(hash);
            const helperText = UI.label("辅助线", 24, COLORS.primaryDeep, true);
            helperText.width = 110;
            helperText.align = "center";
            helperText.pos(0, 72);
            this.helperBtn.addChild(helperText);
            this.helperBtn.on(Laya.Event.CLICK, this, this.useHelper);

            this.zoomWrap = UI.roundRect(390, 90, 45, "#f8fbff", "#dce7ff", 4);
            this.zoomWrap.pos(180, 1498);
            this.addChild(this.zoomWrap);

            const minus = UI.label("⊖", 42, COLORS.primaryDeep, true);
            minus.pos(16, 22);
            minus.width = 48;
            minus.height = 48;
            minus.mouseEnabled = true;
            this.zoomWrap.addChild(minus);
            const plus = UI.label("⊕", 42, COLORS.primaryDeep, true);
            plus.pos(338, 22);
            plus.width = 48;
            plus.height = 48;
            plus.mouseEnabled = true;
            this.zoomWrap.addChild(plus);
            minus.on(Laya.Event.CLICK, this, (event) => {
                this.nudgeScale(-1);
                if (event && event.stopPropagation) {
                    event.stopPropagation();
                }
            });
            plus.on(Laya.Event.CLICK, this, (event) => {
                this.nudgeScale(1);
                if (event && event.stopPropagation) {
                    event.stopPropagation();
                }
            });

            this.zoomTrack = UI.roundRect(220, 14, 7, "#bcbfc9", null, 0);
            this.zoomTrack.pos(84, 38);
            this.zoomWrap.addChild(this.zoomTrack);
            this.zoomFill = UI.roundRect(110, 14, 7, "#67cf73", null, 0);
            this.zoomFill.pos(84, 38);
            this.zoomWrap.addChild(this.zoomFill);
            this.zoomKnob = UI.roundRect(54, 54, 27, "#ffffff", "#dce7ff", 4);
            this.zoomKnob.pos(170, 18);
            this.zoomKnob.mouseEnabled = true;
            this.zoomWrap.addChild(this.zoomKnob);
            this.bindSlider();

        }

        bindSlider() {
            const updateFromLocalX = (localX) => {
                const ratio = clamp((localX - 84) / 220, 0, 1);
                this.setScaleValue(lerp(MIN_BOARD_SCALE, MAX_BOARD_SCALE, ratio));
            };
            this.zoomWrap.on(Laya.Event.MOUSE_DOWN, this, (event) => {
                const point = this.zoomWrap.globalToLocal(new Laya.Point(Laya.stage.mouseX, Laya.stage.mouseY));
                if (point.x < 84 || point.x > 304) {
                    if (event && event.stopPropagation) {
                        event.stopPropagation();
                    }
                    return;
                }
                updateFromLocalX(point.x);
                const moveHandler = () => {
                    const moving = this.zoomWrap.globalToLocal(new Laya.Point(Laya.stage.mouseX, Laya.stage.mouseY));
                    if (moving.x >= 84 && moving.x <= 304) {
                        updateFromLocalX(moving.x);
                    }
                };
                Laya.stage.on(Laya.Event.MOUSE_MOVE, this, moveHandler);
                const end = () => {
                    Laya.stage.off(Laya.Event.MOUSE_MOVE, this, moveHandler);
                    Laya.stage.off(Laya.Event.MOUSE_UP, this, end);
                    Laya.stage.off(Laya.Event.MOUSE_OUT, this, end);
                };
                Laya.stage.on(Laya.Event.MOUSE_UP, this, end);
                Laya.stage.on(Laya.Event.MOUSE_OUT, this, end);
                if (event && event.stopPropagation) {
                    event.stopPropagation();
                }
            });
        }

        syncZoomSlider() {
            const ratio = clamp((this.scaleValue - MIN_BOARD_SCALE) / (MAX_BOARD_SCALE - MIN_BOARD_SCALE), 0, 1);
            UI.drawRoundRect(this.zoomFill, 220 * ratio, 14, 7, "#67cf73", null, 0);
            this.zoomKnob.x = 84 + 220 * ratio - 27;
        }

        getNearestScaleStepIndex() {
            let bestIndex = 0;
            let bestDistance = Infinity;
            for (let i = 0; i < BOARD_SCALE_STEPS.length; i += 1) {
                const distance = Math.abs(BOARD_SCALE_STEPS[i] - this.scaleValue);
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestIndex = i;
                }
            }
            return bestIndex;
        }

        nudgeScale(direction) {
            const index = this.getNearestScaleStepIndex();
            const nextIndex = clamp(index + direction, 0, BOARD_SCALE_STEPS.length - 1);
            this.setScaleValue(BOARD_SCALE_STEPS[nextIndex]);
        }

        setScaleValue(scaleValue) {
            this.scaleValue = clamp(scaleValue, MIN_BOARD_SCALE, MAX_BOARD_SCALE);
            this.syncZoomSlider();
            this.applyBoardScale();
        }

        loadLevel(levelNumber) {
            this.level = this.customConfig
                ? LevelFactory.buildCustomLevel(this.customConfig)
                : this.customCampaignConfig
                    ? LevelFactory.buildCustomCampaignLevel(levelNumber, this.customCampaignConfig.totalLevels)
                    : LevelFactory.create(levelNumber);
            if (!this.customConfig && !this.customCampaignConfig) {
                this.app.prewarmLevels(levelNumber + 1);
            }
            this.combo = 0;
            this.bestCombo = 0;
            this.hearts = this.app.model.state.hearts;
            this.elapsedSeconds = 0;
            this.boardOffsetX = 0;
            this.isBoardDragging = false;
            this.boardDragMoved = false;
            this.levelText.text = this.customConfig
                ? `自定义 ${this.customConfig.difficulty}/${this.customConfig.arrowCount}`
                : this.customCampaignConfig
                    ? `自定义关卡: ${levelNumber}/${this.customCampaignConfig.totalLevels}`
                    : `关卡: ${levelNumber}`;
            this.setHeartText();
            this.timerText.text = formatTime(this.elapsedSeconds);
            this.hintMode = false;
            this.helperEnabled = false;
            this.pathSprites = {};
            this.boardSize = this.getBoardSize();
            this.scaleValue = this.getDefaultBoardScale();
            this.syncZoomSlider();
            this.pathLayer.removeChildren();
            this.helperLayer.graphics.clear();
            this.board.pos(this.boardFrame.width / 2, this.boardFrame.height / 2);
            this.buildBoard();
            this.updateAvailability();
            this.refreshCombo();
            this.applyBoardScale();
            Laya.timer.clear(this, this.tick);
            Laya.timer.loop(1000, this, this.tick);
        }

        getBoardSize() {
            if (!this.level) {
                return DEFAULT_BOARD_SIZE;
            }
            if (!this.customConfig) {
                return DEFAULT_BOARD_SIZE;
            }
            return Math.max(DEFAULT_BOARD_SIZE, this.level.grid * CUSTOM_MIN_CELL_SIZE);
        }

        getDefaultBoardScale() {
            if (!this.customConfig) {
                return 1;
            }
            const fitScale = Math.min(this.boardFrame.width / this.boardSize, this.boardFrame.height / this.boardSize) * 0.92;
            return clamp(fitScale, MIN_BOARD_SCALE, 1);
        }

        buildBoard() {
            const grid = this.level.grid;
            const cell = this.boardSize / grid;
            this.cellSize = cell;
            this.boardOrigin = {
                x: -this.boardSize / 2,
                y: -this.boardSize / 2
            };
            for (let i = 0; i < this.level.paths.length; i += 1) {
                const path = this.level.paths[i];
                const sprite = new Laya.Sprite();
                sprite.alpha = 1;
                sprite.mouseEnabled = true;
                this.pathLayer.addChild(sprite);
                path.sprite = sprite;
                path.slideProgress = 0;
                path.sliding = false;
                path.hinted = false;
                path.pixelPoints = this.pathPointsToPixels(path);
                path.pathCells = LevelFactory.collectPathCells(path.points);
                path.pathCellSet = new Set(path.pathCells);
                this.buildPathMetrics(path);
                this.pathSprites[path.id] = sprite;
                sprite.on(Laya.Event.MOUSE_DOWN, this, (event) => this.onSpriteTap(path, event));
                this.drawPath(path);
            }
        }

        getSkin() {
            return getSkinById(this.app.model.state.selectedSkin);
        }

        pathPointsToPixels(path) {
            return path.points.map((pt) => ({
                x: this.boardOrigin.x + pt.x * this.cellSize,
                y: this.boardOrigin.y + pt.y * this.cellSize
            }));
        }

        buildPathMetrics(path) {
            const pts = path.pixelPoints || this.pathPointsToPixels(path);
            const segmentLengths = [];
            const pointDistances = [0];
            let totalLength = 0;
            for (let i = 0; i < pts.length - 1; i += 1) {
                const dx = pts[i + 1].x - pts[i].x;
                const dy = pts[i + 1].y - pts[i].y;
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                segmentLengths.push(len);
                totalLength += len;
                pointDistances.push(totalLength);
            }
            path.segmentLengths = segmentLengths;
            path.pointDistances = pointDistances;
            path.totalLength = totalLength;
        }

        samplePathPoint(path, distance) {
            const pts = path.pixelPoints;
            const distances = path.pointDistances;
            if (distance <= 0) {
                return {
                    x: pts[0].x,
                    y: pts[0].y
                };
            }
            if (distance >= path.totalLength) {
                const head = pts[pts.length - 1];
                const prev = pts[pts.length - 2];
                const dx = head.x - prev.x;
                const dy = head.y - prev.y;
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                const extra = distance - path.totalLength;
                return {
                    x: head.x + dx / len * extra,
                    y: head.y + dy / len * extra
                };
            }
            for (let i = 0; i < distances.length - 1; i += 1) {
                if (distance <= distances[i + 1]) {
                    const start = pts[i];
                    const end = pts[i + 1];
                    const span = distances[i + 1] - distances[i] || 1;
                    const t = (distance - distances[i]) / span;
                    return {
                        x: lerp(start.x, end.x, t),
                        y: lerp(start.y, end.y, t)
                    };
                }
            }
            return {
                x: pts[pts.length - 1].x,
                y: pts[pts.length - 1].y
            };
        }

        getRenderedPoints(path) {
            const pts = path.pixelPoints || this.pathPointsToPixels(path);
            if (!path.sliding || path.slideProgress <= 0) {
                return pts.map((pt) => ({
                    x: pt.x,
                    y: pt.y
                }));
            }
            return path.pointDistances.map((distance) => this.samplePathPoint(path, distance + path.slideProgress));
        }

        getBodySamples(path) {
            const spacing = Math.max(2.5, this.cellSize * 0.12);
            const samples = [];
            const start = path.slideProgress || 0;
            const end = start + path.totalLength;
            for (let distance = start; distance <= end; distance += spacing) {
                samples.push(this.samplePathPoint(path, distance));
            }
            const tail = this.samplePathPoint(path, end);
            const last = samples[samples.length - 1];
            if (!last || Math.abs(last.x - tail.x) > 0.5 || Math.abs(last.y - tail.y) > 0.5) {
                samples.push(tail);
            }
            return samples;
        }

        updatePathHitArea(path, pts) {
            const padding = 24;
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            pts.forEach((pt) => {
                minX = Math.min(minX, pt.x);
                minY = Math.min(minY, pt.y);
                maxX = Math.max(maxX, pt.x);
                maxY = Math.max(maxY, pt.y);
            });
            path.sprite.hitArea = new Laya.Rectangle(minX - padding, minY - padding, maxX - minX + padding * 2, maxY - minY + padding * 2);
        }

        getTapThreshold() {
            return Math.max(16, this.cellSize * 2.6);
        }

        findClosestPathAt(localX, localY) {
            const threshold = this.getTapThreshold();
            let bestPath = null;
            let bestDistance = threshold;
            for (let i = 0; i < this.level.paths.length; i += 1) {
                const path = this.level.paths[i];
                if (!path.active || path.sliding || !path.hitSamples || path.hitSamples.length < 2) {
                    continue;
                }
                let minDistance = Infinity;
                for (let j = 0; j < path.hitSamples.length - 1; j += 1) {
                    const from = path.hitSamples[j];
                    const to = path.hitSamples[j + 1];
                    const distance = distanceToSegment(localX, localY, from.x, from.y, to.x, to.y);
                    if (distance < minDistance) {
                        minDistance = distance;
                    }
                    if (minDistance <= 2) {
                        break;
                    }
                }
                if (minDistance <= bestDistance) {
                    bestDistance = minDistance;
                    bestPath = path;
                }
            }
            return bestPath;
        }

        getPathDistanceAt(path, localX, localY) {
            if (!path || !path.active || path.sliding || !path.hitSamples || path.hitSamples.length < 2) {
                return Infinity;
            }
            let minDistance = Infinity;
            for (let i = 0; i < path.hitSamples.length - 1; i += 1) {
                const from = path.hitSamples[i];
                const to = path.hitSamples[i + 1];
                const distance = distanceToSegment(localX, localY, from.x, from.y, to.x, to.y);
                if (distance < minDistance) {
                    minDistance = distance;
                }
                if (minDistance <= 2) {
                    break;
                }
            }
            return minDistance;
        }

        onBoardTap(event) {
            if (this.isBusy) {
                return;
            }
            const localPoint = this.board.globalToLocal(new Laya.Point(Laya.stage.mouseX, Laya.stage.mouseY));
            if (localPoint.x < this.boardOrigin.x - 20 || localPoint.x > this.boardOrigin.x + this.boardSize + 20 || localPoint.y < this.boardOrigin.y - 20 || localPoint.y > this.boardOrigin.y + this.boardSize + 20) {
                return;
            }
            const tappedPath = this.findClosestPathAt(localPoint.x, localPoint.y);
            if (!tappedPath) {
                return;
            }
            this.onPathTap(tappedPath);
            if (event && event.stopPropagation) {
                event.stopPropagation();
            }
        }

        getBoardBounds() {
            const scaledWidth = this.boardSize * this.scaleValue;
            const scaledHeight = this.boardSize * this.scaleValue;
            const visibleWidth = this.boardFrame.width;
            const visibleHeight = this.boardFrame.height;
            const padding = Math.max(24, this.cellSize * 2.2);
            const overflowX = Math.max(0, (scaledWidth - visibleWidth) / 2) + padding;
            const overflowY = Math.max(0, (scaledHeight - visibleHeight) / 2) + padding;
            const centerX = this.boardFrame.width / 2;
            const centerY = this.boardFrame.height / 2;
            return {
                minX: centerX - overflowX,
                maxX: centerX + overflowX,
                minY: centerY - overflowY,
                maxY: centerY + overflowY
            };
        }

        canPanBoard() {
            return this.boardSize * this.scaleValue > this.boardFrame.width + 1 || this.boardSize * this.scaleValue > this.boardFrame.height + 1;
        }

        onBoardPointerDown(event) {
            if (this.isBusy) {
                return;
            }
            const localPoint = this.board.globalToLocal(new Laya.Point(Laya.stage.mouseX, Laya.stage.mouseY));
            const tappedPath = this.findClosestPathAt(localPoint.x, localPoint.y);
            if (tappedPath) {
                return;
            }
            if (!this.canPanBoard()) {
                return;
            }
            this.isBoardDragging = true;
            this.boardDragMoved = false;
            this.boardDragStartMouseX = Laya.stage.mouseX;
            this.boardDragStartMouseY = Laya.stage.mouseY;
            this.boardDragStartBoardX = this.board.x;
            this.boardDragStartBoardY = this.board.y;
            const moveHandler = () => this.onBoardPointerMove();
            const endHandler = () => this.onBoardPointerUp();
            this._boardMoveHandler = moveHandler;
            this._boardEndHandler = endHandler;
            Laya.stage.on(Laya.Event.MOUSE_MOVE, this, moveHandler);
            Laya.stage.on(Laya.Event.MOUSE_UP, this, endHandler);
            Laya.stage.on(Laya.Event.MOUSE_OUT, this, endHandler);
            if (event && event.stopPropagation) {
                event.stopPropagation();
            }
        }

        onBoardPointerMove() {
            if (!this.isBoardDragging) {
                return;
            }
            const deltaX = Laya.stage.mouseX - this.boardDragStartMouseX;
            const deltaY = Laya.stage.mouseY - this.boardDragStartMouseY;
            if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
                this.boardDragMoved = true;
            }
            const bounds = this.getBoardBounds();
            this.board.x = clamp(this.boardDragStartBoardX + deltaX, bounds.minX, bounds.maxX);
            this.board.y = clamp(this.boardDragStartBoardY + deltaY, bounds.minY, bounds.maxY);
            this.refreshHelperDots();
        }

        onBoardPointerUp() {
            if (!this.isBoardDragging) {
                return;
            }
            this.isBoardDragging = false;
            if (this._boardMoveHandler) {
                Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._boardMoveHandler);
                this._boardMoveHandler = null;
            }
            if (this._boardEndHandler) {
                Laya.stage.off(Laya.Event.MOUSE_UP, this, this._boardEndHandler);
                Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._boardEndHandler);
                this._boardEndHandler = null;
            }
        }

        onSpriteTap(path, event) {
            if (this.isBusy || !path.active || path.sliding) {
                return;
            }
            const localPoint = this.board.globalToLocal(new Laya.Point(Laya.stage.mouseX, Laya.stage.mouseY));
            const ownDistance = this.getPathDistanceAt(path, localPoint.x, localPoint.y);
            const threshold = this.getTapThreshold();
            const tappedPath = ownDistance <= threshold
                ? path
                : this.findClosestPathAt(localPoint.x, localPoint.y) || path;
            this.onPathTap(tappedPath);
            if (event && event.stopPropagation) {
                event.stopPropagation();
            }
        }

        drawPath(path) {
            const skin = this.getSkin();
            const pts = path.sliding
                ? this.getBodySamples(path)
                : path.cachedRenderedPoints || (path.cachedRenderedPoints = this.getRenderedPoints(path));
            const bodySamples = path.sliding
                ? pts
                : path.cachedBodySamples || (path.cachedBodySamples = samplePolyline(
                    buildSmoothPolyline(pts, Math.max(2.5, this.cellSize * 0.2), 8),
                    Math.max(2.5, this.cellSize * 0.12)
                ));
            const sprite = path.sprite;
            sprite.graphics.clear();
            if (!path.active) {
                return;
            }
            if (!path.sliding) {
                path.hitSamples = bodySamples;
                if (!path.hitAreaInitialized) {
                    this.updatePathHitArea(path, bodySamples);
                    path.hitAreaInitialized = true;
                }
            }
            const isHinted = !!path.hinted;
            const renderSkin = skin.id === "mini_snake" ? getMiniSnakeSkin(path, skin) : skin;
            const color = path.highlighted ? renderSkin.highlight : isHinted ? COLORS.hintInk : renderSkin.color;
            const width = Math.max(5, this.cellSize * 0.22);
            if (path.sliding) {
                const pulse = 0.7 + 0.3 * Math.sin((path.slideProgress || 0) / Math.max(18, this.cellSize * 0.8));
                const outerGlowWidth = width + Math.max(12, this.cellSize * 0.55) * pulse;
                const innerGlowWidth = width + Math.max(6, this.cellSize * 0.24) * pulse;
                for (let i = 0; i < bodySamples.length - 1; i += 1) {
                    sprite.graphics.drawLine(bodySamples[i].x, bodySamples[i].y, bodySamples[i + 1].x, bodySamples[i + 1].y, "#ff8a96", outerGlowWidth);
                }
                for (let i = 0; i < bodySamples.length - 1; i += 1) {
                    sprite.graphics.drawLine(bodySamples[i].x, bodySamples[i].y, bodySamples[i + 1].x, bodySamples[i + 1].y, "#ffd1d6", innerGlowWidth);
                }
            }
            if (isHinted) {
                const glowWidth = width + Math.max(6, this.cellSize * 0.35);
                for (let i = 0; i < bodySamples.length - 1; i += 1) {
                    sprite.graphics.drawLine(bodySamples[i].x, bodySamples[i].y, bodySamples[i + 1].x, bodySamples[i + 1].y, COLORS.hintGlow, glowWidth);
                }
            }
            if (skin.id === "mini_snake") {
                drawSnakePolyline(sprite.graphics, bodySamples, width, renderSkin, this.cellSize);
                const lastSnake = bodySamples[bodySamples.length - 1] || pts[pts.length - 1];
                const prevSnake = bodySamples[bodySamples.length - 2] || pts[pts.length - 2];
                drawSnakeHead(sprite.graphics, lastSnake, prevSnake, width, renderSkin, this.cellSize);
                return;
            }
            for (let i = 0; i < bodySamples.length - 1; i += 1) {
                sprite.graphics.drawLine(bodySamples[i].x, bodySamples[i].y, bodySamples[i + 1].x, bodySamples[i + 1].y, color, width);
            }
            const last = bodySamples[bodySamples.length - 1] || pts[pts.length - 1];
            const prev = bodySamples[bodySamples.length - 2] || pts[pts.length - 2];
            const dx = last.x - prev.x;
            const dy = last.y - prev.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const arrowSize = Math.max(8, width * 1.85);
            if (path.sliding) {
                drawArrowsOnPolyline(sprite.graphics, bodySamples, Math.max(this.cellSize * 0.9, 18), Math.max(8, width * 1.6), "#ff6677");
            }
            drawArrowsOnPolyline(sprite.graphics, bodySamples, Math.max(this.cellSize * 0.9, 18), Math.max(6, width * 1.2), color);
            const left = {
                x: last.x - ux * arrowSize - uy * arrowSize * 0.75,
                y: last.y - uy * arrowSize + ux * arrowSize * 0.75
            };
            const right = {
                x: last.x - ux * arrowSize + uy * arrowSize * 0.75,
                y: last.y - uy * arrowSize - ux * arrowSize * 0.75
            };
            if (path.sliding) {
                const glowArrowSize = arrowSize + Math.max(5, this.cellSize * 0.18);
                const glowLeft = {
                    x: last.x - ux * glowArrowSize - uy * glowArrowSize * 0.82,
                    y: last.y - uy * glowArrowSize + ux * glowArrowSize * 0.82
                };
                const glowRight = {
                    x: last.x - ux * glowArrowSize + uy * glowArrowSize * 0.82,
                    y: last.y - uy * glowArrowSize - ux * glowArrowSize * 0.82
                };
                sprite.graphics.drawPoly(0, 0, [last.x, last.y, glowLeft.x, glowLeft.y, glowRight.x, glowRight.y], "#ff8a96");
            }
            sprite.graphics.drawPoly(0, 0, [last.x, last.y, left.x, left.y, right.x, right.y], color);
        }

        buildOccupancyCounts() {
            const occupied = new Map();
            for (let i = 0; i < this.level.paths.length; i += 1) {
                const path = this.level.paths[i];
                if (!path.active || path.sliding || !path.pathCells) {
                    continue;
                }
                for (let j = 0; j < path.pathCells.length; j += 1) {
                    const key = path.pathCells[j];
                    occupied.set(key, (occupied.get(key) || 0) + 1);
                }
            }
            return occupied;
        }

        pathCanExit(path, occupiedCounts) {
            const head = path.points[path.points.length - 1];
            const occupied = occupiedCounts || this.buildOccupancyCounts();
            let x = head.x + path.exit.x;
            let y = head.y + path.exit.y;
            while (x >= 0 && x <= this.level.grid && y >= 0 && y <= this.level.grid) {
                const key = `${x},${y}`;
                const occupiedCount = occupied.get(key) || 0;
                const selfCount = path.pathCellSet && path.pathCellSet.has(key) ? 1 : 0;
                if (occupiedCount > selfCount) {
                    return false;
                }
                x += path.exit.x;
                y += path.exit.y;
            }
            return true;
        }

        updateAvailability() {
            const occupied = this.buildOccupancyCounts();
            this.level.paths.forEach((path) => {
                path.available = path.active && !path.sliding && this.pathCanExit(path, occupied);
                path.hinted = this.hintMode && path.available;
                this.drawPath(path);
            });
            this.refreshHelperDots();
        }

        refreshHintHighlights() {
            let availableCount = 0;
            const occupied = this.buildOccupancyCounts();
            this.level.paths.forEach((path) => {
                path.available = path.active && !path.sliding && this.pathCanExit(path, occupied);
                path.hinted = this.hintMode && path.available;
                if (path.hinted) {
                    availableCount += 1;
                }
                this.drawPath(path);
            });
            this.refreshHelperDots();
            return availableCount;
        }

        refreshHelperDots() {
            this.helperLayer.graphics.clear();
            if (!this.helperEnabled || !this.level) {
                return;
            }
            const cols = this.level.boardCols || Math.floor(this.level.grid / 2);
            const rows = this.level.boardRows || Math.floor(this.level.grid / 2);
            const boardCells = Math.max(cols, rows);
            const offsetCol = Math.floor((boardCells - cols) / 2);
            const offsetRow = Math.floor((boardCells - rows) / 2);
            const left = -this.board.x;
            const right = this.boardFrame.width - this.board.x;
            const top = -this.board.y;
            const bottom = this.boardFrame.height - this.board.y;
            const lineColor = "#c0cff1";
            const lineWidth = Math.max(2, this.cellSize * 0.14);

            for (let col = 0; col < cols; col += 1) {
                const x = this.boardOrigin.x + (offsetCol + col) * this.cellSize * 2 + this.cellSize;
                this.helperLayer.graphics.drawLine(x, top, x, bottom, lineColor, lineWidth);
            }

            for (let row = 0; row < rows; row += 1) {
                const y = this.boardOrigin.y + (offsetRow + row) * this.cellSize * 2 + this.cellSize;
                this.helperLayer.graphics.drawLine(left, y, right, y, lineColor, lineWidth);
            }
        }

        applyBoardScale() {
            this.board.scale(this.scaleValue, this.scaleValue);
            const bounds = this.getBoardBounds();
            this.board.x = clamp(this.board.x, bounds.minX, bounds.maxX);
            this.board.y = clamp(this.board.y, bounds.minY, bounds.maxY);
            this.refreshHelperDots();
        }

        onPathTap(path) {
            if (this.isBusy || !path.active || path.sliding) {
                return;
            }
            const canExit = path.available === true ? true : this.pathCanExit(path);
            path.available = canExit;
            if (canExit) {
                this.removePath(path);
            } else {
                this.onMistake(path, "前方有其他蛇挡住了");
            }
        }

        removePath(path) {
            this.combo += 1;
            this.bestCombo = Math.max(this.bestCombo, this.combo);
            const sprite = path.sprite;
            const slideDistance = this.boardSize + 220;
            path.available = false;
            path.sliding = true;
            path.slideProgress = 0;
            sprite.mouseEnabled = false;
            this.refreshCombo();
            this.drawPath(path);
            const finishDistance = path.totalLength + slideDistance;
            const speed = this.cellSize * 1.8;
            const duration = clamp(finishDistance / speed * 18, 320, 620);
            const startTime = Date.now();
            const step = () => {
                const elapsed = Date.now() - startTime;
                const t = clamp(elapsed / duration, 0, 1);
                path.slideProgress = finishDistance * easeOutCubic(t);
                this.drawPath(path);
                if (t < 1) {
                    return;
                }
                Laya.timer.clear(path, step);
                path.active = false;
                path.sliding = false;
                sprite.removeSelf();
                Laya.timer.frameOnce(1, this, () => {
                    this.updateAvailability();
                    if (this.combo === 5) {
                        UI.toast(this, "厉害！", COLORS.primary);
                    } else if (this.combo === 11) {
                        UI.toast(this, "不可思议！", COLORS.primary);
                    }
                    if (this.level.paths.every((item) => !item.active)) {
                        this.winLevel();
                    }
                });
            };
            Laya.timer.frameLoop(1, path, step);
        }

        onMistake(path, message) {
            this.combo = 0;
            this.refreshCombo();
            this.hearts -= 1;
            this.setHeartText();
            path.highlighted = true;
            this.drawPath(path);
            Laya.timer.once(220, this, () => {
                path.highlighted = false;
                this.drawPath(path);
            });
            if (this.hearts <= 0) {
                this.failLevel("红心耗尽");
            } else {
                UI.toast(this, message || "点到的不是可操作蛇身", COLORS.danger);
            }
        }

        useHint(event) {
            if (event && event.stopPropagation) {
                event.stopPropagation();
            }
            if (this.hintMode) {
                this.hintMode = false;
                this.refreshHintHighlights();
                UI.toast(this, "提示已关闭", COLORS.primaryDeep);
                return;
            }
            this.app.model.useHint();
            this.hintMode = true;
            const availableCount = this.refreshHintHighlights();
            if (!availableCount) {
                this.hintMode = false;
                this.refreshHintHighlights();
                UI.toast(this, "当前没有可提示对象", COLORS.primaryDeep);
                return;
            }
            UI.toast(this, `已标出 ${availableCount} 条可直接滑出的蛇`, COLORS.success);
        }

        useHelper() {
            if (!this.helperEnabled) {
                if (!this.app.model.useHelper()) {
                    UI.toast(this, "辅助线不足，金币也不够啦", COLORS.danger);
                    return;
                }
            }
            this.helperEnabled = !this.helperEnabled;
            this.refreshHelperDots();
            UI.toast(this, this.helperEnabled ? "辅助线已开启" : "辅助线已关闭", COLORS.primaryDeep);
        }

        refreshCombo() {
            this.comboText.text = `COMBO x${this.combo}`;
            const ratio = clamp(this.combo / 12, 0, 1);
            UI.drawRoundRect(this.comboBar, lerp(40, 286, ratio), 22, 11, "#f5d868", null, 0);
        }

        setHeartText() {
            const hearts = [];
            for (let i = 0; i < this.hearts; i += 1) {
                hearts.push("❤");
            }
            this.heartText.text = hearts.join(" ");
        }

        tick() {
            this.elapsedSeconds += 1;
            this.timerText.text = formatTime(this.elapsedSeconds);
        }

        winLevel() {
            Laya.timer.clear(this, this.tick);
            this.app.model.markLevelComplete(this.level.number, this.bestCombo);
            this.showResultModal(true, `连击最高 x${this.bestCombo}`);
        }

        failLevel(reason) {
            Laya.timer.clear(this, this.tick);
            this.app.model.markLevelFailed();
            this.showResultModal(false, reason);
        }

        goHome() {
            if (this.isLeavingHome) {
                return;
            }
            this.isLeavingHome = true;
            Laya.timer.frameOnce(1, this, () => {
                this.app.showHome();
            });
        }

        showResultModal(isWin, detail) {
            this.isBusy = true;
            const isCampaignLastLevel = !!(isWin && this.customCampaignConfig && this.level.number >= this.customCampaignConfig.totalLevels);
            const modal = new Modal(520, 380);
            this.addChild(modal);
            const title = UI.label(isWin ? "闯关成功" : "挑战失败", 46, isWin ? COLORS.success : COLORS.danger, true);
            title.pos(160, 48);
            modal.card.addChild(title);
            const desc = UI.label(
                isWin ? `奖励金币 +${35 + this.bestCombo * 2}` : detail,
                30,
                COLORS.inkSoft,
                false
            );
            desc.width = 520;
            desc.align = "center";
            desc.pos(0, 128);
            modal.card.addChild(desc);
            const tip = UI.label(detail, 26, COLORS.primaryDeep, true);
            tip.width = 520;
            tip.align = "center";
            tip.pos(0, 174);
            modal.card.addChild(tip);

            const home = UI.button("回到主页", 170, 74, "#d9e8ff", "#ffffff", COLORS.primaryDeep);
            home.pos(70, 250);
            modal.card.addChild(home);
            home.on(Laya.Event.CLICK, this, this.goHome);

            const retry = UI.button(isWin ? (isCampaignLastLevel ? "完成挑战" : "下一关") : "重新挑战", 170, 74, isWin ? "#6ccf8c" : "#f6b453", "#ffffff", "#ffffff");
            retry.pos(280, 250);
            modal.card.addChild(retry);
            retry.on(Laya.Event.CLICK, this, () => {
                if (!isWin) {
                    this.app.model.consumeEnergy();
                } else if (isCampaignLastLevel) {
                    this.goHome();
                    return;
                } else {
                    if (!this.customConfig && !this.customCampaignConfig) {
                        this.app.model.setCurrentLevel(clamp(this.level.number + 1, 1, TOTAL_LEVELS));
                    }
                }
                const nextCampaignConfig = this.customCampaignConfig ? Object.assign({}, this.customCampaignConfig, {
                    currentLevel: isWin ? clamp(this.level.number + 1, 1, this.customCampaignConfig.totalLevels) : this.level.number
                }) : null;
                this.app.showGame(this.customConfig, nextCampaignConfig);
            });
        }

        dispose() {
            if (this.level && this.level.paths) {
                this.level.paths.forEach((path) => Laya.timer.clearAll(path));
            }
            Laya.timer.clearAll(this);
            Laya.stage.offAllCaller(this);
            this.offAll();
        }
    }

    class ArrowGameApp {
        constructor() {
            this.model = new StorageModel();
            this.model.ensureDailyState();
            this.root = new Laya.Sprite();
            Laya.stage.addChild(this.root);
            this.showHome();
        }

        clearRoot() {
            if (this.scene && this.scene.dispose) {
                this.scene.dispose();
            }
            this.root.removeChildren();
        }

        showHome() {
            this.pendingCustomGameConfig = null;
            this.pendingCustomCampaignConfig = null;
            this.clearRoot();
            this.scene = new HomeScene(this);
            this.root.addChild(this.scene);
        }

        showGame(customConfig = null, customCampaignConfig = null) {
            this.pendingCustomGameConfig = customConfig;
            this.pendingCustomCampaignConfig = customCampaignConfig;
            this.clearRoot();
            const loading = new Laya.Sprite();
            loading.size(GAME_WIDTH, GAME_HEIGHT);
            loading.graphics.drawRect(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.bg);
            const title = UI.label("关卡生成中...", 42, COLORS.primaryDeep, true);
            title.anchorX = 0.5;
            title.pos(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40);
            loading.addChild(title);
            const tip = UI.label("正在整理蛇阵，请稍候", 28, COLORS.inkSoft, false);
            tip.anchorX = 0.5;
            tip.pos(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20);
            loading.addChild(tip);
            this.root.addChild(loading);
            Laya.timer.frameOnce(1, this, () => {
                this.clearRoot();
                this.scene = new GameScene(this);
                this.root.addChild(this.scene);
            });
        }

        openThemeModal() {
            this.root.addChild(new ThemeModal(this));
        }

        openDailyModal() {
            this.root.addChild(new DailyModal(this));
        }

        openLevelSelectModal() {
            this.root.addChild(new LevelSelectModal(this));
        }

        openCustomGameModal() {
            this.root.addChild(new CustomGameModal(this));
        }

        openCustomLevelModal() {
            this.root.addChild(new CustomLevelModal(this));
        }

        startCustomGame(config) {
            this.model.consumeEnergy();
            this.showGame({
                difficulty: clamp(config.difficulty, 1, 10),
                arrowCount: clamp(config.arrowCount, 1, 500),
                lengthMultiplier: config.lengthMultiplier || 3
            });
        }

        startCustomCampaign(config) {
            this.model.consumeEnergy();
            this.showGame(null, {
                totalLevels: clamp(config.totalLevels, 1, CUSTOM_CAMPAIGN_MAX_LEVELS),
                currentLevel: clamp(config.currentLevel || config.totalLevels, 1, CUSTOM_CAMPAIGN_MAX_LEVELS)
            });
        }

        refreshActiveScene() {
            if (this.scene && this.scene.refresh) {
                this.scene.refresh();
            }
            if (this.scene instanceof GameScene) {
                this.scene.level.paths.forEach((path) => this.scene.drawPath(path));
            }
        }

        prewarmLevels(levelNumber) {
            const levels = [levelNumber, Math.min(levelNumber + 1, TOTAL_LEVELS)];
            levels.forEach((level, index) => {
                Laya.timer.frameOnce(index + 1, this, () => LevelFactory.prewarm(level));
            });
        }
    }

    function boot() {
        Laya.init(GAME_WIDTH, GAME_HEIGHT).then(() => {
            Laya.stage.scaleMode = Laya.Stage.SCALE_FIXED_WIDTH;
            Laya.stage.screenMode = Laya.Stage.SCREEN_VERTICAL;
            Laya.stage.bgColor = COLORS.bg;
            new ArrowGameApp();
        }).catch((error) => {
            console.error("Arrow game init failed", error);
        });
    }

    boot();
})();
