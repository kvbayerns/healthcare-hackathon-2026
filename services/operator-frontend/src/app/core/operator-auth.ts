import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts';
import { StaffAuthService } from './api/generated/api/staffAuth.service';
import type { OperatorOidcConfig } from './api/generated/model/operatorOidcConfig';

const OPERATOR_URL = '/operator/';

@Injectable({ providedIn: 'root' })
export class OperatorAuth {
  private readonly authApi = inject(StaffAuthService);
  private readonly document = inject(DOCUMENT);
  private manager: UserManager | null = null;
  private initialization: Promise<boolean> | null = null;
  private accessToken: string | null = null;
  private accessTokenExpiresAt = 0;

  readonly oidcEnabled = signal(false);
  readonly ready = signal(false);
  readonly redirecting = signal(false);
  readonly signInError = signal<string | null>(null);

  initialize(): Promise<boolean> {
    this.initialization ??= this.initializeOnce();
    return this.initialization;
  }

  requestHeaders(): Record<string, string> {
    if (!this.oidcEnabled()) return {};
    const headers: Record<string, string> = { 'X-Operator-Auth': 'oidc' };
    if (this.accessToken && this.accessTokenExpiresAt > Date.now()) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }
    return headers;
  }

  handleUnauthorized(): void {
    if (this.oidcEnabled() && (!this.accessToken || this.accessTokenExpiresAt <= Date.now())) {
      void this.redirectToIdentityProvider();
    }
  }

  reauthenticate(): void {
    void this.redirectToIdentityProvider();
  }

  async logout(): Promise<void> {
    const manager = this.manager;
    if (!manager || !this.oidcEnabled()) return;
    this.ready.set(false);
    this.redirecting.set(true);
    this.signInError.set(null);
    try {
      await manager.signoutRedirect({ post_logout_redirect_uri: this.operatorUrl() });
    } catch {
      this.ready.set(true);
      this.redirecting.set(false);
      this.signInError.set('Sign-out could not be completed. Try again.');
    }
  }

  retry(): void {
    this.initialization = null;
    this.signInError.set(null);
    this.redirecting.set(false);
    void this.initialize();
  }

  private async initializeOnce(): Promise<boolean> {
    let config: OperatorOidcConfig;
    try {
      config = await firstValueFrom(this.authApi.getOperatorOidcConfig());
    } catch {
      this.signInError.set('Sign-in settings could not be loaded.');
      return false;
    }
    this.oidcEnabled.set(config.enabled);
    if (!config.enabled) {
      this.ready.set(true);
      return true;
    }

    const window = this.document.defaultView;
    if (!window || !config.authority || !config.clientId) {
      this.signInError.set('OIDC sign-in is enabled but its client settings are incomplete.');
      return false;
    }

    try {
      const store = new WebStorageStateStore({ store: window.sessionStorage });
      const manager = new UserManager({
        authority: config.authority,
        client_id: config.clientId,
        redirect_uri: this.operatorUrl(),
        post_logout_redirect_uri: this.operatorUrl(),
        response_type: 'code',
        scope: 'openid profile',
        stateStore: store,
        userStore: store,
        automaticSilentRenew: false,
        monitorSession: false,
      });
      this.manager = manager;

      const callbackUrl = new URL(window.location.href);
      if (callbackUrl.searchParams.has('code') || callbackUrl.searchParams.has('error')) {
        if (callbackUrl.searchParams.has('error')) {
          this.cleanCallbackUrl(window);
          this.signInError.set('Sign-in was not completed. Try again.');
          return false;
        }
        let user: User;
        try {
          user = await manager.signinRedirectCallback();
        } catch {
          this.cleanCallbackUrl(window);
          this.signInError.set('Sign-in could not be verified. Try again.');
          return false;
        }
        this.cleanCallbackUrl(window);
        this.cacheUser(user);
      } else if (callbackUrl.searchParams.has('state')) {
        try {
          await manager.signoutRedirectCallback();
          await manager.removeUser();
        } catch {
          this.cleanCallbackUrl(window);
          this.signInError.set('Sign-out could not be verified. Try again.');
          return false;
        }
        this.cleanCallbackUrl(window);
      }

      const user = await manager.getUser();
      if (!user || user.expired || !user.expires_at || !user.access_token) {
        await this.redirectToIdentityProvider();
        return false;
      }
      this.cacheUser(user);
      this.ready.set(true);
      return true;
    } catch {
      this.signInError.set('OIDC sign-in could not be initialized.');
      return false;
    }
  }

  private cacheUser(user: User): void {
    this.accessToken = user.expired ? null : user.access_token;
    this.accessTokenExpiresAt = user.expires_at ? user.expires_at * 1000 : 0;
  }

  private async redirectToIdentityProvider(): Promise<void> {
    const manager = this.manager;
    if (!manager || this.redirecting()) return;
    this.ready.set(false);
    this.redirecting.set(true);
    this.signInError.set(null);
    try {
      await manager.removeUser();
      await manager.signinRedirect();
    } catch {
      this.redirecting.set(false);
      this.signInError.set('Could not redirect to the identity provider.');
    }
  }

  private operatorUrl(): string {
    const window = this.document.defaultView;
    return window ? new URL(OPERATOR_URL, window.location.origin).toString() : OPERATOR_URL;
  }

  private cleanCallbackUrl(window: Window): void {
    window.history.replaceState(null, '', OPERATOR_URL);
  }
}
