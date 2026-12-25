export interface Pm25Reading {
  sensor_id: string;
  timestamp_sec: number;
  lat_e6: number;
  lon_e6: number;
  pm25_ug_m3_x100: number;
}

export interface Pm25Dataset {
  dataset_id: string;
  region_code: string;
  readings: Pm25Reading[];
}

export interface ThresholdPolicy {
  policy_id: string;
  policy_version: number;
  advisory_x100: number;
  warning_x100: number;
  critical_x100: number;
  min_exceedance_count: number;
}

export interface EvaluationInput {
  dataset: Pm25Dataset;
  policy: ThresholdPolicy;
}

export interface DemoPreset {
  id: string;
  label: string;
  description: string;
  expectedOutcome: string;
  input: EvaluationInput;
}

export const POLICY_V1: ThresholdPolicy = {
  policy_id: 'AIRTRACE-PM25-POLICY',
  policy_version: 1,
  advisory_x100: 1500,
  warning_x100: 3500,
  critical_x100: 7500,
  min_exceedance_count: 2,
};

export const POLICY_V2: ThresholdPolicy = {
  policy_id: 'AIRTRACE-PM25-POLICY',
  policy_version: 2,
  advisory_x100: 1200,
  warning_x100: 2500,
  critical_x100: 5500,
  min_exceedance_count: 1,
};

const COMMITTED_FIXTURE_READINGS: Pm25Reading[] = [
  { sensor_id: 'AQ-STATION-01', timestamp_sec: 1766570400, lat_e6: 37774900, lon_e6: -122419400, pm25_ug_m3_x100: 1420 },
  { sensor_id: 'AQ-STATION-02', timestamp_sec: 1766570700, lat_e6: 37776100, lon_e6: -122417200, pm25_ug_m3_x100: 2180 },
  { sensor_id: 'AQ-STATION-01', timestamp_sec: 1766571000, lat_e6: 37774900, lon_e6: -122419400, pm25_ug_m3_x100: 3650 },
  { sensor_id: 'AQ-STATION-02', timestamp_sec: 1766571300, lat_e6: 37776100, lon_e6: -122417200, pm25_ug_m3_x100: 4420 },
  { sensor_id: 'AQ-STATION-03', timestamp_sec: 1766571600, lat_e6: 37779500, lon_e6: -122414800, pm25_ug_m3_x100: 5120 },
  { sensor_id: 'AQ-STATION-03', timestamp_sec: 1766571900, lat_e6: 37779500, lon_e6: -122414800, pm25_ug_m3_x100: 3180 },
];

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'committed-warning-v1',
    label: 'Committed Fixture — Bay Area PM2.5 Plume (Policy v1 → Warning)',
    description:
      'Exact 6-reading PM2.5 dataset from prover/fixtures/sample_pm25_incident.json under Policy v1 (Warning >= 35.00 ug/m3, min 2 readings).',
    expectedOutcome: 'Warning (3/6 warning exceedances, peak 51.20 ug/m3, mean 33.28 ug/m3)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-PM25-DEMO-2026-12-24',
        region_code: 'US-CA-BAY',
        readings: COMMITTED_FIXTURE_READINGS,
      },
      policy: POLICY_V1,
    },
  },
  {
    id: 'policy-v2-same-dataset',
    label: 'Same Committed Dataset under Policy v2 (Policy Commitment Comparison)',
    description:
      'Applies stricter Policy v2 (Warning >= 25.00 ug/m3, Critical >= 55.00 ug/m3, min 1) to the exact same dataset: dataset_commitment stays identical while policy_commitment & journal_digest change.',
    expectedOutcome: 'Warning (4/6 warning exceedances under v2; same dataset_commitment, new policy_commitment)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-PM25-DEMO-2026-12-24',
        region_code: 'US-CA-BAY',
        readings: COMMITTED_FIXTURE_READINGS,
      },
      policy: POLICY_V2,
    },
  },
  {
    id: 'critical-industrial-spike',
    label: 'Industrial Critical Spike (Policy v2 → Critical)',
    description:
      'Acute particulate release peaking at 84.60 ug/m3 across industrial corridor stations under rapid-response Policy v2.',
    expectedOutcome: 'Critical (2/4 critical exceedances, peak 84.60 ug/m3, incident_triggered = true)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-IND-SPIKE-2026-12-25',
        region_code: 'NG-LA-IND01',
        readings: [
          { sensor_id: 'STN-PORT-01', timestamp_sec: 1766656800, lat_e6: 6448900, lon_e6: 3361200, pm25_ug_m3_x100: 2940 },
          { sensor_id: 'STN-PORT-02', timestamp_sec: 1766657100, lat_e6: 6450100, lon_e6: 3362500, pm25_ug_m3_x100: 5890 },
          { sensor_id: 'STN-IND-01', timestamp_sec: 1766657400, lat_e6: 6601800, lon_e6: 3351500, pm25_ug_m3_x100: 8460 },
          { sensor_id: 'STN-IND-02', timestamp_sec: 1766657700, lat_e6: 6602400, lon_e6: 3352900, pm25_ug_m3_x100: 4610 },
        ],
      },
      policy: POLICY_V2,
    },
  },
  {
    id: 'normal-baseline',
    label: 'Clean Coastal Baseline (Policy v1 → Normal)',
    description:
      'Four monitoring stations reporting low ambient PM2.5 well below Advisory thresholds.',
    expectedOutcome: 'Normal (0 exceedances, incident_triggered = false)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-COAST-20261225-002',
        region_code: 'NG-LA-COAST',
        readings: [
          { sensor_id: 'STN-BEACH-01', timestamp_sec: 1735086400, lat_e6: 6428100, lon_e6: 3421900, pm25_ug_m3_x100: 780 },
          { sensor_id: 'STN-BEACH-02', timestamp_sec: 1735086700, lat_e6: 6429200, lon_e6: 3423100, pm25_ug_m3_x100: 910 },
          { sensor_id: 'STN-MARINA-01', timestamp_sec: 1735087000, lat_e6: 6451200, lon_e6: 3394200, pm25_ug_m3_x100: 1120 },
          { sensor_id: 'STN-MARINA-02', timestamp_sec: 1735087300, lat_e6: 6452300, lon_e6: 3395600, pm25_ug_m3_x100: 1040 },
        ],
      },
      policy: POLICY_V1,
    },
  },
  {
    id: 'exact-boundary-v1',
    label: 'Exact Threshold Boundary Test (35.00 ug/m3 → Warning)',
    description:
      'Two readings at exact 35.00 ug/m3 (3500) testing inclusive >= fixed-point boundary semantics without floating-point rounding drift.',
    expectedOutcome: 'Warning (exact 3500 >= 3500 x2 readings)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-BOUNDARY-20261225-003',
        region_code: 'NG-ABJ-CTR',
        readings: [
          { sensor_id: 'STN-CTR-01', timestamp_sec: 1735090000, lat_e6: 9076479, lon_e6: 7398574, pm25_ug_m3_x100: 3499 },
          { sensor_id: 'STN-CTR-02', timestamp_sec: 1735090300, lat_e6: 9077100, lon_e6: 7399100, pm25_ug_m3_x100: 3500 },
          { sensor_id: 'STN-CTR-03', timestamp_sec: 1735090600, lat_e6: 9078200, lon_e6: 7400200, pm25_ug_m3_x100: 3500 },
        ],
      },
      policy: POLICY_V1,
    },
  },
  {
    id: 'invalid-non-monotonic',
    label: 'Invalid Telemetry Rejection Demo (Non-Monotonic Timestamp)',
    description:
      'Intentionally submits out-of-order timestamps to demonstrate strict deterministic Rust input validation rejection.',
    expectedOutcome: 'Rejected with ValidationError::TimestampsNotMonotonic(1)',
    input: {
      dataset: {
        dataset_id: 'AIRTRACE-INVALID-20261225-004',
        region_code: 'NG-LA-TEST',
        readings: [
          { sensor_id: 'STN-ERR-01', timestamp_sec: 1735095000, lat_e6: 6524379, lon_e6: 3379206, pm25_ug_m3_x100: 4200 },
          { sensor_id: 'STN-ERR-02', timestamp_sec: 1735094000, lat_e6: 6525100, lon_e6: 3380150, pm25_ug_m3_x100: 5100 },
        ],
      },
      policy: POLICY_V1,
    },
  },
];
