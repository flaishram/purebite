/**
 * Future Hardware-Assisted Sensing Adapter
 *
 * When you add an external Bluetooth (BLE) spectrometer or chemical sensor,
 * implement this interface so readings plug directly into `analyzeFoodOrDrink`
 * with `source: 'ble_sensor'`.
 */

export interface ExternalSensorReading {
  deviceId: string;
  deviceModel: string;
  capturedAt: string;
  spectralSignature?: number[];
  detectedCompounds?: Array<{
    name: string;
    concentrationPpm: number;
  }>;
  moisturePercent?: number;
  phLevel?: number;
}

export interface SensorReadingAdapter {
  isConnected(): Promise<boolean>;
  connect(deviceId: string): Promise<void>;
  disconnect(): Promise<void>;
  readSample(): Promise<ExternalSensorReading>;
}

export class MockSensorAdapter implements SensorReadingAdapter {
  async isConnected(): Promise<boolean> {
    return false;
  }

  async connect(_deviceId: string): Promise<void> {
    throw new Error('No hardware sensor paired yet. Camera & barcode mode is active.');
  }

  async disconnect(): Promise<void> {
    return;
  }

  async readSample(): Promise<ExternalSensorReading> {
    throw new Error('Hardware sensor support will be enabled in a future release.');
  }
}
