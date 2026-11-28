import express from 'express';
const expenseRouter = express.Router();

import {
  list,
  createRender,
  create,
  detail,
  editRender,
  update,
  deleteRender,
  delete_expense,
} from '../controllers/expense.controller.js';

expenseRouter.get('/', list);
expenseRouter.get('/create', createRender);
expenseRouter.post('/create', create);
expenseRouter.get('/:id', detail);
expenseRouter.get('/edit/:id', editRender);
expenseRouter.post('/update/:id', update);
expenseRouter.get('/delete/:id', deleteRender);
expenseRouter.post('/delete/:id', delete_expense);

export default expenseRouter;

