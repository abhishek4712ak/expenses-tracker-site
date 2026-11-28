import express from 'express';
const budgetRouter = express.Router();

import {
  list,
  createRender,
  create,
  detail,
  editRender,
  update,
  deleteRender,
  delete_budget,
} from '../controllers/budget.controller.js';

budgetRouter.get('/', list);
budgetRouter.get('/create', createRender);
budgetRouter.post('/create', create);
budgetRouter.get('/:id', detail);
budgetRouter.get('/edit/:id', editRender);
budgetRouter.post('/update/:id', update);
budgetRouter.get('/delete/:id', deleteRender);
budgetRouter.post('/delete/:id', delete_budget);

export default budgetRouter;
