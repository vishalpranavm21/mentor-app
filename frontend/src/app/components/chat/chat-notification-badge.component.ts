import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UnreadMessagesService } from '../../services/unread-messages.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-chat-notification-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="chat-badge-container" *ngIf="(unreadCount$ | async) as count">
      <div class="badge-icon">
        <i class="fas fa-comments"></i>
        <div class="green-bubble" *ngIf="count > 0">
          <span class="bubble-count">{{ count }}</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .chat-badge-container {
      position: relative;
      display: inline-block;
    }

    .badge-icon {
      position: relative;
      font-size: 1.5rem;
      cursor: pointer;
      color: #666;
    }

    .green-bubble {
      position: absolute;
      top: -8px;
      right: -8px;
      background-color: #25d366;
      border-radius: 50%;
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: scaleIn 0.3s ease-in-out;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
    }

    .bubble-count {
      color: white;
      font-size: 0.75rem;
      font-weight: bold;
    }

    @keyframes scaleIn {
      from {
        transform: scale(0);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }
  `]
})
export class ChatNotificationBadgeComponent implements OnInit {
  unreadCount$: Observable<number>;

  constructor(private unreadMessagesService: UnreadMessagesService) {
    this.unreadCount$ = this.unreadMessagesService.getTotalUnreadCount();
  }

  ngOnInit(): void {
    // Observable will handle updates automatically
  }
}
