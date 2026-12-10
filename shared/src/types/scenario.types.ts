export type ScenarioDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ScenarioObjectiveSummary {
  key: string;
  title: string;
  description: string;
  points: number;
  order: number;
}

export interface ScenarioMitigationSummary {
  key: string;
  title: string;
  verificationType: string;
  points: number;
  description: string;
}

export interface ScenarioRemediationStep {
  vulnerability: string;
  attackSummary: string;
  fixCommands: string[];
  explanation: string;
}

export interface ScenarioSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: ScenarioDifficulty;
  defaultDurationMinutes: number;
  isEnabled: boolean;
  objectives: ScenarioObjectiveSummary[];
  mitigations: ScenarioMitigationSummary[];
}
