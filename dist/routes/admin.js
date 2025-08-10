"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const AdminController_1 = require("../controllers/AdminController");
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
router.get('/dashboard', auth_1.authenticateAdmin, AdminController_1.AdminController.getDashboardAnalytics);
router.get('/users/analytics', auth_1.authenticateAdmin, AdminController_1.AdminController.getUserAnalytics);
router.put('/users/:userId/ban', auth_1.authenticateAdmin, AdminController_1.AdminController.toggleUserBan);
router.get('/system/health', auth_1.authenticateAdmin, AdminController_1.AdminController.getSystemHealth);
router.get('/export/users', auth_1.authenticateAdmin, AdminController_1.AdminController.exportUserData);
router.get('/transactions/analytics', auth_1.authenticateAdmin, AdminController_1.AdminController.getTransactionAnalytics);
exports.default = router;
//# sourceMappingURL=admin.js.map