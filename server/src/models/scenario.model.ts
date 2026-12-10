import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ScenarioDifficulty, ScenarioRemediationStep } from '@zerofront/shared';

export interface ScenarioObjective {
  key: string;
  title: string;
  description: string;
  points: number;
  flagTemplateEnvKey: string;
  order: number;
}

export interface ScenarioMitigation {
  key: string;
  title: string;
  verificationType: string;
  points: number;
  description: string;
}

export interface ScenarioSlaEndpoint {
  path: string;
  expectedStatus: number;
  expectedSubstring: string;
}

export interface ScenarioDocument extends Document {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  description: string;
  difficulty: ScenarioDifficulty;
  targetImage: string;
  defaultDurationMinutes: number;
  isEnabled: boolean;
  objectives: ScenarioObjective[];
  mitigations: ScenarioMitigation[];
  slaEndpoints: ScenarioSlaEndpoint[];
  remediationGuide: ScenarioRemediationStep[];
  createdAt: Date;
  updatedAt: Date;
}

const scenarioSchema = new Schema<ScenarioDocument>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner'
    },
    targetImage: { type: String, required: true },
    defaultDurationMinutes: { type: Number, default: 20, min: 5, max: 180 },
    isEnabled: { type: Boolean, default: true },
    objectives: [
      {
        key: { type: String, required: true },
        title: { type: String, required: true },
        description: { type: String, required: true },
        points: { type: Number, required: true },
        flagTemplateEnvKey: { type: String, required: true },
        order: { type: Number, required: true }
      }
    ],
    mitigations: [
      {
        key: { type: String, required: true },
        title: { type: String, required: true },
        verificationType: { type: String, required: true },
        points: { type: Number, required: true },
        description: { type: String, required: true }
      }
    ],
    slaEndpoints: [
      {
        path: { type: String, required: true },
        expectedStatus: { type: Number, required: true },
        expectedSubstring: { type: String, required: true }
      }
    ],
    remediationGuide: [
      {
        vulnerability: { type: String, required: true },
        attackSummary: { type: String, required: true },
        fixCommands: [{ type: String }],
        explanation: { type: String, required: true }
      }
    ]
  },
  { timestamps: true }
);

export const ScenarioModel = mongoose.model<ScenarioDocument>('Scenario', scenarioSchema);
