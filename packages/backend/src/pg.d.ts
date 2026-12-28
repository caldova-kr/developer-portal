/** pg comes without types; these are the parts database.ts uses. */
declare module 'pg' {
  export class Client {
    constructor(options: object);
    on(event: 'error', listener: (error: Error) => void): this;
    connect(): Promise<void>;
    query(text: string): Promise<unknown>;
    end(): Promise<void>;
  }
}
