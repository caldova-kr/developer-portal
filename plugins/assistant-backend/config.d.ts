export interface Config {
  assistant?: {
    /** Azure OpenAI v1 endpoint, https://<resource>.openai.azure.com/openai/v1. Without it the assistant only says so. */
    endpoint?: string;
    /** Name of the model deployment. */
    deployment?: string;
    /** Client id of the managed identity that may use the model. Without it, whoever is signed in on this machine. */
    identityClientId?: string;
    /** How much the model thinks before it acts. Default low. */
    reasoningEffort?: 'none' | 'low' | 'medium' | 'high';
    /** Model calls in one turn before it has to stop. Default 12. */
    maxSteps?: number;
    /** Turns one person may start in ten minutes. Default 120: every tool used in the browser starts one. */
    turnsPerTenMinutes?: number;
  };
}
