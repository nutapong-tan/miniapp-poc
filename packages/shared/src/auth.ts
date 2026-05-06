export interface SilentLoginRequest {
  code: string;
}

export interface SilentLoginResponse {
  sessionToken: string;
  expiresAt: string;
  user: {
    id: string;
    ttOpenId: string;
  };
}
