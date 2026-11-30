import React, { useState } from 'react';
import { ActivePage, ProteinAnalysisData } from '../types';
import {
  ArrowLeft,
  Activity,
  Play,
  RotateCcw,
  AlertCircle,
  Bookmark,
  Check,
  Download,
  FileDown,
  Info
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { saveAnalysisRun } from '../services/historyService';

interface ProteinAnalyzerPageProps {
  onNavigate: (page: ActivePage) => void;
}

const SAMPLE_PROTEIN = 'FVNQHLCGSHLVEALYLVCGERGFFYTPKT';
const VALID_AMINO_ACIDS = new Set('ACDEFGHIKLMNPQRSTVWY'.split(''));

export const ProteinAnalyzerPage: React.FC<ProteinAnalyzerPageProps> = ({ onNavigate }) => {
  const { currentUser, refreshProfile } = useAuth();

  const [sequence, setSequence] = useState<string>(SAMPLE_PROTEIN);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProteinAnalysisData | null>(null);

  const validateSequence = (raw: string): string => {
    const cleaned = raw.replace(/\s+/g, '').toUpperCase();
    if (!cleaned) {
      throw new Error('Protein sequence cannot be empty.');
    }

    const invalidChars: string[] = [];
    for (let i = 0; i < cleaned.length; i++) {
      const char = cleaned[i];
      if (!VALID_AMINO_ACIDS.has(char) && !invalidChars.includes(char)) {
        invalidChars.push(char);
      }
    }

    if (invalidChars.length > 0) {
      throw new Error(
        `Invalid amino acid character(s) detected: ${invalidChars.join(', ')}. Allowed standard 20 amino acids: ACDEFGHIKLMNPQRSTVWY.`
      );
    }

    return cleaned;
  };

  const handleAnalyze = async () => {
    setError(null);
    setResult(null);
    setSavedSuccess(false);

    let cleanSeq: string;
    try {
      cleanSeq = validateSequence(sequence);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Invalid sequence format.');
      }
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/analyze/protein', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence: cleanSeq })
      });

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`API returned an unexpected response (${response.status}). Check server status.`);
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || data.message || `Protein analysis failed (${response.status})`);
      }

      const analysisData: ProteinAnalysisData = data.data || data;
      setResult(analysisData);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while communicating with the backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleExportFasta = () => {
    if (!result) return;

    const formattedSeq = result.sequence.match(/.{1,60}/g)?.join('\n') || result.sequence;
    const fastaContent = `>Protein_Sequence length=${result.length} MW=${result.molecular_weight}Da pI=${result.isoelectric_point}\n${formattedSeq}\n`;

    const blob = new Blob([fastaContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `protein_${result.length}aa_${Date.now()}.fasta`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!result) return;

    const exportPayload = {
      module: 'Protein Sequence Analyzer',
      timestamp: new Date().toISOString(),
      engine: 'Biopython ProtParam (ProteinAnalysis)',
      sequence_details: {
        sequence: result.sequence,
        length: result.length,
        molecular_weight_da: result.molecular_weight,
        isoelectric_point_pi: result.isoelectric_point,
        net_charge_at_ph_7_4: result.charge_at_ph_7_4,
        instability_index: result.instability_index,
        stability_status: result.stability_status,
        aromaticity: result.aromaticity,
        gravy: result.gravy
      },
      secondary_structure_percentages: {
        helix_percent: result.secondary_structure?.helix_percent ?? 0,
        turn_percent: result.secondary_structure?.turn_percent ?? 0,
        sheet_percent: result.secondary_structure?.sheet_percent ?? 0
      },
      amino_acid_counts: result.amino_acid_counts
    };

    const jsonContent = JSON.stringify(exportPayload, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `protein_analysis_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveToNotebook = async () => {
    if (!currentUser || !result || saving || savedSuccess) return;

    setSaving(true);
    try {
      await saveAnalysisRun(currentUser.uid, {
        module: 'Protein',
        sequence: result.sequence.length > 30 ? `${result.sequence.substring(0, 30)}...` : result.sequence,
        length: result.length,
        isoelectricPoint: result.isoelectric_point,
        molecularWeight: result.molecular_weight,
        secondaryMetric: {
          label: 'pI',
          value: result.isoelectric_point
        },
        summary: `Length: ${result.length} aa | MW: ${result.molecular_weight} Da | pI: ${result.isoelectric_point} | Status: ${result.stability_status}`
      });

      setSavedSuccess(true);
      if (refreshProfile) {
        await refreshProfile();
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to record analysis run in notebook.');
      }
    } finally {
      setSaving(false);
    }
  };
    return (
    <div style={{ maxWidth: '960px', margin: '20px auto', padding: '0 16px', width: '100%' }}>
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="btn-secondary"
        style={{ marginBottom: '16px', fontSize: '0.85rem' }}
      >
        <ArrowLeft size={16} /> Back to Lab Dashboard
      </button>

      {/* Header Panel */}
      <div className="glass-panel" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, var(--accent-cyan) 0%, var(--accent-violet) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#070B19'
            }}
          >
            <Activity size={26} strokeWidth={2.2} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0 }}>Protein Sequence Analyzer</h1>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Physicochemical profiling, pI estimation, and ProtParam metrics via Biopython.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(244, 63, 94, 0.15)',
            border: '1px solid rgba(244, 63, 94, 0.4)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--accent-rose)',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '20px'
          }}
        >
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* Input Section */}
      <div className="glass-panel" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Amino Acid Sequence (Standard IUPAC 1-Letter Code)
          </label>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
            {sequence.replace(/\s+/g, '').length} residues
          </span>
        </div>

        <textarea
          rows={5}
          value={sequence}
          onChange={(e) => setSequence(e.target.value.toUpperCase())}
          placeholder="Enter amino acid sequence (e.g., FVNQHLCGSHLVEALYLVCGERGFFYTPKT)..."
          style={{
            width: '100%',
            padding: '12px',
            fontFamily: 'monospace',
            fontSize: '0.85rem',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-main)',
            resize: 'vertical',
            outline: 'none',
            letterSpacing: '0.05em'
          }}
        />

        <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            disabled={loading || !sequence.trim()}
            onClick={handleAnalyze}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Play size={16} /> {loading ? 'Analyzing Profile...' : 'Analyze Protein'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setSequence(SAMPLE_PROTEIN);
              setResult(null);
              setError(null);
              setSavedSuccess(false);
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <RotateCcw size={16} /> Reset Sample
          </button>
        </div>
      </div>

      {/* Results View */}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Action Bar */}
          <div
            className="glass-panel"
            style={{
              padding: '14px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div>
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Analysis Complete: {result.length} Residues
              </span>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                ProtParam Theoretical Computation
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleExportFasta}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Download size={14} /> FASTA
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <FileDown size={14} /> JSON
              </button>

              {currentUser ? (
                <button
                  type="button"
                  onClick={handleSaveToNotebook}
                  disabled={saving || savedSuccess}
                  className={savedSuccess ? 'btn-secondary' : 'btn-primary'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8rem',
                    borderColor: savedSuccess ? 'var(--accent-emerald)' : undefined,
                    color: savedSuccess ? 'var(--accent-emerald)' : undefined
                  }}
                >
                  {savedSuccess ? <Check size={14} /> : <Bookmark size={14} />}
                  {savedSuccess ? 'Saved to Notebook' : saving ? 'Saving...' : 'Save to Notebook'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="btn-secondary"
                  style={{ fontSize: '0.8rem' }}
                >
                  Sign In to Save
                </button>
              )}
            </div>
          </div>

          {/* Core Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px' }}>
            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Molecular Weight</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                {result.molecular_weight.toLocaleString()} <span style={{ fontSize: '0.75rem', fontWeight: 400 }}>Da</span>
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Isoelectric Point (pI)</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                {result.isoelectric_point}
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Net Charge (pH 7.4)</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-violet)' }}>
                {result.charge_at_ph_7_4 > 0 ? `+${result.charge_at_ph_7_4}` : result.charge_at_ph_7_4}
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Instability Index</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: result.instability_index <= 40 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                {result.instability_index}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                {result.stability_status}
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>GRAVY Index</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-amber, #f59e0b)' }}>
                {result.gravy}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                {result.gravy > 0 ? 'Hydrophobic' : 'Hydrophilic'}
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--bg-surface-elevated)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block' }}>Aromaticity</span>
              <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                {result.aromaticity}%
              </span>
            </div>
          </div>

          {/* Secondary Structure Fractions */}
          {result.secondary_structure && (
            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '0.92rem', fontWeight: 600, margin: '0 0 14px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Info size={15} /> Secondary Structure Fraction Estimates
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
                <div style={{ padding: '12px', background: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'block' }}>Helix Fraction</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
                    {result.secondary_structure.helix_percent}%
                  </span>
                </div>
                <div style={{ padding: '12px', background: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'block' }}>Turn Fraction</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
                    {result.secondary_structure.turn_percent}%
                  </span>
                </div>
                <div style={{ padding: '12px', background: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'block' }}>Sheet Fraction</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
                    {result.secondary_structure.sheet_percent}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Amino Acid Distribution Grid */}
          {result.amino_acid_counts && (
            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '0.92rem', fontWeight: 600, margin: '0 0 14px 0' }}>
                Amino Acid Composition (All 20 Standard Residues)
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(68px, 1fr))',
                  gap: '8px'
                }}
              >
                {'ACDEFGHIKLMNPQRSTVWY'.split('').map((aa) => {
                  const count = result.amino_acid_counts[aa] || 0;
                  const pct = result.length > 0 ? ((count / result.length) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={aa}
                      style={{
                        padding: '8px 4px',
                        background: count > 0 ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-surface-elevated)',
                        border: count > 0 ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        textAlign: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: count > 0 ? 'var(--accent-cyan)' : 'var(--text-dim)', display: 'block' }}>
                        {aa}
                      </span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block' }}>
                        {count}
                      </span>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block' }}>
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
              
