import { db } from '../firebase/config';
import { collection, addDoc, query, where, orderBy, getDocs, limit, serverTimestamp } from 'firebase/firestore';
import { AnalysisRunRecord, ModuleType, SecondaryMetric } from '../types';

export interface SaveAnalysisParams {
  module: ModuleType;
  sequence: string;
  length: number;
  gcContent?: number;
  isoelectricPoint?: number;
  molecularWeight?: number;
  secondaryMetric?: SecondaryMetric;
  summary: string;
}

export const saveAnalysisRun = async (
  userId: string,
  params: SaveAnalysisParams
): Promise<string> => {
  if (!userId) {
    throw new Error('User ID is required to save an analysis run.');
  }

  const runsRef = collection(db, 'analysis_runs');
  
  const payload: Omit<AnalysisRunRecord, 'id'> = {
    userId,
    module: params.module,
    sequence: params.sequence,
    length: params.length,
    summary: params.summary,
    createdAt: serverTimestamp(),
  };

  if (params.gcContent !== undefined) {
    payload.gcContent = params.gcContent;
  }
  if (params.isoelectricPoint !== undefined) {
    payload.isoelectricPoint = params.isoelectricPoint;
  }
  if (params.molecularWeight !== undefined) {
    payload.molecularWeight = params.molecularWeight;
  }
  if (params.secondaryMetric !== undefined) {
    payload.secondaryMetric = params.secondaryMetric;
  }

  const docRef = await addDoc(runsRef, payload);
  return docRef.id;
};

export const getUserAnalysisHistory = async (
  userId: string,
  maxRecords: number = 20
): Promise<AnalysisRunRecord[]> => {
  if (!userId) return [];

  const runsRef = collection(db, 'analysis_runs');
  const q = query(
    runsRef,
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(maxRecords)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...(doc.data() as Omit<AnalysisRunRecord, 'id'>),
  }));
};
