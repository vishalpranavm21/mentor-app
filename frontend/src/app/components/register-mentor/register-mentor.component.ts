import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register-mentor',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule],
  templateUrl: './register-mentor.component.html',
  styleUrls: ['./register-mentor.component.css']
})
export class RegisterMentorComponent {
  errorMessage: string = '';
  successMessage: string = '';

  confirmPassword = '';
  otp = '';
  otpSent = false;
  otpVerified = false;

  registerData = {
    name: '',
    email: '',
    password: '',
    rePassword: '',
    maxStudents: null,
    expertise: '',
    shortDescription: '',
    role: 'mentor'
  };

  // ── Expertise chips ──────────────────────────────
  expertiseChips = [
    'AI / ML', 'Web Dev', 'Data Science',
    'Product', 'Design', 'DevOps', 'Cybersecurity'
  ].map(label => ({ label, selected: false }));

  // ── Availability pills ───────────────────────────
  availabilitySlots = [
    'Weekdays', 'Weekends', 'Mornings', 'Evenings', 'Flexible'
  ].map(label => ({ label, active: false }));

  // ── Word count (getter — already works with textarea) ──
  get wordCount(): number {
    const text = this.registerData.shortDescription?.trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  }

  constructor(private authService: AuthService, private router: Router) { }

  // ── Toggle expertise chip ────────────────────────
  toggleExpertiseChip(chip: { label: string; selected: boolean }) {
    chip.selected = !chip.selected;

    // Sync selected chips back into the expertise input field
    const selected = this.expertiseChips
      .filter(c => c.selected)
      .map(c => c.label)
      .join(', ');
    this.registerData.expertise = selected;
  }

  // ── Toggle availability pill ─────────────────────
  toggleAvailability(slot: { label: string; active: boolean }) {
    slot.active = !slot.active;
  }

  // ── Update word count (dummy method for template event) ──
  updateWordCount() {
    // Getter wordCount handles logic; this just triggers change detection
  }

  // ── Form submit ──────────────────────────────────
  onRegister(event: Event) {
    event.preventDefault();
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.isValidEmail(this.registerData.email)) {
      this.errorMessage = 'Please enter a valid email address (e.g., gmail.com, rocketmail.com).';
      return;
    }

    if (this.registerData.password.length < 6) {
      this.errorMessage = 'Password must be at least 6 characters long.';
      return;
    }

    if (this.registerData.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    /* OTP check removed as requested */

    if (this.wordCount > 200) {
      this.errorMessage = 'Short description cannot exceed 200 words.';
      return;
    }



    const payload = {
      ...this.registerData,
      expertise: this.registerData.expertise
        .split(',')
        .map(s => s.trim())
        .filter(s => s !== '')
    };

    this.authService.register(payload).subscribe({
      next: (res) => {
        this.successMessage = 'Mentor Registration successful! Redirecting...';
        setTimeout(() => {
          this.router.navigate(['/mentor/dashboard']);
        }, 1000);
      },
      error: (err) => {
        this.errorMessage = err.error.message || 'Registration failed';
      }
    });
  }

  // ── Email validation ─────────────────────────────
  isValidEmail(email: string): boolean {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  }

  // ── OTP Logic ────────────────────────────────────
  sendOtp() {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.isValidEmail(this.registerData.email)) {
      this.errorMessage = 'Please enter a valid email address before requesting OTP.';
      return;
    }

    this.authService.sendOtp(this.registerData.email).subscribe({
      next: (res) => {
        this.otpSent = true;
        this.successMessage = 'OTP sent! Please check your email (and SPAM folder). If it does not arrive soon, your college firewall may have blocked it. Try using a personal Gmail.';

        // For development: auto-display the OTP if the backend returned it
        if (res.devOtp) {
          alert(`[DEVELOPMENT MODE] Your OTP is: ${res.devOtp}\n\n(This is shown because no real email is configured in the backend)`);
        }
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to send OTP.';
      }
    });
  }

  verifyOtp() {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.otp) {
      this.errorMessage = 'Please enter the OTP.';
      return;
    }

    this.authService.verifyOtp(this.registerData.email, this.otp).subscribe({
      next: (res) => {
        this.otpVerified = true;
        this.successMessage = 'Email verified successfully!';
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Invalid or expired OTP.';
      }
    });
  }
}