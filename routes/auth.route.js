import express from 'express';
const authRouter = express.Router();

import { registerRender, register, loginRender, login, logout } from '../controllers/auth.controller.js';
import { getChangePassword, changePassword } from '../controllers/auth.controller.js';
import { dashboardRender } from '../controllers/dashboard.controller.js';


authRouter.get('/register', registerRender);
authRouter.post('/register', register);
authRouter.get('/login', loginRender);
authRouter.post('/login', login);   
authRouter.get('/dashboard', dashboardRender);
authRouter.get('/logout', logout);

authRouter.get('/change-password', getChangePassword);
authRouter.post('/change-password', changePassword);

export default authRouter;
