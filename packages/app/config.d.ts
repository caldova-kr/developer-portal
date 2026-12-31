export interface Config {
  portal?: {
    /** Lets the assistant search the SharePoint and OneDrive files of the person asking. Without it there is no such tool. */
    companyDocs?: {
      /**
       * The app registration people sign in to. A single-page application, so there is no secret.
       * @visibility frontend
       */
      clientId?: string;
      /**
       * The tenant that has the files. Accounts of others are not accepted.
       * @visibility frontend
       */
      tenantId?: string;
    };
  };
}
