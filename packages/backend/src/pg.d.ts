/** pg comes without types; these are the parts used here and in backend-assistant. */
declare module 'pg' {
  export class Client {
    constructor(options: object);
    on(event: 'error', listener: (error: Error) => void): this;
    connect(): Promise<void>;
    query(text: string, values?: unknown[]): Promise<{ rows: any[] }>;
    end(): Promise<void>;
  }
}
