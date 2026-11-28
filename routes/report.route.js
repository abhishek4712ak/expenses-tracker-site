import express from 'express';
const reportRouter = express.Router();

import {
  reportView,
  downloadPDF,
  downloadExcel,
} from '../controllers/report.controller.js';

reportRouter.get('/', reportView);
reportRouter.get('/download/pdf', downloadPDF);
reportRouter.get('/download/excel', downloadExcel);

export default reportRouter;
