import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TokenService {

  private readonly ACCESS_TOKEN = 'access_token';
  private readonly USER_KEY = 'user';

  setToken(token: string): void {
    localStorage.setItem(this.ACCESS_TOKEN, token);
  }

  getToken(): string | null {
    return localStorage.getItem(this.ACCESS_TOKEN);
  }

  removeToken(): void {
    localStorage.removeItem(this.ACCESS_TOKEN);
    localStorage.removeItem(this.USER_KEY);
  }

  setUser(user: any): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  getUser(): any {
    const user = localStorage.getItem(this.USER_KEY);
    return user ? JSON.parse(user) : null;
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }
}