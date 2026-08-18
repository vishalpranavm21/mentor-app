import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { SocketService } from './socket.service';
import { AuthService } from './auth.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface NotificationItem {
    id: string; // Will map from _id
    title: string;
    body: string;
    timestamp: string; // ISO string
    read?: boolean;
    type?: 'info' | 'success' | 'warning' | 'error';
    mentorId?: string;
    mentorName?: string;
    receiverId?: string;
}

@Injectable({
    providedIn: 'root'
})
export class NotificationsService {
    private apiUrl = `http://${window.location.hostname}:5000/api/notifications`;
    private subject = new BehaviorSubject<NotificationItem[]>([]);

    constructor(
        private socketService: SocketService,
        private authService: AuthService,
        private http: HttpClient
    ) {
        // Subscribe to user changes to load from API
        this.authService.currentUser.subscribe(user => {
            if (user) {
                this.loadFromApi();
            } else {
                this.subject.next([]);
            }
        });

        // Listen for new socket notifications
        this.socketService.on('notification').subscribe(data => {
            if (data) {
                const currentUserId = this.authService.getCurrentUserValue()?._id || this.authService.getCurrentUserValue()?.id;

                // Safety check
                if (data.receiverId && currentUserId && String(data.receiverId) !== String(currentUserId)) {
                    return;
                }

                // Add to list and sort
                const newItem: NotificationItem = {
                    id: data._id || String(Date.now()),
                    title: data.title,
                    body: data.body,
                    timestamp: data.createdAt || new Date().toISOString(),
                    read: false,
                    type: data.type || 'info',
                    mentorId: data.mentorId,
                    mentorName: data.mentorName
                };

                const current = this.subject.getValue();
                this.subject.next([newItem, ...current]);
            }
        });
    }

    private getHeaders() {
        const token = this.authService.getToken();
        return new HttpHeaders({
            Authorization: `Bearer ${token}`
        });
    }

    loadFromApi() {
        this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() }).subscribe({
            next: (data) => {
                const items = data.map(n => ({
                    id: n._id,
                    title: n.title,
                    body: n.body,
                    timestamp: n.createdAt,
                    read: n.read,
                    type: n.type,
                    mentorId: n.mentorId,
                    mentorName: n.mentorName
                }));
                this.subject.next(items);
            },
            error: (err) => console.error('Error loading notifications', err)
        });
    }



    getNotifications(): Observable<NotificationItem[]> {
        return this.subject.asObservable();
    }

    markAsRead(id: string) {
        this.http.put(`${this.apiUrl}/${id}/read`, {}, { headers: this.getHeaders() }).subscribe({
            next: () => {
                const list = this.subject.getValue();
                const idx = list.findIndex(n => n.id === id);
                if (idx !== -1) {
                    list[idx].read = true;
                    this.subject.next([...list]);
                }
            },
            error: (err) => console.error('Error marking as read', err)
        });
    }

    markAllAsRead() {
        this.http.put(`${this.apiUrl}/read-all`, {}, { headers: this.getHeaders() }).subscribe({
            next: () => {
                const list = this.subject.getValue();
                list.forEach(n => n.read = true);
                this.subject.next([...list]);
            },
            error: (err) => console.error('Error marking all as read', err)
        });
    }

    clearAll() {
        this.http.delete(`${this.apiUrl}/clear-all`, { headers: this.getHeaders() }).subscribe({
            next: () => {
                this.subject.next([]);
            },
            error: (err) => console.error('Error clearing notifications', err)
        });
    }

    // Generic notification helper for client-side errors or immediate feedback
    notifyError(message: string) {
        const id = 'err_' + Date.now();
        const current = this.subject.getValue();
        this.subject.next([{
            id: id,
            title: '🔴 Error',
            body: message,
            type: 'error',
            timestamp: new Date().toISOString(),
            read: false
        }, ...current]);
    }
}
