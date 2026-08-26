import axios, { isAxiosError, type AxiosInstance } from 'axios';
import { ecwConfig } from './ecw.config';
import { getAccessToken } from './ecw.auth';
import type { EcwPatient } from './ecw.types';
import { ExternalApiError, NotFoundError } from '@/shared/errors/app-error';

/**
 * The ONLY place allowed to speak HTTP to ECW.
 *
 *   PatientService → EcwClient → Axios → ECW API
 *
 * Responsibilities:
 *   • Own a reusable Axios instance (baseURL, timeout).
 *   • Attach the bearer token automatically (request interceptor).
 *   • Call ECW endpoints and return typed responses.
 *   • Translate transport errors into domain-friendly AppErrors.
 */
class EcwClient {
  private readonly http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      baseURL: ecwConfig.baseUrl,
      timeout: ecwConfig.timeoutMs,
      headers: { Accept: 'application/json' },
    });

    // Every outgoing request gets a fresh-or-cached bearer token.
    this.http.interceptors.request.use(async (config) => {
      const token = await getAccessToken();
      config.headers.set('Authorization', `Bearer ${token}`);
      return config;
    });
  }

  /**
   * GET the raw ECW Patient resource.
   * (Endpoint path is a placeholder — adjust to the real ECW/FHIR route.)
   */
  async getPatient(patientId: string): Promise<EcwPatient> {
    try {
      const { data } = await this.http.get<EcwPatient>(
        `/Patient/${encodeURIComponent(patientId)}`,
      );
      return data;
    } catch (error) {
      throw this.toAppError(error, patientId);
    }
  }

  /** Convert Axios/network failures into typed application errors. */
  private toAppError(error: unknown, patientId: string): Error {
    if (isAxiosError(error)) {
      const status = error.response?.status;
      if (status === 404) {
        return new NotFoundError(`Patient '${patientId}' not found in ECW`);
      }
      return new ExternalApiError('ECW API request failed', {
        status,
        data: error.response?.data,
      });
    }
    return new ExternalApiError('Unexpected error while calling ECW');
  }
}

/** Shared singleton — one Axios instance for the whole app. */
export const ecwClient = new EcwClient();

/** Exported for typing/DI in services and tests. */
export type IEcwClient = Pick<EcwClient, 'getPatient'>;
