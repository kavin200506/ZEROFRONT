import fs from 'node:fs/promises';
import path from 'node:path';
import type { ScenarioSummary } from '@zerofront/shared';
import { ROOT_DIR } from '../../config/env.js';
import { ScenarioModel, type ScenarioDocument } from '../../models/scenario.model.js';
import { AppError } from '../../utils/appError.js';

export function serializeScenario(doc: ScenarioDocument): ScenarioSummary {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    description: doc.description,
    difficulty: doc.difficulty,
    defaultDurationMinutes: doc.defaultDurationMinutes,
    isEnabled: doc.isEnabled,
    objectives: doc.objectives
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((o) => ({
        key: o.key,
        title: o.title,
        description: o.description,
        points: o.points,
        order: o.order
      })),
    mitigations: doc.mitigations.map((m) => ({
      key: m.key,
      title: m.title,
      verificationType: m.verificationType,
      points: m.points,
      description: m.description
    }))
  };
}

export async function seedScenariosFromDisk(): Promise<void> {
  const scenarioFiles = [
    path.join(ROOT_DIR, 'ranges', 'scenarios', 'glassgate', 'scenario.json')
  ];

  for (const filePath of scenarioFiles) {
    const raw = await fs.readFile(filePath, 'utf8');
    const data = JSON.parse(raw) as Record<string, unknown>;
    const slug = String(data.slug);
    await ScenarioModel.findOneAndUpdate(
      { slug },
      { $setOnInsert: data },
      { upsert: true, new: true }
    );
  }
}

export async function listScenarios(includeDisabled: boolean): Promise<ScenarioSummary[]> {
  const filter = includeDisabled ? {} : { isEnabled: true };
  const docs = await ScenarioModel.find(filter).sort({ createdAt: 1 });
  return docs.map(serializeScenario);
}

export async function getScenarioBySlug(
  slug: string,
  includeDisabled: boolean
): Promise<ScenarioSummary> {
  const doc = await ScenarioModel.findOne({ slug: slug.toLowerCase() });
  if (!doc || (!includeDisabled && !doc.isEnabled)) {
    throw AppError.notFound('Scenario not found');
  }
  return serializeScenario(doc);
}

export async function updateScenarioAdmin(
  scenarioId: string,
  updates: { isEnabled?: boolean; defaultDurationMinutes?: number }
): Promise<ScenarioSummary> {
  const doc = await ScenarioModel.findByIdAndUpdate(
    scenarioId,
    { $set: updates },
    { new: true }
  );
  if (!doc) {
    throw AppError.notFound('Scenario not found');
  }
  return serializeScenario(doc);
}
