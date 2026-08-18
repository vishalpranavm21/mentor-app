import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ChatService } from './chat.service';
import { SocketService } from './socket.service';
import { AuthService } from './auth.service';

export interface UnreadMessageData {
    totalUnreadCount: number;
    conversationUnreadCounts: { [contactId: string]: number };
}

@Injectable({
    providedIn: 'root'
})
export class UnreadMessagesService {
    private unreadSubject = new BehaviorSubject<UnreadMessageData>({
        totalUnreadCount: 0,
        conversationUnreadCounts: {}
    });

    public unread$ = this.unreadSubject.asObservable();

    constructor(
        private chatService: ChatService,
        private socketService: SocketService,
        private authService: AuthService
    ) {
        // Initialize unread count when user logs in
        this.authService.currentUser.subscribe(user => {
            if (user) {
                this.loadUnreadCounts();
                this.setupSocketListeners();
            }
        });

        // Listen for unread refresh signals from chat service
        this.chatService.onUnreadRefresh().subscribe(() => {
            this.loadUnreadCounts();
        });

        // Reload on new messages
        this.chatService.onNewMessage().subscribe(msg => {
            const senderId = msg.sender._id || msg.sender;
            const currentUserId = this.authService.getCurrentUserValue()?._id || this.authService.getCurrentUserValue()?.id;

            // Only count if I'm the receiver
            if (msg.receiver === currentUserId || (msg.receiver && msg.receiver._id === currentUserId)) {
                this.incrementUnreadCount(senderId);
            }
        });
    }

    /**
     * Load all unread message counts from conversations
     */
    private loadUnreadCounts(): void {
        this.chatService.getConversations().subscribe({
            next: (conversations) => {
                const conversationUnreadCounts: { [contactId: string]: number } = {};
                let totalUnreadCount = 0;

                if (conversations && Array.isArray(conversations)) {
                    conversations.forEach(conv => {
                        const count = conv.unreadCount || 0;
                        conversationUnreadCounts[conv._id] = count;
                        totalUnreadCount += count;
                    });
                }

                this.unreadSubject.next({
                    totalUnreadCount,
                    conversationUnreadCounts
                });
            },
            error: (err) => {
                console.error('Error loading unread counts:', err);
            }
        });
    }

    /**
     * Listen for real-time unread updates via socket
     */
    private setupSocketListeners(): void {
        // Listen for new messages and update unread count
        this.socketService.on('new_message').subscribe((msg: any) => {
            const senderId = msg.sender._id || msg.sender;
            const currentUserId = this.authService.getCurrentUserValue()?._id || this.authService.getCurrentUserValue()?.id;

            // Only count if I'm the receiver and message is unread
            if ((msg.receiver === currentUserId || (msg.receiver && msg.receiver._id === currentUserId)) && !msg.read) {
                this.incrementUnreadCount(senderId);
            }
        });
    }

    /**
     * Increment unread count for a specific conversation
     */
    private incrementUnreadCount(senderId: string): void {
        const current = this.unreadSubject.getValue();
        const contactId = senderId;
        const currentCount = current.conversationUnreadCounts[contactId] || 0;

        current.conversationUnreadCounts[contactId] = currentCount + 1;
        current.totalUnreadCount += 1;

        this.unreadSubject.next({ ...current });
    }

    /**
     * Mark messages as read and clear unread count for a contact
     */
    clearUnreadCount(contactId: string): void {
        const current = this.unreadSubject.getValue();
        const currentCount = current.conversationUnreadCounts[contactId] || 0;

        if (currentCount > 0) {
            current.totalUnreadCount -= currentCount;
            current.conversationUnreadCounts[contactId] = 0;
            this.unreadSubject.next({ ...current });
        }
    }

    /**
     * Get total unread message count
     */
    getTotalUnreadCount(): Observable<number> {
        return new Observable(observer => {
            this.unread$.subscribe(data => {
                observer.next(data.totalUnreadCount);
            });
        });
    }

    /**
     * Get unread count for specific conversation
     */
    getConversationUnreadCount(contactId: string): Observable<number> {
        return new Observable(observer => {
            this.unread$.subscribe(data => {
                observer.next(data.conversationUnreadCounts[contactId] || 0);
            });
        });
    }

    /**
     * Reload unread counts (useful after marking as read)
     */
    refreshUnreadCounts(): void {
        this.loadUnreadCounts();
    }
}

