/** Configuration de connexion proxy transmise au navigateur Playwright. */
export interface ProxyConnection {
  server: string;
  username?: string;
  password?: string;
}
