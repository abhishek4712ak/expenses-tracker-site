import express from 'express';
import { NotificationRender } from '../controllers/notification.controller.js';

const router = express.Router();


router.get('/', NotificationRender);

export default router;
