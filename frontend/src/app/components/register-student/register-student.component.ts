import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register-student',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule],
  templateUrl: './register-student.component.html',
  styleUrls: ['./register-student.component.css']
})
export class RegisterStudentComponent {
  errorMessage: string = '';
  successMessage: string = '';
  degreeLevel: 'UG' | 'PG' = 'UG';
  availableYears: number[] = [1, 2, 3, 4];

  confirmPassword = '';
  otp = '';
  otpSent = false;
  otpVerified = false;

  registerData = {
    name: '',
    email: '',
    password: '',
    usn: '',
    institution: '',
    yearOfStudy: '',
    major: '',
    domain: '',
    specialization: 'UG',
    year: 1,
    skills: '',
    shortDescription: '',
    role: 'student'
  };

  // ── Goal cards ───────────────────────────────────
  goalOptions = [
    { label: 'Land an Internship', icon: 'fas fa-briefcase', selected: false },
    { label: 'Build Projects', icon: 'fas fa-code', selected: false },
    { label: 'Career Guidance', icon: 'fas fa-chart-line', selected: false },
    { label: 'Skill Development', icon: 'fas fa-lightbulb', selected: false }
  ];

  // ── Skill chips ──────────────────────────────────
  skillChips = [
    'Python', 'React', 'ML', 'UI/UX', 'Cloud', 'Java', 'Data Analysis'
  ].map(label => ({ label, selected: false }));

  // ── Word count ───────────────────────────────────
  get wordCount(): number {
    const text = this.registerData.shortDescription?.trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  }

  constructor(private authService: AuthService, private router: Router) { }

  // ── Toggle goal card ─────────────────────────────
  toggleGoal(goal: { label: string; icon: string; selected: boolean }) {
    goal.selected = !goal.selected;
  }

  // ── Toggle skill chip ────────────────────────────
  toggleSkillChip(chip: { label: string; selected: boolean }) {
    chip.selected = !chip.selected;

    // Sync selected chips back into the skills field
    const selected = this.skillChips
      .filter(c => c.selected)
      .map(c => c.label)
      .join(', ');
    this.registerData.skills = selected;
  }

  // ── Degree change ────────────────────────────────
  onDegreeChange(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.degreeLevel = select.value as 'UG' | 'PG';
    this.availableYears = this.degreeLevel === 'PG' ? [1, 2] : [1, 2, 3, 4];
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
      this.errorMessage = 'Bio cannot exceed 200 words.';
      return;
    }

    this.authService.register(this.registerData).subscribe({
      next: (res) => {
        this.successMessage = 'Registration successful! Redirecting...';
        setTimeout(() => {
          this.router.navigate(['/student/dashboard']);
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