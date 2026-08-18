import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, tap } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private apiUrl = `http://${window.location.hostname}:5000/api/auth`;
    private currentUserSubject = new BehaviorSubject<any>(null);
    public currentUser = this.currentUserSubject.asObservable();

    constructor(private http: HttpClient) {
        const token = localStorage.getItem('token');
        if (token) {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            this.currentUserSubject.next(user);
        }
    }

    register(userData: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/register`, userData).pipe(
            tap((res: any) => this.setSession(res))
        );
    }

    sendOtp(email: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/send-otp`, { email });
    }

    verifyOtp(email: string, otp: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/verify-otp`, { email, otp });
    }

    login(credentials: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/login`, credentials).pipe(
            tap((res: any) => this.setSession(res))
        );
    }

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.currentUserSubject.next(null);
    }

    updateMentorProfile(id: string, profileData: any): Observable<any> {
        return this.http.put(`${this.apiUrl}/mentor/${id}/profile`, profileData);
    }

    updateStudentProfile(id: string, profileData: any): Observable<any> {
        return this.http.put(`${this.apiUrl}/student/${id}/profile`, profileData);
    }

    getUserProfile(id: string): Observable<any> {
        return this.http.get(`${this.apiUrl}/${id}`);
    }

    private setSession(authResult: any) {
        localStorage.setItem('token', authResult.token);
        localStorage.setItem('user', JSON.stringify(authResult.user));
        this.currentUserSubject.next(authResult.user);
    }

    getToken(): string | null {
        return localStorage.getItem('token');
    }

    isLoggedIn(): boolean {
        return !!this.getToken();
    }

    getRole(): string | null {
        const user = this.currentUserSubject.value;
        return user ? user.role : null;
    }

    getCurrentUserValue(): any {
        return this.currentUserSubject.value;
    }
}

