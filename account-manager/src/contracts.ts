import type { Destination, Platform } from "@current-phase/social-connectors";

export interface Account {
  readonly id: string;
  readonly platform: Platform;
  readonly name: string;
}

export interface AccountReader {
  listAccounts(owner: string): Account[];
  account(owner: string, id: string): Account;
}

export interface DestinationReader {
  destination(owner: string, id: string): Destination;
}

export interface AccountStore extends AccountReader {
  saveAccount(owner: string, platform: Platform, destination: Destination): Account;
  replaceCredentials(owner: string, id: string, destination: Destination): Account;
  removeAccount(owner: string, id: string): void;
}

export class AccountError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}
