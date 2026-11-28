import express from 'express';
import connectDB from './config/db.js';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import expressEjsLayouts from 'express-ejs-layouts';

import authRoutes from './routes/auth.route.js';
import expenseRoutes from './routes/expense.route.js';
import budgetRoutes from './routes/budget.route.js';
import reportRoutes from './routes/report.route.js';

import dotenv from 'dotenv';
import router from './routes/profile.route.js';
import notificationRoutes from './routes/notification.route.js';

dotenv.config();

const app = express();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Middleware
app.use(cors({ origin: 'http://localhost:7080' }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static('public'));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', './views');

// Disable layout for login/register pages that have their own full HTML structure
app.use(expressEjsLayouts);
// Only use layout for routes that need it
app.set('layout', 'base');

const PORT = 7080;

// Auth middleware to verify JWT and attach user to request/res.locals
const authMiddleware = (req, res, next) => {
  // Check if jwt cookie exists
  const token = req.cookies?.jwt || req.headers?.cookie;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // Attach user info to request and locals for templates
      req.user = decoded;
      res.locals.user = decoded;
    } catch (err) {
      // Invalid token - clear it
      res.clearCookie('jwt');
      req.user = null;
      res.locals.user = null;
    }
  } else {
    req.user = null;
    res.locals.user = null;
  }

  // Set current path for sidebar active state
  res.locals.currentPath = req.path;
  next();
};

// Apply auth middleware to all routes
app.use(authMiddleware);

// Home route
app.get('/', (req, res) => {
  if (req.user) {
    return res.redirect('/auth/dashboard');
  }
  res.redirect('/auth/login');
});

// Auth routes
app.use('/auth', authRoutes);
// Expense routes
app.use('/user/expenses', expenseRoutes);
app.use('/user/budgets', budgetRoutes);
app.use('/user/profile', router);
app.use('/user/notifications', notificationRoutes);

app.use('/user/reports', reportRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  connectDB();
});



