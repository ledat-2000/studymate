import { NextFunction, Request, Response } from 'express';
import { QuestionLevel, QuestionStatus, QuestionType, ReportStatus } from '@prisma/client';
import { AppError } from '../../utils/errors.js';
import * as adminOpsService from './admin-ops.service.js';
import {
  createSubjectSchema,
  lockUserSchema,
  questionPayloadSchema,
  resolveReportSchema,
  updateSubjectSchema,
} from './admin.schema.js';
import * as adminService from './admin.service.js';

export async function listSubjects(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const subjects = await adminService.listAdminSubjects();
    res.json({ subjects });
  } catch (err) {
    next(err);
  }
}

export async function createSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = createSubjectSchema.parse(req.body);
    const subject = await adminService.createAdminSubject(input);
    res.status(201).json({ subject });
  } catch (err) {
    next(err);
  }
}

export async function updateSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = updateSubjectSchema.parse(req.body);
    const subject = await adminService.updateAdminSubject(req.params.id, input);
    res.json({ subject });
  } catch (err) {
    next(err);
  }
}

function parseEnumQuery<T extends string>(val: unknown, allowed: readonly T[]): T | undefined {
  if (typeof val !== 'string' || !val) return undefined;
  return allowed.includes(val as T) ? (val as T) : undefined;
}

export async function listQuestions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await adminService.listAdminQuestions({
      subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
      level: parseEnumQuery(req.query.level, Object.values(QuestionLevel)),
      type: parseEnumQuery(req.query.type, Object.values(QuestionType)),
      status: parseEnumQuery(req.query.status, Object.values(QuestionStatus)),
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function createQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = questionPayloadSchema.parse(req.body);
    const question = await adminService.createAdminQuestion(req.user!.id, input);
    res.status(201).json({ question });
  } catch (err) {
    next(err);
  }
}

export async function updateQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const question = await adminService.updateAdminQuestion(req.params.id, req.body);
    res.json({ question });
  } catch (err) {
    next(err);
  }
}

export async function duplicateQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const question = await adminService.duplicateAdminQuestion(req.user!.id, req.params.id);
    res.status(201).json({ question });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await adminService.deleteAdminQuestion(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export function downloadTemplate(_req: Request, res: Response): void {
  const buffer = adminService.generateQuestionsTemplateBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="studymate_mau_cau_hoi.xlsx"');
  res.send(buffer);
}

export async function importQuestions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Vui lòng chọn file Excel (.xlsx hoặc .xls).');
    }
    const result = await adminService.importQuestionsFromExcel(req.user!.id, req.file.buffer);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function exportQuestions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const buffer = await adminService.exportQuestionsToExcel({
      subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
      level: parseEnumQuery(req.query.level, Object.values(QuestionLevel)),
      type: parseEnumQuery(req.query.type, Object.values(QuestionType)),
      status: parseEnumQuery(req.query.status, Object.values(QuestionStatus)),
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="studymate_ngan_hang_cau_hoi.xlsx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stats = await adminOpsService.getAdminOverviewStats();
    res.json({ stats });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const isLocked =
      req.query.isLocked === 'true'
        ? true
        : req.query.isLocked === 'false'
          ? false
          : undefined;
    const result = await adminOpsService.listAdminUsers({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      isLocked,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getUserDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await adminOpsService.getAdminUserDetail(req.params.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function toggleUserLock(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = lockUserSchema.parse(req.body);
    const result = await adminOpsService.setUserLockedStatus(
      req.user!.id,
      req.params.id,
      input.isLocked
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listReports(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await adminOpsService.listAdminReports({
      status: parseEnumQuery(req.query.status, Object.values(ReportStatus)),
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getReportDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const report = await adminOpsService.getAdminReportDetail(req.params.id);
    res.json({ report });
  } catch (err) {
    next(err);
  }
}

export async function resolveReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = resolveReportSchema.parse(req.body ?? {});
    const result = await adminOpsService.resolveAdminReport(
      req.user!.id,
      req.params.id,
      input.lockReportedUser
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}
