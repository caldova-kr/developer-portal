export interface Config {
  portal?: {
    /**
     * 'true' (from the environment, so text): AI Assistants instead of the assistant of before: docs/design/2027-01-01-assistants-migration.md
     * @visibility frontend
     */
    assistants?: boolean | string;
  };
}
