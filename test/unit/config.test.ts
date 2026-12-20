import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/index.js';

const DATABASE_URL = 'postgres://billing:billing@localhost:5432/billing';

describe('loadConfig', () => {
  it('defaults the mock Shipments API to succeed', () => {
    expect(loadConfig({ DATABASE_URL }).mockShipments).toBe('succeed');
  });

  it('accepts MOCK_SHIPMENTS=fail', () => {
    expect(loadConfig({ DATABASE_URL, MOCK_SHIPMENTS: 'fail' }).mockShipments).toBe('fail');
  });

  it('fails fast on an unknown MOCK_SHIPMENTS value', () => {
    expect(() => loadConfig({ DATABASE_URL, MOCK_SHIPMENTS: 'sometimes' })).toThrow(
      /MOCK_SHIPMENTS/,
    );
  });
});
