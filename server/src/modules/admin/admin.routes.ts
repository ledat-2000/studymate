import { Router } from 'express';
import multer from 'multer';
import { requireAdmin, requireAuth } from '../../middlewares/auth.middleware.js';
import { AppError } from '../../utils/errors.js';
import * as adminController from './admin.controller.js';

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    if (
      lower.endsWith('.xlsx') ||
      lower.endsWith('.xls') ||
      file.mimetype.includes('spreadsheet') ||
      file.mimetype.includes('excel')
    ) {
      cb(null, true);
    } else {
      cb(new AppError(400, 'INVALID_FILE_TYPE', 'Chỉ chấp nhận tệp Excel (.xlsx hoặc .xls).'));
    }
  },
});

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', adminController.getStats);

router.get('/subjects', adminController.listSubjects);
router.post('/subjects', adminController.createSubject);
router.patch('/subjects/:id', adminController.updateSubject);

router.get('/questions/template', adminController.downloadTemplate);
router.get('/questions/export', adminController.exportQuestions);
router.post('/questions/import', excelUpload.single('file'), adminController.importQuestions);
router.get('/questions', adminController.listQuestions);
router.post('/questions', adminController.createQuestion);
router.patch('/questions/:id', adminController.updateQuestion);
router.post('/questions/:id/duplicate', adminController.duplicateQuestion);
router.delete('/questions/:id', adminController.deleteQuestion);

router.get('/users', adminController.listUsers);
router.get('/users/:id', adminController.getUserDetail);
router.patch('/users/:id/lock', adminController.toggleUserLock);

router.get('/reports', adminController.listReports);
router.get('/reports/:id', adminController.getReportDetail);
router.patch('/reports/:id/resolve', adminController.resolveReport);

export default router;
