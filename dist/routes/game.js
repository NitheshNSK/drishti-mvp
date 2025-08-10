"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = __importDefault(require("../middleware/auth"));
const tap_1 = __importDefault(require("../controllers/tap"));
const router = express_1.default.Router();
router.use(auth_1.default);
router.post('/tap', tap_1.default.processTaps);
router.get('/status', tap_1.default.getGameStatus);
router.get('/leaderboard', tap_1.default.getLeaderboard);
router.get('/tap-history', tap_1.default.getTapHistory);
router.get('/wheel/config', (req, res) => {
    res.json({
        success: true,
        message: 'Lucky Wheel coming in Milestone 3!'
    });
});
exports.default = router;
//# sourceMappingURL=game.js.map