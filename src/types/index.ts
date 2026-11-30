export type ActivePage = 
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'dna'
  | 'rna'
  | 'protein'
  | 'fasta'
  | 'alignment'
  | 'database'
  | 'ncbi'
  | 'blast'
  | 'visualization'
  | 'workspace'
  | 'learning'
  | 'profile'
  | 'admin';

export type ModuleType = 'DNA' | 'RNA' | 'Protein' | 'Alignment' | 'FASTA' | 'NCBI' | 'BLAST';

export interface SecondaryStructure {
  helix_percent: number;
  turn_percent: number;
  sheet_percent: number;
}

export interface ProteinAnalysisData {
  sequence: string;
  length: number;
  molecular_weight: number;
  isoelectric_point: number;
  charge_at_ph_7_4: number;
  instability_index: number;
  stability_status: string;
  aromaticity: number;
  gravy: number;
  secondary_structure: SecondaryStructure;
  amino_acid_counts: Record<string, number>;
}

export interface SecondaryMetric {
  label: string;
  value: string | number;
}

export interface AnalysisRunRecord {
  id?: string;
  userId: string;
  module: ModuleType;
  sequence: string;
  length: number;
  // DNA / RNA fields (optional for proteins)
  gcContent?: number;
  // Protein-specific fields
  isoelectricPoint?: number;
  molecularWeight?: number;
  secondaryMetric?: SecondaryMetric;
  summary: string;
  createdAt: any;
}
