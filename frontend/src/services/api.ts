import axios from 'axios';
import { supabase } from './supabase';
import type {
  AnalyticsResponse,
  ModelMetricsResponse,
  ModelStatusResponse,
  QualityMetrics,
  ScanRecord,
} from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Render's free instance can take over a minute to wake up.
  timeout: 90000,
});

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  }
  return config;
});

async function realAnalysis(form: FormData): Promise<ScanRecord> {
  const { data } = await apiClient.post('/api/analysis', form);
  if (!data.job) throw new Error('Missing analysis job');
  const deadline = Date.now() + 12 * 60_000;
  let retries = 0;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 3500));
    let status;
    try {
      status = await apiClient.get('/api/analysis/' + data.job);
      retries = 0;
    } catch (error) {
      if (axios.isAxiosError(error) && (!error.response || [502, 504].includes(error.response.status)) && ++retries <= 3) continue;
      throw error;
    }
    if (status.data.scan_id) {
      const result = await apiClient.get<ScanRecord>('/api/scans/' + status.data.scan_id);
      if (result.data.is_demo || result.data.inference_mode !== 'real') throw new Error('Expected real analysis');
      return result.data;
    }
  }
  throw new Error('Analysis timed out');
}

export const api = {
  async getHealth(): Promise<{ status: string; version: string }> {
    const { data } = await apiClient.get('/health');
    return data;
  },

  async getModelStatus(): Promise<ModelStatusResponse> {
    const { data } = await apiClient.get('/api/model/status');
    return data;
  },

  async getModelMetrics(): Promise<ModelMetricsResponse> {
    const { data } = await apiClient.get('/api/model/metrics');
    return data;
  },

  async validateImage(file: File): Promise<QualityMetrics> {
    const form = new FormData();
    form.append('file', file);
    const { data } = await apiClient.post('/api/images/validate', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async createScan(
    file: File,
    options: { mode: 'demo' | 'real'; consentToStore: boolean; modelTrack?: string }
  ): Promise<ScanRecord> {
    const form = new FormData();
    form.append('file', file);
    form.append('mode', options.mode);
    form.append('consent_to_store', String(options.consentToStore));
    if (options.modelTrack) {
      form.append('model_track', options.modelTrack);
    }
    if (options.mode === 'real') return realAnalysis(form);
    const { data } = await apiClient.post('/api/scans', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async pairedScan(left: File, right: File, save: boolean, model: 'odir' | 'retfound' = 'odir'): Promise<ScanRecord> {
    const form = new FormData();
    form.append('left', left);
    form.append('right', right);
    form.append('model', model);
    form.append('consent_to_store', String(save));
    const data = await realAnalysis(form);
    if (model === 'retfound' && !data.model_version?.startsWith('retfound-')) throw new Error('Unexpected model');
    if (!data.right_quality_metrics || data.predictions?.length !== 6) throw new Error('Incomplete paired report');
    return data;
  },

  async getScans(params?: {
    search?: string;
    finding?: string;
    quality?: string;
    page?: number;
    page_size?: number;
  }): Promise<{ items: ScanRecord[]; total: number }> {
    const { data } = await apiClient.get('/api/scans', { params });
    return data;
  },

  async getScan(id: string): Promise<ScanRecord> {
    const { data } = await apiClient.get(`/api/scans/${id}`);
    return data;
  },

  async deleteScan(id: string): Promise<{ deleted: boolean; id: string }> {
    const { data } = await apiClient.delete(`/api/scans/${id}`);
    return data;
  },

  async getAnalytics(): Promise<AnalyticsResponse> {
    const { data } = await apiClient.get('/api/analytics');
    return data;
  },

  getHeatmapUrl(id: string, targetClass?: string): string {
    const q = targetClass ? `?target_class=${encodeURIComponent(targetClass)}` : '';
    return `${API_BASE_URL}/api/scans/${id}/heatmap${q}`;
  },

  async reportBlob(id: string): Promise<Blob> {
    const { data } = await apiClient.get('/api/scans/' + encodeURIComponent(id) + '/report', {
      responseType: 'blob',
    });
    if (data.type !== 'application/pdf') throw new Error('Invalid report');
    return data;
  },

  async downloadReport(id: string) {
    try {
      const data = await api.reportBlob(id);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(data);
      link.download = 'retinascan_' + id + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      window.alert('Report unavailable. Check your session or retry later.');
    }
  },
};
