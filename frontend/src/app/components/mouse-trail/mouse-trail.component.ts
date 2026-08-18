import { Component, ElementRef, NgZone, OnDestroy, OnInit, Renderer2 } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-mouse-trail',
    standalone: true,
    imports: [CommonModule],
    template: '',
    styles: [`
    :host {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
      z-index: 9999;
      overflow: hidden;
    }
  `]
})
export class MouseTrailComponent implements OnInit, OnDestroy {
    private userSub!: Subscription;
    private role: string | null = null;
    private isListening = false;
    private unlistenMouseMove!: () => void;
    private lastX: number = -100;
    private lastY: number = -100;
    private idleTimer: any;

    constructor(
        private authService: AuthService,
        private ngZone: NgZone,
        private renderer: Renderer2,
        private el: ElementRef
    ) { }

    ngOnInit(): void {
        this.userSub = this.authService.currentUser.subscribe(user => {
            if (user && user.role) {
                this.role = user.role;
                if (!this.isListening) {
                    this.startListening();
                }
            } else {
                this.role = null;
                this.stopListening();
            }
        });
    }

    ngOnDestroy(): void {
        if (this.userSub) {
            this.userSub.unsubscribe();
        }
        this.stopListening();
    }

    private startListening(): void {
        this.isListening = true;
        this.ngZone.runOutsideAngular(() => {
            this.unlistenMouseMove = this.renderer.listen('window', 'mousemove', (e: MouseEvent) => {
                if (!this.role) return;
                this.lastX = e.clientX;
                this.lastY = e.clientY;
                this.createParticle(this.lastX, this.lastY);
            });

            // Emit background sparkles continuously
            this.idleTimer = setInterval(() => {
                if (this.role && this.lastX >= 0 && this.lastY >= 0) {
                    // Slight random jitter for stationary sparkles
                    const offsetX = this.lastX + (Math.random() - 0.5) * 16;
                    const offsetY = this.lastY + (Math.random() - 0.5) * 16;
                    this.createParticle(offsetX, offsetY);
                }
            }, 100);
        });
    }

    private stopListening(): void {
        this.isListening = false;
        if (this.unlistenMouseMove) {
            this.unlistenMouseMove();
        }
        if (this.idleTimer) {
            clearInterval(this.idleTimer);
            this.idleTimer = null;
        }
    }

    private createParticle(x: number, y: number): void {
        const particle = this.renderer.createElement('div');

        // Set base class and specific class based on role
        this.renderer.addClass(particle, 'mouse-particle');
        if (this.role === 'mentor') {
            this.renderer.addClass(particle, 'mentor-sparkle');
        } else if (this.role === 'student') {
            this.renderer.addClass(particle, 'student-sparkle');
        } else {
            return; // Don't show if role is unknown
        }

        // Offset to center the particle on the cursor
        const size = Math.random() * 8 + 4; // Size between 4px and 12px
        this.renderer.setStyle(particle, 'left', `${x - size / 2}px`);
        this.renderer.setStyle(particle, 'top', `${y - size / 2}px`);
        this.renderer.setStyle(particle, 'width', `${size}px`);
        this.renderer.setStyle(particle, 'height', `${size}px`);

        this.renderer.appendChild(this.el.nativeElement, particle);

        // Remove particle after animation (800ms)
        setTimeout(() => {
            if (particle.parentNode) {
                this.renderer.removeChild(this.el.nativeElement, particle);
            }
        }, 800);
    }
}
