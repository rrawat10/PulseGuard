import { supabase } from './client';
import type { SupabaseClient } from '@supabase/supabase-js';
export interface MonitoringResult {
  id: string;
  user_id: string;
  session_id: string;
  source: 'hardware' | 'replay';
  first_sample_index: number;
  created_at: string;
  measurement: {
    bpm: number | null;
    valid: boolean;
    quality: string;
    reasons: string[];
    rPeaks: number[];
    rr: number[];
  };
  model: {
    status: string;
    prediction?: { disease_name: string; probability: number };
    version?: string;
  };
}
type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};
export interface MonitoringDatabase {
  public: {
    Tables: {
      pg_results: Table<MonitoringResult>;
      pg_devices: Table<
        {
          id: string;
          user_id: string;
          name: string;
          revoked: boolean;
          created_at: string;
        }
      >;
      pg_sessions: Table<
        {
          id: string;
          user_id: string;
          device_id: string;
          source: string;
          state: string;
          calibration_version: string;
          created_at: string;
        }
      >;
      pg_chunks: Table<
        {
          id: string;
          session_id: string;
          device_id: string;
          user_id: string;
          sequence: number;
          packet: unknown;
          created_at: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
export const monitoring = supabase as unknown as SupabaseClient<
  MonitoringDatabase
>;
