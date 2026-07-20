import { Injectable } from '@angular/core';
import { JwtHelperService } from '@auth0/angular-jwt';
const helper = new JwtHelperService();

@Injectable({
    providedIn: 'root',
})
export class State {
    objectKeys = Object.keys;
    mqtt_conn: { [key: string]: any } = {};
    token: string | null | undefined;
    decodedToken: any;
    currentUserRole: string | null = null;

    devices_list: any[] = [];
    devices: { [id: string]: any } = {};
    device_config: { [id: string]: any } = {};
    device_analog_limit: { [id: string]: any } = {};
    schedule: { [id: string]: any[] } = {};
    cron: { [key: string]: any } = {};

    constructor() {
        const storedToken = localStorage.getItem("token");
        if (!this.token && storedToken) {
            this.token = storedToken;
            try {
                this.decodedToken = helper.decodeToken(this.token);
            } catch (e) {
                this.decodedToken = null;
            }
            this.currentUserRole = this.decodedToken?.role || localStorage.getItem("userRole") || 'user';
        }
    }

    isLogin(): boolean {
        return !!this.token;
    }

    setToken(token: string) {
        this.token = token;
        localStorage.setItem("token", token);
        try {
            this.decodedToken = helper.decodeToken(token);
        } catch (e) {
            this.decodedToken = null;
        }
        this.currentUserRole = this.decodedToken?.role || 'user';
        localStorage.setItem("userRole", this.currentUserRole!);
    }

    isAdmin(): boolean {
        return this.currentUserRole === 'admin';
    }

    isViewOnly(): boolean {
        return this.currentUserRole === 'view-only';
    }

    setUserRole(role: string) {
        this.currentUserRole = role;
        localStorage.setItem("userRole", role);
    }

    clearToken() {
        this.token = null;
        this.decodedToken = null;
        this.currentUserRole = null;
        localStorage.removeItem("token");
        localStorage.removeItem("userRole");
    }

    isTokenValid(): boolean {
        if (!this.token) return false;
        return !helper.isTokenExpired(this.token);

    }

}

