import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  getScenarioBySlug,
  listScenarios,
  updateScenarioAdmin
} from './scenarios.service.js';

const updateScenarioSchema = z.object({
  isEnabled: z.boolean().optional(),
  defaultDurationMinutes: z.number().int().min(5).max(180).optional()
});

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const includeDisabled = req.auth?.user.role === 'admin';
    const scenarios = await listScenarios(includeDisabled);
    res.json({ scenarios });
  } catch (err) {
    next(err);
  }
}

export async function getBySlug(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const includeDisabled = req.auth?.user.role === 'admin';
    const scenario = await getScenarioBySlug(String(req.params.slug), includeDisabled);
    res.json({ scenario });
  } catch (err) {
    next(err);
  }
}

export async function update(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateScenarioSchema.parse(req.body);
    const scenario = await updateScenarioAdmin(String(req.params.id), parsed);
    res.json({ scenario });
  } catch (err) {
    next(err);
  }
}
